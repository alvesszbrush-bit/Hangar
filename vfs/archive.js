// Provedor "conteúdo de um .tme/ZIP": mostra o arquivo como uma pasta navegável.
// Só lê o diretório central (rápido mesmo com centenas de MB). Nada é gravado no original.
import { openZip, verifyEntry, hex8 } from '../core/zip.js';

const METHOD = { 0: 'Sem compressão (stored)', 8: 'Deflate' };

function newDir(name, path) { return { name, path, isDir: true, children: new Map(), entry: null, mtime: null }; }

export function buildTree(entries) {
  const root = newDir('', '');
  for (const e of entries) {
    const parts = e.name.replace(/\\/g, '/').split('/').filter(p => p && p !== '.');
    if (!parts.length) continue;
    let dir = root;
    const last = e.isDir ? parts.length : parts.length - 1;
    for (let i = 0; i < last; i++) {
      let child = dir.children.get(parts[i]);
      if (!child || !child.isDir) { child = newDir(parts[i], parts.slice(0, i + 1).join('/')); dir.children.set(parts[i], child); }
      dir = child;
    }
    if (e.isDir) { dir.entry = e; dir.mtime = e.ntfs ? e.ntfs.m : e.mtime; continue; }
    const name = parts[parts.length - 1];
    dir.children.set(name, { name, path: parts.join('/'), isDir: false, entry: e, size: e.usize, mtime: e.ntfs ? e.ntfs.m : e.mtime });
  }
  // totais por pasta (quantidade de itens diretos, tamanho somado de tudo dentro)
  (function sum(d) { let size = 0, files = 0; for (const c of d.children.values()) { if (c.isDir) { sum(c); size += c.size; files += c.files; } else { size += c.size; files++; } } d.size = size; d.files = files; return d; })(root);
  return root;
}

export async function openArchive(file, label) {
  const zip = await openZip(file);
  const root = buildTree(zip.entries);
  const node = path => {
    let n = root;
    for (const p of path ? path.split('/') : []) { n = n.isDir ? n.children.get(p) : null; if (!n) throw new Error('Caminho não existe dentro do arquivo: ' + path); }
    return n;
  };
  const toItem = n => ({ name: n.name, path: n.path, isDir: n.isDir, size: n.size, mtime: n.mtime, count: n.isDir ? n.children.size : undefined });
  return {
    kind: 'archive', label: label || file.name, file, zip, root, writable: false,
    async list(path) { const n = node(path); if (!n.isDir) throw new Error('Não é uma pasta: ' + path); return [...n.children.values()].map(toItem); },
    async info(path) {
      const n = node(path), e = n.entry, L = [['Nome', n.name || (label || file.name)], ['Caminho', n.path || '/']];
      if (n.isDir) { L.push(['Itens nesta pasta', String(n.children.size)], ['Arquivos dentro (total)', String(n.files)], ['Tamanho descomprimido', n.size]); }
      else {
        L.push(['Tamanho', e.usize], ['Comprimido', e.csize], ['Compressão', (METHOD[e.method] || 'Método ' + e.method) + (e.usize ? ' · ' + Math.max(0, Math.floor((1 - e.csize / e.usize) * 100)) + '% menor' : '')], ['CRC-32', hex8(e.crc)]);
      }
      if (n.mtime) L.push(['Modificado', n.mtime]);
      if (e && e.ntfs) L.push(['Criado (NTFS)', e.ntfs.c]);
      if (!n.path) L.push(['Arquivo .tme', file.size], ['Entradas no ZIP', String(zip.count)], ['ZIP64', zip.zip64 ? 'sim' : 'não']);
      return L;
    },
    canVerify(path) { const n = node(path); return !n.isDir; },
    async verify(path, onBytes) { const n = node(path); return verifyEntry(file, n.entry, onBytes); },
  };
}
