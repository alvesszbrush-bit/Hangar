// Provedor "Armazenamento do app": a área de disco privada do Hangar no Safari (OPFS).
// Nesta etapa só lista e abre. Gravar, importar e apagar chegam nas Etapas 2 e 3.

export const opfsSupported = () => !!(navigator.storage && navigator.storage.getDirectory);

async function dirAt(path) {
  let d = await navigator.storage.getDirectory();
  for (const p of path ? path.split('/') : []) d = await d.getDirectoryHandle(p);
  return d;
}
const split = path => { const i = path.lastIndexOf('/'); return [i < 0 ? '' : path.slice(0, i), path.slice(i + 1)]; };

export function opfsProvider() {
  return {
    kind: 'opfs', label: 'Armazenamento do app', writable: false,
    async list(path) {
      if (!opfsSupported()) throw new Error('Este navegador não oferece armazenamento de arquivos (OPFS). Abra pelo endereço HTTPS do app.');
      const d = await dirAt(path), out = [];
      for await (const [name, h] of d.entries()) {
        const p = path ? path + '/' + name : name;
        if (h.kind === 'directory') out.push({ name, path: p, isDir: true });
        else { try { const f = await h.getFile(); out.push({ name, path: p, isDir: false, size: f.size, mtime: new Date(f.lastModified) }); } catch (_) { out.push({ name, path: p, isDir: false, size: 0, locked: true }); } }
      }
      return out;
    },
    async getFile(path) { const [dir, name] = split(path); return (await (await dirAt(dir)).getFileHandle(name)).getFile(); },
    async info(path) {
      if (!path) {
        const L = [['Local', 'Armazenamento do app (OPFS)']];
        try { const e = await navigator.storage.estimate(); L.push(['Em uso', e.usage || 0], ['Cota', e.quota || 0]); } catch (_) {}
        try { if (navigator.storage.persisted) L.push(['Persistente', (await navigator.storage.persisted()) ? 'sim' : 'não']); } catch (_) {}
        return L;
      }
      const [dir, name] = split(path), d = await dirAt(dir);
      try { const f = await (await d.getFileHandle(name)).getFile(); return [['Nome', name], ['Caminho', '/' + path], ['Tamanho', f.size], ['Modificado', new Date(f.lastModified)]]; }
      catch (_) { let n = 0; for await (const _k of (await d.getDirectoryHandle(name)).keys()) n++; return [['Nome', name], ['Caminho', '/' + path], ['Itens', String(n)]]; }
    },
  };
}
