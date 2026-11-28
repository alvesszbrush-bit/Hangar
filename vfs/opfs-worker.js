// Worker de gravação no armazenamento do app (OPFS) com createSyncAccessHandle.
// Grava em fluxo, bloco a bloco: nunca segura o arquivo inteiro na memória. Validado no iPhone na Etapa 0.
const handles = new Map(); let nextH = 1;

async function dirFor(path, create) {
  let d = await navigator.storage.getDirectory();
  const parts = path.split('/').filter(Boolean), name = parts.pop();
  for (const p of parts) d = await d.getDirectoryHandle(p, { create });
  return [d, name];
}
async function openFile(path) {
  const [d, name] = await dirFor(path, true);
  const fh = await d.getFileHandle(name, { create: true });
  if (!fh.createSyncAccessHandle) throw new Error('createSyncAccessHandle não existe neste navegador.');
  const ah = await fh.createSyncAccessHandle(); ah.truncate(0);
  return { ah, pos: 0, path };
}
function writeBytes(h, u8) {
  let off = 0;
  while (off < u8.length) { const w = h.ah.write(off ? u8.subarray(off) : u8, { at: h.pos }); if (!w) throw new Error('Sem espaço no armazenamento do app (gravou 0 bytes).'); h.pos += w; off += w; }
}
async function writeBlob(h, blob, id) {
  const r = blob.stream().getReader(); let n = 0, last = 0;
  for (;;) { const { done, value } = await r.read(); if (done) break; writeBytes(h, value); n += value.length; if (n - last >= 4194304) { last = n; self.postMessage({ id, progress: n }); } }
  return n;
}
self.onmessage = async ev => {
  const { id, op } = ev.data;
  try {
    let result;
    if (op === 'writeBlob') { const h = await openFile(ev.data.path); try { await writeBlob(h, ev.data.blob, id); h.ah.flush(); result = h.ah.getSize(); } finally { h.ah.close(); } }
    else if (op === 'open') { const h = await openFile(ev.data.path); const k = nextH++; handles.set(k, h); result = k; }
    else if (op === 'write') {
      const h = handles.get(ev.data.h); if (!h) throw new Error('Arquivo de saída não está aberto.');
      const d = ev.data.data;
      if (d instanceof Blob) await writeBlob(h, d, id); else writeBytes(h, d instanceof Uint8Array ? d : new Uint8Array(d));
      result = h.pos;
    }
    else if (op === 'close') { const h = handles.get(ev.data.h); handles.delete(ev.data.h); if (h) { h.ah.flush(); result = h.ah.getSize(); h.ah.close(); } }
    else if (op === 'abort') {
      const h = handles.get(ev.data.h); handles.delete(ev.data.h);
      if (h) { try { h.ah.close(); } catch (_) {} try { const [d, name] = await dirFor(h.path, false); await d.removeEntry(name); } catch (_) {} }
    }
    else throw new Error('Operação desconhecida: ' + op);
    self.postMessage({ id, ok: true, result });
  } catch (e) { self.postMessage({ id, error: (e && e.name && e.name !== 'Error' ? e.name + ': ' : '') + (e && e.message ? e.message : String(e)) }); }
};
