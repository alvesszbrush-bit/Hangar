// Utilitários de interface.
export const MB = 1048576;
export const $ = (s, r = document) => r.querySelector(s);
export function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') n.className = v;
    else if (k === 'html') n.innerHTML = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) n.append(c.nodeType ? c : document.createTextNode(c));
  return n;
}
export const fmtB = n => n == null ? '' : n < 1024 ? n + ' B' : n < MB ? (n / 1024).toFixed(1).replace('.', ',') + ' KB' : n < 1024 * MB ? (n / MB).toFixed(1).replace('.', ',') + ' MB' : (n / 1024 / MB).toFixed(2).replace('.', ',') + ' GB';
const dtf = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
export const fmtD = d => (d instanceof Date && !isNaN(d)) ? dtf.format(d) : '';
export const fmtVal = v => v instanceof Date ? fmtD(v) : typeof v === 'number' ? fmtB(v) + (v >= 1024 ? ' (' + v.toLocaleString('pt-BR') + ' bytes)' : '') : String(v);
export const errStr = e => (e && e.message ? e.message : String(e));
export const LS = {
  get(k, d = null) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (_) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} },
};
export const collator = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });
export const ext = name => { const i = name.lastIndexOf('.'); return i > 0 ? name.slice(i + 1).toLowerCase() : ''; };
export const isArchiveName = name => ['tme', 'zip'].includes(ext(name));

const svg = d => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>';
export const ICON = {
  folder: svg('<path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4.2l2 2h8.8A1.5 1.5 0 0 1 21 8.5v9A1.5 1.5 0 0 1 19.5 19h-15A1.5 1.5 0 0 1 3 17.5z" fill="currentColor"/>'),
  up: svg('<path d="M12 5l-6 6h4v8h4v-8h4z" fill="currentColor"/>'),
  file: svg('<path d="M6 3h8l4 4v14H6z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M14 3v4h4" fill="none" stroke="currentColor" stroke-width="1.6"/>'),
  archive: svg('<path d="M6 3h8l4 4v14H6z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M11 5h2M11 8h2M11 11h2M10.5 14h3v3h-3z" stroke="currentColor" stroke-width="1.5" fill="none"/>'),
  text: svg('<path d="M6 3h8l4 4v14H6z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M9 11h6M9 14h6M9 17h4" stroke="currentColor" stroke-width="1.5"/>'),
  image: svg('<rect x="4" y="5" width="16" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="9" cy="10" r="1.6" fill="currentColor"/><path d="M5 17l5-5 3 3 2-2 4 4" fill="none" stroke="currentColor" stroke-width="1.6"/>'),
  drive: svg('<rect x="3" y="6" width="18" height="12" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="17" cy="12" r="1.3" fill="currentColor"/><path d="M6 12h6" stroke="currentColor" stroke-width="1.6"/>'),
  clock: svg('<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 8v4l3 2" fill="none" stroke="currentColor" stroke-width="1.6"/>'),
  back: svg('<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'),
  sort: svg('<path d="M7 4v16M4 17l3 3 3-3M17 20V4M14 7l3-3 3 3" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'),
  info: svg('<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 11v5M12 8v.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  single: svg('<rect x="4" y="4" width="16" height="16" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.7"/>'),
  dual: svg('<rect x="3" y="4" width="18" height="16" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 4v16" stroke="currentColor" stroke-width="1.7"/>'),
  open: svg('<path d="M12 15V4M8 8l4-4 4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 13v6h14v-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>'),
  swap: svg('<path d="M4 8h14l-3-3M20 16H6l3 3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'),
};
export function iconFor(item) {
  if (item.target) return item.target.kind === 'session' ? ICON.clock : ICON.drive;
  if (item.isDir) return ICON.folder;
  const e = ext(item.name);
  if (e === 'tme' || e === 'zip') return ICON.archive;
  if (['tmc', 'tmd', 'txt', 'cfg', 'ini', 'xml', 'json', 'tmm', 'tmb'].includes(e)) return ICON.text;
  if (['png', 'jpg', 'jpeg', 'webp', 'ttx', 'dds', 'bmp'].includes(e)) return ICON.image;
  return ICON.file;
}
