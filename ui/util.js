// Utilitários de interface.
import { LANG, LOCALE } from './i18n.js';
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
const dec = s => LANG === 'en' ? s : s.replace('.', ',');
export const fmtB = n => n == null ? '' : n < 1024 ? n + ' B' : n < MB ? dec((n / 1024).toFixed(1)) + ' KB' : n < 1024 * MB ? dec((n / MB).toFixed(1)) + ' MB' : dec((n / 1024 / MB).toFixed(2)) + ' GB';
const dtf = new Intl.DateTimeFormat(LOCALE, { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
export const fmtD = d => (d instanceof Date && !isNaN(d)) ? dtf.format(d) : '';
export const fmtVal = v => v instanceof Date ? fmtD(v) : typeof v === 'number' ? fmtB(v) + (v >= 1024 ? ' (' + v.toLocaleString(LOCALE) + ' bytes)' : '') : String(v);
export const errStr = e => (e && e.message ? e.message : String(e));
export const LS = {
  get(k, d = null) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (_) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} },
};
export const collator = new Intl.Collator(LOCALE, { numeric: true, sensitivity: 'base' });
// Extensão do nome. Ignora o número que o iPhone cola no fim em cópias: "x.tme 2", "x.tme (1)" → "tme".
export const ext = name => { const i = name.lastIndexOf('.'); return i > 0 ? name.slice(i + 1).toLowerCase().replace(/\s*\(?\d+\)?$/, '').trim() : ''; };
export const isArchiveName = name => ['tme', 'zip', 'rar'].includes(ext(name));
export const TEXT_EXT = ['tmc', 'tmd', 'txt', 'cfg', 'ini', 'xml', 'json', 'tmm', 'tmb', 'csv', 'log', 'md', 'js', 'html', 'css', 'lua', 'tml'];
export const IMG_EXT = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'];
export const isText = name => TEXT_EXT.includes(ext(name));
export const isImage = name => IMG_EXT.includes(ext(name)) || ['dds', 'ttx'].includes(ext(name));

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
  close: svg('<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  more: svg('<circle cx="5" cy="12" r="1.8" fill="currentColor"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/><circle cx="19" cy="12" r="1.8" fill="currentColor"/>'),
  plus: svg('<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'),
  copy: svg('<rect x="8" y="8" width="12" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8" fill="none" stroke="currentColor" stroke-width="1.7"/>'),
  move: svg('<path d="M4 12h13M13 7l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>'),
  trash: svg('<path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>'),
  pencil: svg('<path d="M5 19l1-4L15.5 5.5a2 2 0 0 1 3 3L9 18z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>'),
  star: svg('<path d="M12 4l2.4 5 5.4.6-4 3.8 1.1 5.4L12 16.2 7.1 18.8l1.1-5.4-4-3.8 5.4-.6z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>'),
  starFill: svg('<path d="M12 4l2.4 5 5.4.6-4 3.8 1.1 5.4L12 16.2 7.1 18.8l1.1-5.4-4-3.8 5.4-.6z" fill="currentColor"/>'),
  download: svg('<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 19h14" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>'),
  share: svg('<path d="M12 15V4M8 8l4-4 4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M7 11H5.5v9h13v-9H17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>'),
  zip: svg('<rect x="5" y="3" width="14" height="18" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M11 5h2M11 8h2M11 11h2M10.5 14h3v3h-3z" stroke="currentColor" stroke-width="1.4" fill="none"/>'),
  extract: svg('<path d="M4 7h6l2 2h8v10H4z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 11v6M9.5 14.5L12 17l2.5-2.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'),
  eye: svg('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="12" r="2.8" fill="none" stroke="currentColor" stroke-width="1.7"/>'),
  hex: svg('<path d="M4 8h3M4 12h3M4 16h3M10 8h10M10 12h10M10 16h6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'),
  select: svg('<rect x="4" y="4" width="16" height="16" rx="4" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8 12.5l3 3 5-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'),
  paste: svg('<rect x="5" y="5" width="14" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M9 5V3.5h6V5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 10v7M9 14l3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>'),
  save: svg('<path d="M5 4h11l3 3v13H5z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M8 4v5h7V4M8 20v-6h8v6" fill="none" stroke="currentColor" stroke-width="1.6"/>'),
  search: svg('<circle cx="11" cy="11" r="6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M15.5 15.5L20 20" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>'),
  refresh: svg('<path d="M19 12a7 7 0 1 1-2.05-4.95M19 4v4h-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'),
  shield: svg('<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M9 12l2 2 4-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'),
  undo: svg('<path d="M9 7L4 12l5 5M4 12h10a6 6 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'),
  folderPlus: svg('<path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4.2l2 2h8.8A1.5 1.5 0 0 1 21 8.5v9A1.5 1.5 0 0 1 19.5 19h-15A1.5 1.5 0 0 1 3 17.5z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 10v6M9 13h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'),
  stack: svg('<rect x="4" y="3" width="16" height="18" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M4 12h16" stroke="currentColor" stroke-width="1.7"/>'),
  swap: svg('<path d="M4 8h14l-3-3M20 16H6l3 3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'),
};
export function iconFor(item) {
  if (item.fav) return ICON.starFill;
  if (item.target) return item.target.kind === 'session' ? ICON.clock : ICON.drive;
  if (item.isDir) return ICON.folder;
  const e = ext(item.name);
  if (e === 'tme' || e === 'zip' || e === 'rar') return ICON.archive;
  if (['tmc', 'tmd', 'txt', 'cfg', 'ini', 'xml', 'json', 'tmm', 'tmb'].includes(e)) return ICON.text;
  if (['png', 'jpg', 'jpeg', 'webp', 'ttx', 'dds', 'bmp'].includes(e)) return ICON.image;
  return ICON.file;
}
