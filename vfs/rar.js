// Provedor "conteúdo de um .rar": só leitura. Usa o descompactador oficial do RAR (unrar) compilado para
// WebAssembly (vendor/unrar, MIT + licença unRAR). Lista as pastas na hora e extrai cada arquivo quando você abre/copia.
import { treeFrom } from './archive.js';

export const isRarSig = u8 => u8.length >= 6 && u8[0] === 0x52 && u8[1] === 0x61 && u8[2] === 0x72 && u8[3] === 0x21 && u8[4] === 0x1A && u8[5] === 0x07;
const norm = p => p.replace(/\\/g, '/').split('/').filter(s => s && s !== '.' && s !== '..').join('/');
export const MAX_RAR = 700 * 1048576;   // o .rar inteiro precisa caber na memória do iPhone

let mod = null, wasm = null;
async function lib() {
  if (!mod) mod = await import('../vendor/unrar/index.js');
  if (!wasm) { const r = await fetch(new URL('../vendor/unrar/unrar.wasm', import.meta.url)); if (!r.ok) throw new Error('Não foi possível carregar o leitor de RAR.'); wasm = await r.arrayBuffer(); }
  return mod;
}
const PW = new Set(['ERAR_MISSING_PASSWORD', 'ERAR_BAD_PASSWORD']);
function rarError(e) {
  const m = { ERAR_BAD_DATA: 'O .rar está danificado (cabeçalho ou dados corrompidos).', ERAR_BAD_ARCHIVE: 'Este arquivo não é um .rar válido.', ERAR_UNKNOWN_FORMAT: 'Formato de .rar desconhecido.', ERAR_NO_MEMORY: 'Memória insuficiente para abrir este .rar.', ERAR_EOPEN: 'Este .rar faz parte de um conjunto de volumes (part1, part2…). Junte as partes num único .rar no computador.', ERAR_EREAD: 'Não foi possível ler o .rar até o fim. Se ele for parte de um conjunto (part1, part2…), junte as partes num único .rar no computador.', ERAR_BAD_PASSWORD: 'Senha incorreta.', ERAR_MISSING_PASSWORD: 'Este .rar tem senha.' };
  return new Error((e && m[e.reason]) || (e && e.message) || String(e));
}

// askPassword(wrong:boolean) → Promise<string|null>
export async function openRar(file, label, askPassword) {
  if (file.size > MAX_RAR) throw new Error('O .rar tem ' + Math.round(file.size / 1048576) + ' MB. O limite para abrir .rar no iPhone é de ' + (MAX_RAR / 1048576) + ' MB, porque ele precisa caber inteiro na memória.');
  const { createExtractorFromData } = await lib();
  const data = await file.arrayBuffer();
  let password = '', headers, arcFlags;
  for (let tries = 0; ; tries++) {
    try {
      const ex = await createExtractorFromData({ wasmBinary: wasm, data, password });
      const list = ex.getFileList(); arcFlags = list.arcHeader.flags; headers = [...list.fileHeaders];
      break;
    } catch (e) {
      if (!PW.has(e && e.reason) || !askPassword) throw rarError(e);
      const p = await askPassword(tries > 0 || e.reason === 'ERAR_BAD_PASSWORD'); if (p == null) throw new DOMException('Cancelado.', 'AbortError');
      password = p;
    }
  }
  const byPath = new Map();
  for (const h of headers) {
    const path = norm(h.name); if (!path) continue;
    const mtime = h.time ? new Date(h.time) : null;
    byPath.set(path, { path, isDir: h.flags.directory, size: h.unpSize, mtime, h });
  }
  const tree = treeFrom([...byPath.values()]);
  const node = path => { let n = tree; for (const p of path ? path.split('/') : []) { n = n.isDir ? n.children.get(p) : null; if (!n) throw new Error('Caminho não existe dentro do .rar: ' + path); } return n; };
  const fileNode = path => { const t = byPath.get(path); if (!t || t.isDir) throw new Error('Arquivo não encontrado: ' + path); return t; };

  // cache pequeno dos últimos arquivos extraídos (até 64 MB)
  const cache = new Map(); let cached = 0;
  const remember = (k, b) => { cache.set(k, b); cached += b.size; for (const [kk, bb] of cache) { if (cached <= 64 * 1048576 || cache.size <= 1) break; cache.delete(kk); cached -= bb.size; } };
  async function extract(path) {
    if (cache.has(path)) return cache.get(path);
    const t = fileNode(path);
    for (let tries = 0; ; tries++) {
      try {
        const ex = await createExtractorFromData({ wasmBinary: wasm, data, password });
        const it = ex.extract({ files: [t.h.name], password });
        let out = null;
        for (const f of it.files) { if (f.extraction) out = f.extraction; }
        if (!out) throw new Error('Não foi possível extrair ' + path);
        const blob = new Blob([out]);
        remember(path, blob);
        return blob;
      } catch (e) {
        if (!PW.has(e && e.reason) || !askPassword) throw rarError(e);
        const p = await askPassword(tries > 0 || e.reason === 'ERAR_BAD_PASSWORD'); if (p == null) throw new DOMException('Cancelado.', 'AbortError');
        password = p;
      }
    }
  }
  const toItem = n => ({ name: n.name, path: n.path, isDir: n.isDir, size: n.size, mtime: n.mtime, count: n.isDir ? n.children.size : undefined });
  return {
    kind: 'rar', label: label || file.name, file, writable: false,
    async list(path) { const n = node(path); if (!n.isDir) throw new Error('Não é uma pasta: ' + path); return [...n.children.values()].map(toItem); },
    async stat(path) { if (!path) return { isDir: true }; try { const n = node(path); return { isDir: n.isDir, size: n.size, mtime: n.mtime }; } catch (_) { return null; } },
    async source(path) { const t = fileNode(path), b = await extract(path); return { size: b.size, mtime: t.mtime || new Date(), blob: b }; },
    async getBlob(path, max = 256 * 1048576) { const t = fileNode(path); if (t.size > max) return null; return extract(path); },
    async readRange(path, start, len) { const b = await extract(path); return new Uint8Array(await b.slice(start, start + len).arrayBuffer()); },
    async info(path) {
      const n = node(path), t = n.node, h = t && t.h;
      const L = [['Nome', n.name || label || file.name], ['Caminho', n.path || '/']];
      if (n.isDir) L.push(['Itens nesta pasta', String(n.children.size)], ['Arquivos dentro (total)', String(n.files)], ['Tamanho descomprimido', n.size]);
      else if (h) L.push(['Tamanho', h.unpSize], ['Comprimido', h.packSize], ['Compressão', 'RAR ' + h.unpVer + ' · ' + h.method], ['CRC-32', (h.crc >>> 0).toString(16).toUpperCase().padStart(8, '0')], ['Com senha', h.flags.encrypted ? 'sim' : 'não']);
      if (n.mtime) L.push(['Modificado', n.mtime]);
      if (!n.path) L.push(['Arquivo .rar', file.size], ['Entradas', String(headers.length)], ['Sólido', arcFlags.solid ? 'sim' : 'não'], ['Somente leitura', 'Para mudar algo, extraia para o armazenamento do app e depois compacte em .zip/.tme']);
      return L;
    },
  };
}
