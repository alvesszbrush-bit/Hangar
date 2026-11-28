// Hangar · Etapa 1: interface, painel simples e duplo, navegação e abrir .tme como pasta.
import { $, el, fmtVal, errStr, LS, ICON, fmtB } from './util.js';
import { Panel } from './panel.js';
import { opfsProvider, opfsSupported } from '../vfs/opfs.js';
import { sessionProvider, addSessionFile, sessionCount, onSessionChange } from '../vfs/session.js';
import { openArchive } from '../vfs/archive.js';

export const BUILD = '0.2.0 · Etapa 1';
const opfs = opfsProvider();

const home = {
  kind: 'home', label: 'Início', writable: false,
  async list() {
    return [
      { name: 'Armazenamento do app', isDir: true, target: opfs, sub: opfsSupported() ? 'Arquivos guardados no Hangar' : 'Indisponível neste navegador' },
      { name: 'Abertos nesta sessão', isDir: true, target: sessionProvider, sub: sessionCount() ? sessionCount() + (sessionCount() === 1 ? ' arquivo' : ' arquivos') + ' · usados sem cópia' : 'Nenhum ainda · use "Abrir .tme"' },
    ];
  },
  async info() { return [['Hangar', 'build ' + BUILD], ['Etapa atual', '1 · interface e navegação'], ['Próxima', '2 · selecionar, renomear, copiar, mover, excluir']]; },
};

// ---------- avisos e carregamento ----------
const toastBox = el('div', { class: 'toast', role: 'status', 'aria-live': 'polite', hidden: true });
let toastT = null;
function toast(msg, ms = 4200) { toastBox.textContent = msg; toastBox.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { toastBox.hidden = true; }, ms); }
const busyBox = el('div', { class: 'busy', hidden: true }, el('div', { class: 'spin' }), el('div', { class: 'busytxt' }));
async function busy(msg, fn) { busyBox.querySelector('.busytxt').textContent = msg; busyBox.hidden = false; try { return await fn(); } finally { busyBox.hidden = true; } }

// ---------- arquivos .tme abertos (compartilhados entre os painéis) ----------
const archives = new Map();
async function openArchiveIn(panel, prov, item) {
  const key = prov.kind + ':' + item.path;
  try {
    let arc = archives.get(key);
    if (!arc) {
      arc = await busy('Lendo o diretório de ' + item.name + '…', async () => openArchive(await prov.getFile(item.path), item.name));
      archives.set(key, arc);
    }
    await panel.enterProvider(arc);
  } catch (e) { toast('Não foi possível abrir ' + item.name + ': ' + errStr(e), 6500); }
}

// ---------- folha de propriedades ----------
const sheet = el('div', { class: 'sheet-wrap', hidden: true, onclick: e => { if (e.target === sheet) closeSheet(); } });
function closeSheet() { sheet.hidden = true; sheet.replaceChildren(); }
async function showInfo(panel, item) {
  const prov = item && item.target ? item.target : panel.cur.prov;
  const path = item ? (item.target ? '' : item.path) : panel.cur.path;
  let rows;
  try { rows = await prov.info(path); } catch (e) { return toast(errStr(e)); }
  const title = item ? item.name : (path ? path.split('/').pop() : panel.atHome ? 'Hangar' : prov.label);
  const res = el('pre', { class: 'detail', hidden: true }), prog = el('progress', { max: 1, value: 0, hidden: true });
  const acts = el('div', { class: 'acts' });
  if (item && !item.isDir && prov.canVerify && prov.canVerify(path)) {
    acts.append(el('button', { class: 'btn', type: 'button', onclick: async ev => {
      const b = ev.currentTarget; b.disabled = true; prog.hidden = false; res.hidden = true; let done = 0; const size = item.size || 1, t0 = performance.now();
      try { const r = await prov.verify(path, n => { done += n; prog.value = done / size; }); const s = (performance.now() - t0) / 1000;
        res.textContent = (r.ok ? '✓ CRC-32 confere' : '✗ CRC-32 NÃO confere (arquivo danificado)') + '\n' + fmtB(r.size) + ' em ' + s.toFixed(2).replace('.', ',') + ' s'; res.className = 'detail ' + (r.ok ? 'good' : 'bad'); }
      catch (e) { res.textContent = errStr(e); res.className = 'detail bad'; }
      res.hidden = false; prog.hidden = true; b.disabled = false;
    } }, 'Verificar CRC-32'));
  }
  if (item && !item.isDir && /\.(tme|zip)$/i.test(item.name) && prov.kind !== 'archive') acts.append(el('button', { class: 'btn primary', type: 'button', onclick: () => { closeSheet(); openArchiveIn(panel, prov, item); } }, 'Abrir como pasta'));
  acts.append(el('button', { class: 'btn', type: 'button', onclick: closeSheet }, 'Fechar'));
  sheet.replaceChildren(el('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Propriedades' },
    el('div', { class: 'grab' }), el('h2', {}, title),
    el('dl', { class: 'props' }, rows.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, fmtVal(v))])),
    prog, res,
    item && !item.isDir && prov.kind === 'archive' ? el('p', { class: 'hint' }, 'Editar, extrair e exportar este arquivo chegam nas próximas etapas.') : null,
    acts));
  sheet.hidden = false;
}

// ---------- painéis e layout ----------
const app = {
  home, toast,
  openArchive: openArchiveIn, showInfo,
  activate(p) { if (active === p) return; active = p; paintActive(); },
  saveState,
};
const A = new Panel(app, 'a'), B = new Panel(app, 'b');
let active = A, layout = LS.get('hangar.layout', 'single');
const panes = el('div', { class: 'panes' }, A.root, B.root);
const layoutBtn = el('button', { class: 'tbtn', type: 'button', onclick: () => setLayout(layout === 'dual' ? 'single' : 'dual') });
function setLayout(l) {
  layout = l; LS.set('hangar.layout', l); panes.classList.toggle('dual', l === 'dual'); B.root.hidden = l !== 'dual';
  if (l !== 'dual') active = A;
  layoutBtn.innerHTML = (l === 'dual' ? ICON.single : ICON.dual) + '<span>' + (l === 'dual' ? 'Um painel' : 'Dois painéis') + '</span>';
  layoutBtn.setAttribute('aria-pressed', l === 'dual');
  paintActive();
}
function paintActive() {
  for (const p of [A, B]) { const on = p === active; p.root.classList.toggle('active', on && layout === 'dual'); p.tag.textContent = layout === 'dual' ? (on ? 'ATIVO · origem' : 'destino') : ''; }
}
function saveState() {
  const s = {}; for (const p of [A, B]) { const t = p.trail; if (t.length === 2 && t[1].prov === opfs) s[p.id] = { opfs: t[1].path }; else if (t.length === 2 && t[1].prov === sessionProvider) s[p.id] = { session: true }; }
  LS.set('hangar.state', s);
}

// ---------- abrir .tme ----------
const input = el('input', { type: 'file', id: 'pick', multiple: true, class: 'hidden-input' });
input.addEventListener('change', async () => {
  const list = [...input.files]; input.value = ''; if (!list.length) return;
  const target = active, names = list.map(f => addSessionFile(f));
  const firstArc = list.findIndex(f => /\.(tme|zip)$/i.test(f.name));
  if (firstArc >= 0) { await openArchiveIn(target, sessionProvider, { name: names[firstArc], path: names[firstArc], isDir: false }); if (list.length > 1) toast((list.length - 1) + ' outro(s) arquivo(s) em "Abertos nesta sessão".'); }
  else { await target.go([{ prov: home, path: '' }, { prov: sessionProvider, path: '' }]); toast('Nenhum .tme/.zip na seleção. Os arquivos estão em "Abertos nesta sessão".'); }
});
onSessionChange(() => { for (const p of [A, B]) if (p.atHome || p.cur.prov === sessionProvider) p.refresh().catch(() => {}); });

// ---------- montagem ----------
document.body.append(
  el('header', { class: 'top' },
    el('div', { class: 'brand' }, el('h1', {}, 'Hangar'), el('span', { class: 'build' }, BUILD)),
    el('div', { class: 'tools' },
      el('label', { class: 'tbtn primary', for: 'pick', html: ICON.open + '<span>Abrir .tme</span>' }), input,
      layoutBtn,
      el('a', { class: 'tbtn ghost', href: 'diag.html', title: 'Página de diagnóstico (Etapa 0)', html: ICON.info + '<span>Diagnóstico</span>' }))),
  panes, sheet, busyBox, toastBox);
setLayout(layout);

(async () => {
  const st = LS.get('hangar.state', {});
  for (const p of [A, B]) {
    const s = st[p.id];
    if (s && s.opfs != null && opfsSupported()) { if (await p.go([{ prov: home, path: '' }, { prov: opfs, path: '' }])) if (s.opfs) await p.enterDir(s.opfs); }
    else if (s && s.session) await p.go([{ prov: home, path: '' }, { prov: sessionProvider, path: '' }]);
    else await p.refresh();
  }
})();
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.hidden) closeSheet(); });
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('./sw.js').catch(() => {});
if (navigator.storage && navigator.storage.persist) navigator.storage.persisted().then(p => { if (!p) navigator.storage.persist().catch(() => {}); }).catch(() => {});
