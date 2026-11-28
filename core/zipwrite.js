// Gravador ZIP em fluxo: escreve num "sink" sequencial (disco do app ou memória), sem montar o arquivo inteiro na memória.
// Entradas intactas de um .tme são copiadas byte a byte (sem recomprimir). Só o que é novo é comprimido.
import { TE, crcUpdate, crcFinal, toDos } from './zip.js';

const SMALL = 32 * 1048576;           // até aqui, comprime na memória numa passada só
const LIM = 0xFFFFFFFF - 1048576;     // sem ZIP64

function ntfsExtra(t) {
  const b = new Uint8Array(36), dv = new DataView(b.buffer);
  dv.setUint16(0, 0x000a, true); dv.setUint16(2, 32, true); dv.setUint16(8, 1, true); dv.setUint16(10, 24, true);
  const ft = d => BigInt(Math.round(+d)) * 10000n + 116444736000000000n;
  [t.m, t.a, t.c].forEach((d, k) => dv.setBigUint64(12 + k * 8, ft(d), true));
  return b;
}

// Memória: para testes e arquivos pequenos.
export function memorySink() { const parts = []; return { pos: 0, async write(x) { parts.push(x); this.pos += x.size != null ? x.size : x.length; }, blob(type = 'application/zip') { return new Blob(parts, { type }); } }; }

// item: { name, isDir, mtime(Date), attr?, ntfs?{m,a,c}, src? }
//   src: { kind:'raw', file, entry }   → copia os bytes comprimidos do .tme de origem
//        { kind:'blob', blob, method? } / { kind:'stream', size, stream(), method? } → comprime (Deflate por padrão)
export async function writeZip(sink, items, { onProgress, signal, comment } = {}) {
  const total = items.reduce((s, it) => s + (it.isDir ? 0 : it.src.kind === 'raw' ? it.src.entry.csize : (it.src.size != null ? it.src.size : it.src.blob.size)), 0) || 1;
  let done = 0; const tick = n => { done += n; if (onProgress) onProgress(done, total); };
  const check = () => { if (signal && signal.aborted) throw new DOMException('Operação cancelada.', 'AbortError'); };
  const central = [];
  for (const it of items) {
    check();
    const nb = TE.encode(it.isDir && !it.name.endsWith('/') ? it.name + '/' : it.name), dt = toDos(+it.mtime || Date.now());
    let method = 0, crc = 0, csize = 0, usize = 0, ver = 10, body = null, attr = it.attr != null ? it.attr : (it.isDir ? 0x10 : 0x20);
    if (it.isDir) { /* sem dados */ }
    else if (it.src.kind === 'raw') {
      const e = it.src.entry;
      if (e.flag & 1) throw new Error('Entrada criptografada não suportada: ' + e.name);
      if (e.dataStart == null) throw new Error('Cabeçalho local inválido: ' + e.name);
      method = e.method; crc = e.crc; csize = e.csize; usize = e.usize; ver = Math.max(e.needed || 10, method === 8 ? 20 : 10);
      body = { blob: it.src.file.slice(e.dataStart, e.dataStart + e.csize) };
      if (it.attr == null && e.extAttr != null) attr = e.extAttr;
    } else {
      method = it.src.method != null ? it.src.method : 8; ver = method === 8 ? 20 : 10;
      const size = it.src.size != null ? it.src.size : it.src.blob.size;
      const open = () => it.src.blob ? it.src.blob.stream() : it.src.stream();
      const measure = async (keep, onChunk) => {
        let c = 0xFFFFFFFF, u = 0, z = 0; const chunks = [];
        let s = open().pipeThrough(new TransformStream({ transform(ch, ctl) { c = crcUpdate(c, ch); u += ch.length; ctl.enqueue(ch); } }));
        if (method === 8) s = s.pipeThrough(new CompressionStream('deflate-raw'));
        const r = s.getReader();
        for (;;) { check(); const { done: d, value } = await r.read(); if (d) break; z += value.length; if (keep) chunks.push(value); if (onChunk) await onChunk(value); }
        return { crc: crcFinal(c), usize: u, csize: method === 8 ? z : u, chunks };
      };
      if (method === 0 && it.src.blob) { const m = await measure(false); crc = m.crc; usize = csize = m.usize; body = { blob: it.src.blob }; }
      else if (size <= SMALL) { const m = await measure(true); crc = m.crc; usize = m.usize; csize = m.csize; body = { chunks: m.chunks }; }
      else { const m = await measure(false); crc = m.crc; usize = m.usize; csize = m.csize; body = { again: true }; }
    }
    const offset = sink.pos;
    if (offset + 30 + nb.length + csize > LIM) throw new Error('O pacote passaria de 4 GB, e o Alv Files ainda não grava ZIP64.');
    const h = new Uint8Array(30 + nb.length), dv = new DataView(h.buffer);
    dv.setUint32(0, 0x04034b50, true); dv.setUint16(4, ver, true); dv.setUint16(6, 0x800, true); dv.setUint16(8, method, true);
    dv.setUint16(10, dt.time, true); dv.setUint16(12, dt.date, true); dv.setUint32(14, crc, true); dv.setUint32(18, csize, true); dv.setUint32(22, usize, true);
    dv.setUint16(26, nb.length, true); h.set(nb, 30);
    await sink.write(h);
    if (body) {
      if (body.blob) { await sink.write(body.blob); tick(body.blob.size); }
      else if (body.chunks) { for (const c of body.chunks) await sink.write(c); tick(usize); }
      else { // arquivo grande: segunda passada, gravando enquanto comprime
        let z = 0; let s = (it.src.blob ? it.src.blob.stream() : it.src.stream()); let u = 0;
        s = s.pipeThrough(new TransformStream({ transform(ch, ctl) { u += ch.length; ctl.enqueue(ch); } }));
        if (method === 8) s = s.pipeThrough(new CompressionStream('deflate-raw'));
        const r = s.getReader(); let last = 0;
        for (;;) { check(); const { done: d, value } = await r.read(); if (d) break; z += value.length; await sink.write(value); tick(u - last); last = u; }
        if (z !== csize) throw new Error('A compressão de ' + it.name + ' mudou entre as passadas (' + z + ' ≠ ' + csize + ').');
      }
    }
    const ex = it.ntfs ? ntfsExtra(it.ntfs) : new Uint8Array(0);
    const ch = new Uint8Array(46 + nb.length + ex.length), cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, ver, true); cv.setUint16(8, 0x800, true); cv.setUint16(10, method, true);
    cv.setUint16(12, dt.time, true); cv.setUint16(14, dt.date, true); cv.setUint32(16, crc, true); cv.setUint32(20, csize, true); cv.setUint32(24, usize, true);
    cv.setUint16(28, nb.length, true); cv.setUint16(30, ex.length, true); cv.setUint32(38, attr >>> 0, true); cv.setUint32(42, offset, true);
    ch.set(nb, 46); ch.set(ex, 46 + nb.length); central.push(ch);
  }
  const cdStart = sink.pos; let cdSize = 0;
  for (const c of central) { cdSize += c.length; await sink.write(c); }  // conta antes: o sink pode transferir (esvaziar) o buffer
  if (central.length > 0xFFFE) throw new Error('Entradas demais para ZIP sem ZIP64.');
  const cm = comment ? TE.encode(comment).subarray(0, 65535) : new Uint8Array(0);
  const eo = new Uint8Array(22 + cm.length), ed = new DataView(eo.buffer);
  ed.setUint32(0, 0x06054b50, true); ed.setUint16(8, central.length, true); ed.setUint16(10, central.length, true); ed.setUint32(12, cdSize, true); ed.setUint32(16, cdStart, true); ed.setUint16(20, cm.length, true); eo.set(cm, 22);
  await sink.write(eo);
  return { size: sink.pos, entries: items.length };
}
