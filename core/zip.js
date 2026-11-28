// Núcleo ZIP (leitor, escritor, CRC-32). Origem: TME Studio, validado com o .tme real.
const TE = new TextEncoder();
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crcUpdate(c, buf) { for (let i = 0; i < buf.length; i++) c = CRC_T[(c ^ buf[i]) & 255] ^ (c >>> 8); return c; }
const crcFinal = c => (c ^ 0xFFFFFFFF) >>> 0;
const hex8 = n => (n >>> 0).toString(16).padStart(8, '0').toUpperCase();

async function readBytes(blob, start, len) { return new Uint8Array(await blob.slice(start, start + len).arrayBuffer()); }
function decodeName(bytes, utf8) { if (utf8) return new TextDecoder('utf-8').decode(bytes); let s = ''; for (const b of bytes) s += String.fromCharCode(b); return s; }
function dosToDate(d, t) { return new Date(1980 + (d >> 9), ((d >> 5) & 15) - 1, d & 31, t >> 11, (t >> 5) & 63, (t & 31) * 2); }
function toDos(ms) { const d = new Date(ms); const y = Math.max(1980, d.getFullYear());
  return { time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date: ((y - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() }; }

async function openZip(blob) {
  const size = blob.size;
  if (size < 22) throw new Error('Arquivo pequeno demais para ser um ZIP/.tme.');
  const tailLen = Math.min(size, 22 + 65535);
  const tail = await readBytes(blob, size - tailLen, tailLen);
  const dv = new DataView(tail.buffer);
  let p = -1;
  for (let i = tail.length - 22; i >= 0; i--) if (dv.getUint32(i, true) === 0x06054b50 && i + 22 + dv.getUint16(i + 20, true) === tail.length) { p = i; break; }
  if (p < 0) for (let i = tail.length - 22; i >= 0; i--) if (dv.getUint32(i, true) === 0x06054b50) { p = i; break; }
  if (p < 0) throw new Error('Assinatura de ZIP (fim do diretório central) não encontrada. Este arquivo não é um .tme/ZIP válido.');
  const eocdPos = size - tailLen + p;
  let count = dv.getUint16(p + 10, true), cdSize = dv.getUint32(p + 12, true), cdOff = dv.getUint32(p + 16, true), zip64 = false;
  const comment = tail.slice(p + 22, p + 22 + dv.getUint16(p + 20, true));
  if (count === 0xFFFF || cdSize === 0xFFFFFFFF || cdOff === 0xFFFFFFFF) {
    const loc = await readBytes(blob, eocdPos - 20, 20); const ld = new DataView(loc.buffer);
    if (ld.getUint32(0, true) === 0x07064b50) {
      const z = await readBytes(blob, Number(ld.getBigUint64(8, true)), 56); const zd = new DataView(z.buffer);
      count = Number(zd.getBigUint64(32, true)); cdSize = Number(zd.getBigUint64(40, true)); cdOff = Number(zd.getBigUint64(48, true)); zip64 = true;
    }
  }
  const cd = await readBytes(blob, cdOff, cdSize); const c = new DataView(cd.buffer);
  const entries = []; let q = 0;
  for (let i = 0; i < count; i++) {
    if (q + 46 > cd.length || c.getUint32(q, true) !== 0x02014b50) throw new Error('Diretório central corrompido na entrada ' + i + '.');
    const e = { index: i };
    e.madeBy = c.getUint16(q + 4, true); e.needed = c.getUint16(q + 6, true); e.flag = c.getUint16(q + 8, true); e.method = c.getUint16(q + 10, true);
    e.time = c.getUint16(q + 12, true); e.date = c.getUint16(q + 14, true); e.crc = c.getUint32(q + 16, true);
    e.csize = c.getUint32(q + 20, true); e.usize = c.getUint32(q + 24, true);
    const nl = c.getUint16(q + 28, true), el = c.getUint16(q + 30, true), cl = c.getUint16(q + 32, true);
    e.intAttr = c.getUint16(q + 36, true); e.extAttr = c.getUint32(q + 38, true); e.offset = c.getUint32(q + 42, true);
    e.name = decodeName(cd.subarray(q + 46, q + 46 + nl), (e.flag & 0x800) !== 0);
    e.extra = cd.slice(q + 46 + nl, q + 46 + nl + el);
    e.comment = decodeName(cd.subarray(q + 46 + nl + el, q + 46 + nl + el + cl), (e.flag & 0x800) !== 0);
    q += 46 + nl + el + cl;
    const ed = new DataView(e.extra.buffer, e.extra.byteOffset, e.extra.length); let x = 0;
    while (x + 4 <= e.extra.length) {
      const id = ed.getUint16(x, true), sz = ed.getUint16(x + 2, true), b = x + 4;
      if (id === 1) { let o = b;
        if (e.usize === 0xFFFFFFFF) { e.usize = Number(ed.getBigUint64(o, true)); o += 8; }
        if (e.csize === 0xFFFFFFFF) { e.csize = Number(ed.getBigUint64(o, true)); o += 8; }
        if (e.offset === 0xFFFFFFFF) { e.offset = Number(ed.getBigUint64(o, true)); } }
      else if (id === 0x000a && sz >= 32 && ed.getUint16(b + 4, true) === 1) {
        const f = k => new Date(Number(ed.getBigUint64(b + 8 + k * 8, true) / 10000n) - 11644473600000);
        e.ntfs = { m: f(0), a: f(1), c: f(2) }; }
      x += 4 + sz;
    }
    e.isDir = e.name.endsWith('/'); e.mtime = dosToDate(e.date, e.time);
    entries.push(e);
  }
  await Promise.all(entries.map(async e => {
    const h = await readBytes(blob, e.offset, 30); const d = new DataView(h.buffer);
    if (d.getUint32(0, true) !== 0x04034b50) { e.localBad = true; return; }
    e.local = { needed: d.getUint16(4, true), flag: d.getUint16(6, true), method: d.getUint16(8, true), nameLen: d.getUint16(26, true), extraLen: d.getUint16(28, true) };
    e.dataStart = e.offset + 30 + e.local.nameLen + e.local.extraLen;
  }));
  [...entries].sort((a, b) => a.offset - b.offset).forEach((e, i) => e.phys = i);
  return { blob, size, entries, comment, count, cdSize, cdOff, eocdPos, zip64 };
}
function entryStream(blob, e) {
  if (e.localBad || e.dataStart == null) throw new Error('Cabeçalho local inválido: ' + e.name);
  if (e.flag & 1) throw new Error('Entrada criptografada não suportada: ' + e.name);
  const raw = blob.slice(e.dataStart, e.dataStart + e.csize).stream();
  if (e.method === 0) return raw;
  if (e.method === 8) return raw.pipeThrough(new DecompressionStream('deflate-raw'));
  throw new Error('Método de compressão ' + e.method + ' não suportado (' + e.name + ').');
}
async function readRange(blob, e, start, len) {
  const reader = entryStream(blob, e).getReader(); const out = new Uint8Array(len); let pos = 0, filled = 0;
  try {
    while (filled < len) {
      const { done, value } = await reader.read(); if (done) break;
      const end = pos + value.length;
      if (end > start) { const from = Math.max(start, pos); const sl = value.subarray(from - pos, Math.min(value.length, start + len - pos)); out.set(sl, from - start); filled = Math.max(filled, from - start + sl.length); }
      pos = end; if (pos >= start + len) break;
    }
  } finally { try { await reader.cancel(); } catch (_) {} }
  return out.subarray(0, filled);
}
async function verifyEntry(blob, e, onBytes) {
  const r = entryStream(blob, e).getReader(); let c = 0xFFFFFFFF, n = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; c = crcUpdate(c, value); n += value.length; if (onBytes) onBytes(value.length); }
  const crc = crcFinal(c); return { ok: crc === e.crc && n === e.usize, crc, size: n };
}

// ---- Escritor ZIP ----
function ntfsExtra(ms) {
  const b = new Uint8Array(36), dv = new DataView(b.buffer);
  dv.setUint16(0, 0x000a, true); dv.setUint16(2, 32, true); dv.setUint16(8, 1, true); dv.setUint16(10, 24, true);
  const ft = BigInt(Math.round(ms)) * 10000n + 116444736000000000n;
  for (let k = 0; k < 3; k++) dv.setBigUint64(12 + k * 8, ft, true);
  return b;
}
// item: { name, isDir, getBlob(): Promise<Blob>, mtimeMs, method(0|8), attr, ntfs(bool) }
async function buildZip(physical, central, onProgress) {
  const parts = []; let pos = 0, done = 0;
  const total = physical.reduce((s, it) => s + (it.size || 0), 0) || 1;
  const LIM = 0xFFFFFFFF - 1024 * 1024;
  for (const it of physical) {
    const nb = TE.encode(it.name), dt = toDos(it.mtimeMs);
    let crc = 0, usize = 0, csize = 0, body = [], method = it.isDir ? 0 : it.method;
    if (!it.isDir) {
      const blob = await it.getBlob(); let c = 0xFFFFFFFF;
      const tap = new TransformStream({ transform(chunk, ctl) { c = crcUpdate(c, chunk); usize += chunk.length; done += chunk.length; if (onProgress) onProgress(done, total, it.name); ctl.enqueue(chunk); } });
      let s = blob.stream().pipeThrough(tap);
      if (method === 8) s = s.pipeThrough(new CompressionStream('deflate-raw'));
      const r = s.getReader();
      for (;;) { const { done: d, value } = await r.read(); if (d) break; if (method === 8) { body.push(value); csize += value.length; } }
      crc = crcFinal(c);
      if (method === 0) { body = [blob]; csize = usize; }
    }
    const ver = method === 8 ? 20 : 10;
    const h = new Uint8Array(30 + nb.length), dv = new DataView(h.buffer);
    dv.setUint32(0, 0x04034b50, true); dv.setUint16(4, ver, true); dv.setUint16(6, 0x800, true); dv.setUint16(8, method, true);
    dv.setUint16(10, dt.time, true); dv.setUint16(12, dt.date, true); dv.setUint32(14, crc, true); dv.setUint32(18, csize, true); dv.setUint32(22, usize, true);
    dv.setUint16(26, nb.length, true); dv.setUint16(28, 0, true); h.set(nb, 30);
    it.out = { offset: pos, crc, csize, usize, method, ver, dt, nb };
    parts.push(h, ...body); pos += h.length + csize;
    if (pos > LIM) throw new Error('O pacote ultrapassa 4 GiB e este gerador não implementa ZIP64.');
  }
  const cdStart = pos; let cdSize = 0;
  for (const it of central) {
    const o = it.out, ex = it.ntfs ? ntfsExtra(it.mtimeMs) : new Uint8Array(0);
    const h = new Uint8Array(46 + o.nb.length + ex.length), dv = new DataView(h.buffer);
    dv.setUint32(0, 0x02014b50, true); dv.setUint16(4, 20, true); dv.setUint16(6, o.ver, true); dv.setUint16(8, 0x800, true); dv.setUint16(10, o.method, true);
    dv.setUint16(12, o.dt.time, true); dv.setUint16(14, o.dt.date, true); dv.setUint32(16, o.crc, true); dv.setUint32(20, o.csize, true); dv.setUint32(24, o.usize, true);
    dv.setUint16(28, o.nb.length, true); dv.setUint16(30, ex.length, true); dv.setUint16(32, 0, true); dv.setUint16(34, 0, true); dv.setUint16(36, 0, true);
    dv.setUint32(38, it.attr >>> 0, true); dv.setUint32(42, o.offset, true); h.set(o.nb, 46); h.set(ex, 46 + o.nb.length);
    parts.push(h); cdSize += h.length;
  }
  const eo = new Uint8Array(22), ed = new DataView(eo.buffer);
  ed.setUint32(0, 0x06054b50, true); ed.setUint16(8, central.length, true); ed.setUint16(10, central.length, true); ed.setUint32(12, cdSize, true); ed.setUint32(16, cdStart, true);
  parts.push(eo);
  return new Blob(parts, { type: 'application/zip' });
}

export { TE, crcUpdate, crcFinal, hex8, readBytes, decodeName, dosToDate, toDos, openZip, entryStream, readRange, verifyEntry, buildZip };
