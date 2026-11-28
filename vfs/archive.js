// Provedor "conteúdo de um .tme/ZIP": mostra o arquivo como pasta navegável e aceita alterações.
// O original NUNCA é alterado: adicionar, substituir, remover, renomear e editar ficam pendentes
// numa tabela por cima dele. Ao salvar, gera um .tme novo (entradas intactas copiadas sem recomprimir).
import { openZip, verifyEntry, entryStream, readRange, hex8 } from '../core/zip.js';

const METHOD = { 0: 'Sem compressão (stored)', 8: 'Deflate' };
const norm = p => p.replace(/\\/g, '/').split('/').filter(s => s && s !== '.').join('/');
const MAX_MEM = 512 * 1048576;

function newDir(name, path) { return { name, path, isDir: true, children: new Map(), mtime: null }; }

// Monta a árvore a partir de uma lista { path, isDir, size, mtime }. Pastas que só aparecem no caminho viram pastas.
export function treeFrom(list) {
  const root = newDir('', '');
  for (const it of list) {
    const parts = it.path.split('/'); let dir = root;
    const last = it.isDir ? parts.length : parts.length - 1;
    for (let i = 0; i < last; i++) {
      let c = dir.children.get(parts[i]);
      if (!c || !c.isDir) { c = newDir(parts[i], parts.slice(0, i + 1).join('/')); dir.children.set(parts[i], c); }
      dir = c;
    }
    if (it.isDir) { dir.mtime = it.mtime; dir.node = it; continue; }
    const name = parts[parts.length - 1];
    dir.children.set(name, { name, path: it.path, isDir: false, size: it.size, mtime: it.mtime, node: it });
  }
  (function sum(d) { let size = 0, files = 0; for (const c of d.children.values()) { if (c.isDir) { sum(c); size += c.size; files += c.files; } else { size += c.size; files++; } } d.size = size; d.files = files; })(root);
  return root;
}
// Compatibilidade com o teste da Etapa 1.
export function buildTree(entries) { return treeFrom(entries.map(e => ({ path: norm(e.name), isDir: e.isDir, size: e.usize, mtime: e.mtime })).filter(x => x.path)); }

export async function openArchive(file, label) {
  const zip = await openZip(file);
  let table, order, tree, changes = 0;
  const reset = () => {
    table = new Map(); order = 1e9; tree = null; changes = 0;
    for (const e of zip.entries) {
      const path = norm(e.name); if (!path) continue;
      const mtime = e.ntfs ? e.ntfs.m : e.mtime;
      table.set(path, e.isDir
        ? { path, isDir: true, mtime, ntfs: e.ntfs, attr: e.extAttr, order: e.phys, orig: e }
        : { path, isDir: false, size: e.usize, mtime, ntfs: e.ntfs, attr: e.extAttr, order: e.phys, src: { kind: 'raw', file, entry: e }, orig: e });
    }
  };
  reset();
  const changed = () => { tree = null; changes++; if (arc.onChange) arc.onChange(); };
  const getTree = () => tree || (tree = treeFrom([...table.values()]));
  const node = path => {
    let n = getTree();
    for (const p of path ? path.split('/') : []) { n = n.isDir ? n.children.get(p) : null; if (!n) throw new Error('Caminho não existe dentro do arquivo: ' + path); }
    return n;
  };
  const fileNode = path => { const t = table.get(path); if (!t || t.isDir) throw new Error('Arquivo não encontrado: ' + path); return t; };
  const isChanged = t => !!(t && !t.isDir && (t.src.kind !== 'raw' || t.src.file !== file || !t.orig || norm(t.orig.name) !== t.path));
  const toItem = n => ({ name: n.name, path: n.path, isDir: n.isDir, size: n.size, mtime: n.mtime, count: n.isDir ? n.children.size : undefined, changed: isChanged(n.node) || undefined });

  const arc = {
    kind: 'archive', label: label || file.name, file, zip, writable: true, origin: null, onChange: null,
    get dirty() { return changes > 0; }, get changeCount() { return changes; },
    discard() { reset(); if (arc.onChange) arc.onChange(); },
    async list(path) { const n = node(path); if (!n.isDir) throw new Error('Não é uma pasta: ' + path); return [...n.children.values()].map(toItem); },
    async stat(path) { if (!path) return { isDir: true }; try { const n = node(path); return { isDir: n.isDir, size: n.size, mtime: n.mtime }; } catch (_) { return null; } },
    async source(path) {
      const t = fileNode(path), s = t.src;
      if (s.kind === 'raw') { const e = s.entry; return { size: e.usize, mtime: t.mtime, entry: e, file: s.file, stream: () => entryStream(s.file, e), blob: e.method === 0 ? s.file.slice(e.dataStart, e.dataStart + e.csize) : null }; }
      return { size: s.blob.size, mtime: t.mtime, blob: s.blob };
    },
    async readRange(path, start, len) {
      const t = fileNode(path), s = t.src;
      if (s.kind === 'raw') { const e = s.entry; if (e.method === 0) return new Uint8Array(await s.file.slice(e.dataStart + start, e.dataStart + Math.min(e.csize, start + len)).arrayBuffer()); return readRange(s.file, e, start, len); }
      return new Uint8Array(await s.blob.slice(start, start + len).arrayBuffer());
    },
    // Conteúdo inteiro como Blob (para visualizar). Descomprime na memória até `max` bytes; acima disso devolve null.
    async getBlob(path, max = 64 * 1048576) {
      const src = await arc.source(path); if (src.blob) return src.blob;
      if (src.size > max) return null;
      return new Response(src.stream()).blob();
    },
    async mkdir(path) {
      path = norm(path); const t = table.get(path); if (t && !t.isDir) throw new Error('Já existe um arquivo com esse nome.'); if (t) return;
      table.set(path, { path, isDir: true, mtime: new Date(), order: order++ }); changed();
    },
    async writeFrom(path, src) {
      path = norm(path); const old = table.get(path);
      if (old && old.isDir) throw new Error('Já existe uma pasta com esse nome: ' + path);
      let s;
      if (src.entry && src.file) s = { kind: 'raw', file: src.file, entry: src.entry };
      else if (src.blob) s = { kind: 'blob', blob: src.blob, method: old && old.src.kind === 'raw' && old.src.entry.method === 0 ? 0 : 8 };
      else { if (src.size > MAX_MEM) throw new Error('Arquivo grande demais para entrar no .tme direto (' + Math.round(src.size / 1048576) + ' MB). Copie primeiro para o armazenamento do app.'); s = { kind: 'blob', blob: await new Response(src.stream()).blob(), method: 8 }; }
      table.set(path, { path, isDir: false, size: src.size != null ? src.size : s.blob.size, mtime: src.keepTime && src.mtime ? src.mtime : new Date(), ntfs: null, attr: old ? old.attr : undefined, order: old ? old.order : order++, src: s, orig: old ? old.orig : null });
      changed();
    },
    async remove(path) {
      path = norm(path); let n = 0;
      for (const k of [...table.keys()]) if (k === path || k.startsWith(path + '/')) { table.delete(k); n++; }
      if (!n) node(path);
      changed();
    },
    async moveTo(path, dstDir, name) {
      path = norm(path); const dst = norm(dstDir ? dstDir + '/' + name : name);
      if (dst === path) return true;
      if (dst.startsWith(path + '/')) throw new Error('Não dá para mover uma pasta para dentro dela mesma.');
      const moved = [];
      for (const [k, v] of table) if (k === path || k.startsWith(path + '/')) moved.push([k, v]);
      if (!moved.length) { node(path); table.set(dst, { path: dst, isDir: true, mtime: new Date(), order: order++ }); }
      for (const [k] of moved) table.delete(k);
      for (const [k, v] of moved) { const nk = dst + k.slice(path.length); table.set(nk, { ...v, path: nk }); }
      changed(); return true;
    },
    // Lista para o gravador ZIP, na ordem original (novos no fim).
    saveItems() {
      return [...table.values()].sort((a, b) => a.order - b.order).map(t => {
        const m = t.mtime || new Date();
        return { name: t.isDir ? t.path + '/' : t.path, isDir: t.isDir, mtime: m, ntfs: t.ntfs || (t.orig && !t.orig.ntfs ? null : { m, a: m, c: m }), attr: t.attr, src: t.src };
      });
    },
    async info(path) {
      const n = node(path), t = n.node, e = t && t.src && t.src.kind === 'raw' ? t.src.entry : null;
      const L = [['Nome', n.name || arc.label], ['Caminho', n.path || '/']];
      if (n.isDir) L.push(['Itens nesta pasta', String(n.children.size)], ['Arquivos dentro (total)', String(n.files)], ['Tamanho descomprimido', n.size]);
      else if (e) L.push(['Tamanho', e.usize], ['Comprimido', e.csize], ['Compressão', (METHOD[e.method] || 'Método ' + e.method) + (e.usize ? ' · ' + Math.max(0, Math.floor((1 - e.csize / e.usize) * 100)) + '% menor' : '')], ['CRC-32', hex8(e.crc)]);
      else L.push(['Tamanho', n.size]);
      if (isChanged(t)) L.push(['Situação', 'Alterado, adicionado ou renomeado (pendente até salvar)']);
      if (e && t.src.file !== file) L.push(['Origem', 'copiado de outro .tme (sem recomprimir)']);
      if (n.mtime) L.push(['Modificado', n.mtime]);
      if (t && t.ntfs && t.ntfs.c) L.push(['Criado (NTFS)', t.ntfs.c]);
      if (!n.path) { L.push(['Arquivo .tme', file.size], ['Entradas no ZIP', String(zip.count)], ['ZIP64', zip.zip64 ? 'sim' : 'não']); if (changes) L.push(['Alterações pendentes', String(changes)]); }
      return L;
    },
    canVerify(path) { const t = table.get(path); return !!(t && !t.isDir && t.src.kind === 'raw'); },
    async verify(path, onBytes) { const t = fileNode(path); return verifyEntry(t.src.file, t.src.entry, onBytes); },
    async verifyAll(onBytes, signal) {
      const bad = []; let n = 0;
      for (const t of table.values()) { if (t.isDir || t.src.kind !== 'raw') continue; if (signal && signal.aborted) throw new DOMException('Cancelado.', 'AbortError'); const r = await verifyEntry(t.src.file, t.src.entry, onBytes); n++; if (!r.ok) bad.push(t.path); }
      return { n, bad };
    },
    totalRaw() { let s = 0; for (const t of table.values()) if (!t.isDir && t.src.kind === 'raw') s += t.src.entry.usize; return s; },
  };
  return arc;
}
