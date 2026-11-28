// Provedor "Armazenamento do app": a área de disco privada do Alv Files no Safari (OPFS). Persistente.
// Gravações passam pelo worker (opfs-worker.js), em fluxo.

export const opfsSupported = () => !!(navigator.storage && navigator.storage.getDirectory);
export const TMP = '.hangar-tmp';
const HIDDEN = n => n === TMP || n.endsWith('.crswap');

// ---------- worker ----------
let worker = null, seq = 0; const pending = new Map();
function w() {
  if (worker) return worker;
  worker = new Worker(new URL('./opfs-worker.js', import.meta.url));
  worker.onmessage = ev => { const p = pending.get(ev.data.id); if (!p) return; if (ev.data.progress != null) { if (p.onProgress) p.onProgress(ev.data.progress); return; } pending.delete(ev.data.id); ev.data.error ? p.rej(new Error(ev.data.error)) : p.res(ev.data.result); };
  worker.onerror = ev => { const err = new Error('Falha no worker de gravação: ' + (ev.message || 'erro')); for (const p of pending.values()) p.rej(err); pending.clear(); worker = null; };
  return worker;
}
function call(msg, transfer, onProgress) { return new Promise((res, rej) => { const id = ++seq; pending.set(id, { res, rej, onProgress }); w().postMessage({ ...msg, id }, transfer || []); }); }

// Destino sequencial (usado pelo gravador ZIP e por cópias em fluxo).
export async function opfsSink(path) {
  const h = await call({ op: 'open', path });
  return {
    pos: 0, path,
    async write(x) {
      if (x instanceof Blob) { await call({ op: 'write', h, data: x }); this.pos += x.size; }
      else { const u = x.byteOffset === 0 && x.byteLength === x.buffer.byteLength ? x : x.slice(); this.pos += u.length; await call({ op: 'write', h, data: u }, [u.buffer]); }
    },
    async close() { return call({ op: 'close', h }); },
    async abort() { return call({ op: 'abort', h }); },
  };
}

// ---------- caminhos ----------
const split = path => { const i = path.lastIndexOf('/'); return [i < 0 ? '' : path.slice(0, i), path.slice(i + 1)]; };
async function dirAt(path, create = false) {
  let d = await navigator.storage.getDirectory();
  for (const p of path ? path.split('/') : []) d = await d.getDirectoryHandle(p, { create });
  return d;
}
async function handleAt(path) {
  const [dir, name] = split(path), d = await dirAt(dir);
  try { return await d.getFileHandle(name); } catch (e) { if (e.name !== 'TypeMismatchError' && e.name !== 'NotFoundError') throw e; }
  return d.getDirectoryHandle(name);
}
const notFound = e => e && (e.name === 'NotFoundError' || e.name === 'TypeMismatchError');

export function opfsProvider() {
  const prov = {
    kind: 'opfs', label: 'Armazenamento do app', writable: true,
    async list(path) {
      if (!opfsSupported()) throw new Error('Este navegador não oferece armazenamento de arquivos (OPFS). Abra pelo endereço HTTPS do app.');
      const d = await dirAt(path), out = [];
      for await (const [name, h] of d.entries()) {
        if (!path && HIDDEN(name)) continue;
        if (name.endsWith('.crswap')) continue;
        const p = path ? path + '/' + name : name;
        if (h.kind === 'directory') out.push({ name, path: p, isDir: true });
        else { try { const f = await h.getFile(); out.push({ name, path: p, isDir: false, size: f.size, mtime: new Date(f.lastModified) }); } catch (_) { out.push({ name, path: p, isDir: false, size: 0, locked: true }); } }
      }
      return out;
    },
    async stat(path) {
      if (!path) return { isDir: true };
      try { const h = await handleAt(path); if (h.kind === 'directory') return { isDir: true }; const f = await h.getFile(); return { isDir: false, size: f.size, mtime: new Date(f.lastModified) }; }
      catch (e) { if (notFound(e)) return null; throw e; }
    },
    async getFile(path) { const [dir, name] = split(path); return (await (await dirAt(dir)).getFileHandle(name)).getFile(); },
    async source(path) { const f = await prov.getFile(path); return { size: f.size, mtime: new Date(f.lastModified), blob: f }; },
    async mkdir(path) { await dirAt(path, true); },
    async writeFrom(path, src, onBytes) {
      const [dir] = split(path); if (dir) await dirAt(dir, true);
      if (src.blob) { let last = 0; await call({ op: 'writeBlob', path, blob: src.blob }, null, n => { if (onBytes) onBytes(n - last); last = n; }); if (onBytes) onBytes(src.blob.size - last); return; }
      const sink = await opfsSink(path);
      try { const r = src.stream().getReader(); for (;;) { const { done, value } = await r.read(); if (done) break; const n = value.length; await sink.write(value); if (onBytes) onBytes(n); } await sink.close(); }
      catch (e) { await sink.abort().catch(() => {}); throw e; }
    },
    async remove(path) { const [dir, name] = split(path); await (await dirAt(dir)).removeEntry(name, { recursive: true }); },
    // Mover/renomear rápido, se o Safari suportar FileSystemHandle.move. Senão o chamador copia e apaga.
    async moveTo(path, dstDir, name) {
      const h = await handleAt(path);
      if (typeof h.move !== 'function') return false;
      try { const [dir] = split(path); if (dir === dstDir) await h.move(name); else await h.move(await dirAt(dstDir), name); return true; }
      catch (e) { if (e.name === 'NotFoundError') throw e; return false; }  // qualquer outra recusa: o chamador copia e apaga (seguro)
    },
    async info(path) {
      if (!path) {
        const L = [['Local', 'Armazenamento do app (OPFS)']];
        try { const e = await navigator.storage.estimate(); L.push(['Em uso', e.usage || 0], ['Cota', e.quota || 0]); } catch (_) {}
        try { if (navigator.storage.persisted) L.push(['Persistente', (await navigator.storage.persisted()) ? 'sim (o Safari não apaga sozinho)' : 'não (o Safari pode apagar após muito tempo sem uso)']); } catch (_) {}
        return L;
      }
      const h = await handleAt(path), name = path.split('/').pop();
      if (h.kind === 'file') { const f = await h.getFile(); return [['Nome', name], ['Caminho', '/' + path], ['Tamanho', f.size], ['Modificado', new Date(f.lastModified)]]; }
      let n = 0, size = 0, files = 0;
      const walk = async d => { for await (const c of d.values()) { if (c.kind === 'directory') await walk(c); else { files++; try { size += (await c.getFile()).size; } catch (_) {} } } };
      for await (const _k of h.keys()) n++;
      await walk(h);
      return [['Nome', name], ['Caminho', '/' + path], ['Itens nesta pasta', String(n)], ['Arquivos dentro (total)', String(files)], ['Tamanho total', size]];
    },
  };
  return prov;
}

export async function cleanTmp() { try { await (await navigator.storage.getDirectory()).removeEntry(TMP, { recursive: true }); } catch (_) {} }
