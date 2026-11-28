// Um painel do gerenciador: local atual, histórico (trilha), ordenação e lista.
import { el, fmtB, fmtD, collator, iconFor, isArchiveName, ICON, LS } from './util.js';

const SORTS = [
  { id: 'name', label: 'Nome', cmp: (a, b) => collator.compare(a.name, b.name) },
  { id: 'size', label: 'Tamanho', cmp: (a, b) => (b.size || 0) - (a.size || 0) || collator.compare(a.name, b.name) },
  { id: 'date', label: 'Data', cmp: (a, b) => (b.mtime ? +b.mtime : 0) - (a.mtime ? +a.mtime : 0) || collator.compare(a.name, b.name) },
];
const LONG_MS = 480;

export class Panel {
  // app: { home, openArchive(prov, item), showInfo(panel, item), toast(msg), activate(panel) }
  constructor(app, id) {
    this.app = app; this.id = id;
    this.trail = [{ prov: app.home, path: '' }];
    this.sort = LS.get('hangar.sort.' + id, 'name');
    this.items = []; this.scroll = new Map();
    this.crumbs = el('div', { class: 'crumbs', role: 'navigation', 'aria-label': 'Caminho' });
    this.upBtn = el('button', { class: 'ibtn', type: 'button', 'aria-label': 'Subir uma pasta', html: ICON.back, onclick: () => this.up() });
    this.sortBtn = el('button', { class: 'ibtn sortb', type: 'button', 'aria-label': 'Ordenar', onclick: () => this.cycleSort() });
    this.infoBtn = el('button', { class: 'ibtn', type: 'button', 'aria-label': 'Propriedades desta pasta', html: ICON.info, onclick: () => this.app.showInfo(this, null) });
    this.list = el('div', { class: 'list', role: 'list' });
    this.status = el('div', { class: 'status' });
    this.tag = el('span', { class: 'tag' });
    this.root = el('section', { class: 'pane', 'data-pane': id },
      el('header', { class: 'phead' }, this.upBtn, this.crumbs, this.sortBtn, this.infoBtn),
      this.list,
      el('footer', { class: 'pfoot' }, this.status, this.tag));
    this.root.addEventListener('pointerdown', () => this.app.activate(this), true);
    this.bindGestures();
    this.renderSort();
  }
  get cur() { return this.trail[this.trail.length - 1]; }
  get atHome() { return this.trail.length === 1; }

  async go(trail, keepScroll) {
    const prevKey = this.key(); this.scroll.set(prevKey, this.list.scrollTop);
    const old = this.trail; this.trail = trail;
    try { await this.refresh(); }
    catch (e) { this.trail = old; this.app.toast(e.message || String(e)); await this.refresh().catch(() => {}); return false; }
    this.list.scrollTop = keepScroll ? (this.scroll.get(this.key()) || 0) : 0;
    this.app.saveState();
    return true;
  }
  key() { return this.trail.map(f => (f.prov.label || f.prov.kind) + ':' + f.path).join('|'); }
  enterDir(path) { return this.go([...this.trail.slice(0, -1), { prov: this.cur.prov, path }]); }
  enterProvider(prov, path = '') { return this.go([...this.trail, { prov, path }]); }
  up() {
    if (this.atHome) return;
    const c = this.cur;
    if (c.path) { const i = c.path.lastIndexOf('/'); return this.go([...this.trail.slice(0, -1), { prov: c.prov, path: i < 0 ? '' : c.path.slice(0, i) }], true); }
    return this.go(this.trail.slice(0, -1), true);
  }
  cycleSort() { const i = SORTS.findIndex(s => s.id === this.sort); this.sort = SORTS[(i + 1) % SORTS.length].id; LS.set('hangar.sort.' + this.id, this.sort); this.renderSort(); this.renderList(); }
  renderSort() { const s = SORTS.find(x => x.id === this.sort) || SORTS[0]; this.sortBtn.innerHTML = ICON.sort + '<span>' + s.label + '</span>'; }

  async refresh() {
    const { prov, path } = this.cur;
    this.list.replaceChildren(el('div', { class: 'empty' }, 'Carregando…'));
    this.items = await prov.list(path);
    this.renderCrumbs(); this.renderList();
  }
  renderCrumbs() {
    const parts = [];
    this.trail.forEach((f, fi) => {
      const lab = fi === 0 ? 'Início' : f.prov.label;
      parts.push({ label: lab, trail: [...this.trail.slice(0, fi), { prov: f.prov, path: '' }] });
      if (f.path) { const segs = f.path.split('/'); segs.forEach((s, si) => parts.push({ label: s, trail: [...this.trail.slice(0, fi), { prov: f.prov, path: segs.slice(0, si + 1).join('/') }] })); }
    });
    this.crumbs.replaceChildren(...parts.flatMap((p, i) => {
      const last = i === parts.length - 1;
      const b = el('button', { class: 'crumb' + (last ? ' here' : ''), type: 'button', onclick: () => { if (!last) this.go(p.trail, true); } }, p.label);
      return i ? [el('span', { class: 'sep', 'aria-hidden': 'true' }, '›'), b] : [b];
    }));
    this.upBtn.disabled = this.atHome;
    requestAnimationFrame(() => { this.crumbs.scrollLeft = this.crumbs.scrollWidth; });
  }
  renderList() {
    const s = SORTS.find(x => x.id === this.sort) || SORTS[0];
    const items = this.atHome ? this.items : [...this.items].sort((a, b) => (b.isDir - a.isDir) || s.cmp(a, b));
    const frag = document.createDocumentFragment();
    if (!this.atHome) frag.append(this.row({ name: '..', isDir: true, up: true }, -1));
    items.forEach((it, i) => frag.append(this.row(it, i)));
    if (!items.length) frag.append(el('div', { class: 'empty' }, this.cur.prov.kind === 'session' ? 'Nenhum arquivo aberto. Toque em "Abrir .tme" no topo.' : this.cur.prov.kind === 'opfs' ? 'O armazenamento do app está vazio. Importar arquivos para cá chega na Etapa 3.' : 'Pasta vazia.'));
    this.list.replaceChildren(frag);
    this.sorted = items;
    const files = items.filter(i => !i.isDir), dirs = items.length - files.length, total = files.reduce((a, i) => a + (i.size || 0), 0);
    this.status.textContent = this.atHome ? '' : [dirs ? dirs + (dirs === 1 ? ' pasta' : ' pastas') : '', files.length ? files.length + (files.length === 1 ? ' arquivo' : ' arquivos') + ' · ' + fmtB(total) : ''].filter(Boolean).join(' · ') || 'vazia';
  }
  row(it, i) {
    let sub;
    if (it.up) sub = 'Subir';
    else if (it.target) sub = it.sub || '';
    else if (it.isDir) sub = [it.count != null ? it.count + (it.count === 1 ? ' item' : ' itens') : '', it.size ? fmtB(it.size) : '', fmtD(it.mtime)].filter(Boolean).join(' · ');
    else sub = [fmtB(it.size), fmtD(it.mtime)].filter(Boolean).join(' · ');
    const kind = it.up ? 'up' : it.isDir ? 'dir' : isArchiveName(it.name) && this.cur.prov.kind !== 'archive' ? 'arc' : 'file';
    return el('div', { class: 'row ' + kind, role: 'listitem', 'data-i': i, tabindex: '0' },
      el('span', { class: 'ico', html: it.up ? ICON.up : iconFor(it) }),
      el('span', { class: 'txt' }, el('span', { class: 'nm' }, it.name), sub ? el('span', { class: 'sub' }, sub) : null),
      kind === 'arc' ? el('span', { class: 'badge' }, 'abrir') : null);
  }
  itemAt(rowEl) { const i = +rowEl.dataset.i; return i < 0 ? { up: true } : this.sorted[i]; }

  async activateItem(it) {
    if (it.up) return this.up();
    if (it.target) return this.enterProvider(it.target);
    if (it.isDir) return this.enterDir(it.path);
    if (isArchiveName(it.name) && this.cur.prov.kind !== 'archive') return this.app.openArchive(this, this.cur.prov, it);
    return this.app.showInfo(this, it);
  }
  bindGestures() {
    let t = null, start = null, longFired = false, rowEl = null;
    const clear = () => { clearTimeout(t); t = null; if (rowEl) rowEl.classList.remove('press'); };
    this.list.addEventListener('pointerdown', e => {
      rowEl = e.target.closest('.row'); if (!rowEl || e.button > 0) return;
      start = { x: e.clientX, y: e.clientY }; longFired = false; rowEl.classList.add('press');
      t = setTimeout(() => { longFired = true; clear(); const it = this.itemAt(rowEl); if (!it.up) { if (navigator.vibrate) navigator.vibrate(10); this.app.showInfo(this, it); } }, LONG_MS);
    });
    this.list.addEventListener('pointermove', e => { if (t && start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) clear(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => this.list.addEventListener(ev, clear));
    this.list.addEventListener('contextmenu', e => { if (e.target.closest('.row')) e.preventDefault(); });
    this.list.addEventListener('click', e => {
      const r = e.target.closest('.row'); if (!r) return;
      if (longFired) { longFired = false; return; }
      this.activateItem(this.itemAt(r));
    });
    this.list.addEventListener('keydown', e => {
      const r = e.target.closest('.row'); if (!r) return;
      if (e.key === 'Enter') this.activateItem(this.itemAt(r));
      else if (e.key === 'Backspace') this.up();
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = e.key === 'ArrowDown' ? r.nextElementSibling : r.previousElementSibling; if (n && n.classList.contains('row')) n.focus(); }
    });
  }
}
