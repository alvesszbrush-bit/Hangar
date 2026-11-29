// Tema: escuro, claro ou automático (segue o iPhone). Aplicado antes de pintar pelo index.html.
const KEY = 'hangar.theme';
export const THEMES = [['dark', 'Escuro'], ['light', 'Claro'], ['auto', 'Automático (igual ao iPhone)']];
export const getTheme = () => { try { return JSON.parse(localStorage.getItem(KEY)) || 'dark'; } catch (_) { return 'dark'; } };
const mq = matchMedia('(prefers-color-scheme: light)');
export function applyTheme(t = getTheme()) {
  const eff = t === 'auto' ? (mq.matches ? 'light' : 'dark') : t;
  document.documentElement.dataset.theme = eff;
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = eff === 'light' ? '#cfe6ff' : '#1b3f7a';
}
export function setTheme(t) { try { localStorage.setItem(KEY, JSON.stringify(t)); } catch (_) {} applyTheme(t); }
mq.addEventListener && mq.addEventListener('change', () => { if (getTheme() === 'auto') applyTheme('auto'); });
