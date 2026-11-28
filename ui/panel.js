// Um painel do gerenciador: local atual, trilha, ordenação, seleção e lista.
import { el, fmtB, fmtD, collator, iconFor, isArchiveName, ICON, LS } from './util.js';

const SORTS = [
  { id: 'name', label: 'Nome', cmp: (a, b) => collator.compare(a.name, b.name) },
  { id: 'size', label: 'Tamanho', cmp: (a, b) => (b.size || 0) - (a.size || 0) || collator.compare(a.name, b.name) },
  { id: 'date', label: 'Data', cmp: (a, b) => (b.mtime ? +b.mtime : 0) - (a.mtime ? +a.mtime : 0) || collator.compare(a.name, b.name) },
];
const LONG_MS = 480;

export class Panel {
  constructor(app, id) {
    this.app = app; this.id = id;
    this.trail = [{ prov: app.home, path: '' }];
    this.sort = LS.get('hangar.sort.' + id, 'name');
    this.items = []; this.sorted = []; this.scroll = new Map();
    this.selecting = false; this.sel = new Set();
    this.crumbs = el('div', { class: 'crumbs', role: 'navigation', 'aria-label': 'Caminho' });
    this.upBtn = el('button', { class: 'ibtn', type: 'button', 'aria-label': 'Subir uma pasta', html: ICON.back, onclick: () => this.up() });
    this.sortBtn = el('button', { class: 'ibtn sortb', type: 'button', 'aria-label': 'Ordenar', onclick: () => this.cycleSort() });
    this.moreBtn = el('button', { class: 'ibtn', type: 'button', 'aria-label': 'Mais opções desta pasta', html: ICON.more, onclick: () => this.app.folderMenu(this) });
    this.pendBar = el('div', { class: 'bar pend', hidden: true });
    this.pasteBar = el('div', { class: 'bar paste', hidden: true });
    this.list = el('div', { class: 'list', role: 'list' });
    this.status = el('div', { class: 'status' });
    this.tag = el('span', { class: 'tag' });
    this.foot = el('footer', { class: 'pfoot' }, this.status, this.tag);
    this.selCount = el('span', { class: 'selcount' });
    const sb = (label, icon, action, cls = '') => el('button', { class: 'sbtn ' + cls, type: 'button', 'aria-label': label, onclick: () => this.app.selectionAction(this, action) }, el('span', { html: icon }), el('small', {}, label));
    this.selBar = el('footer', { class: 'selbar', hidden: true },
      el('button', { class: 'sbtn', type: 'button', 'aria-label': 'Sair da seleção', onclick: () => this.endSelect() }, el('span', { html: ICON.close }), this.selCount),
      el('button', { class: 'sbtn', type: 'button', 'aria-label': 'Selecionar tudo', onclick: () => this.selectAll() }, el('span', { html: ICON.select }), el('small', {}, 'Tudo')),
      sb('Copiar', ICON.copy, 'copy'), sb('Mover', ICON.move, 'move'), sb('Excluir', ICON.trash, 'delete', 'danger'), sb('Mais', ICON.more, 'more'));
    this.root = el('section', { class: 'pane', 'data-pane': id },
      el('header', { class: 'phead' }, this.upBtn, this.crumbs, this.sortBtn, this.moreBtn),
      this.pendBar, this.pasteBar, this.list, this.foot, this.selBar);
    this.root.addEventListener('pointerdown', () => this.app.activate(this), true);
    this.root.addEventListener('focusin', () => this.app.activate(this));
    this.bindGestures();
    this.renderSort();
  }
  get cur() { return this.trail[this.trail.length - 1]; }
  get atHome() { return this.trail.length === 1; }
  get prov() { return this.cur.prov; }

  async go(trail, keepScroll) {
    this.scroll.set(this.key(), this.list.scrollTop);
    const old = this.trail; this.trail = trail;
    if (this.selecting) this.endSelect(true);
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
    if (this.selecting) return this.endSelect();
    if (this.atHome) return;
    const c = this.cur;
    if (c.path) { const i = c.path.lastIndexOf('/'); return this.go([...this.trail.slice(0, -1), { prov: c.prov, path: i < 0 ? '' : c.path.slice(0, i) }], true); }
    return this.go(this.trail.slice(0, -1), true);
  }
  cycleSort() { const i = SORTS.findIndex(s => s.id === this.sort); this.sort = SORTS[(i + 1) % SORTS.length].id; LS.set('hangar.sort.' + this.id, this.sort); this.renderSort(); this.renderList(); }
  renderSort() { const s = SORTS.find(x => x.id === this.sort) || SORTS[0]; this.sortBtn.innerHTML = ICON.sort + '<span>' + s.label + '</span>'; }

  async refresh() {
    const { prov, path } = this.cur;
    if (!this.items.length) this.list.replaceChildren(el('div', { class: 'empty' }, 'Carregando…'));
    const top = this.list.scrollTop;
    this.items = await prov.list(path);
    const have = new Set(this.items.map(i => i.path)); for (const p of [...this.sel]) if (!have.has(p)) this.sel.delete(p);
    this.renderCrumbs(); this.renderList(); this.renderBars();
    this.list.scrollTop = top;
  }
  renderBars() {
    const prov = this.cur.prov;
    // alterações pendentes no .tme
    const arcs = this.trail.map(f => f.prov).filter(p => p.kind === 'archive' && p.dirty);
    if (arcs.length) {
      const a = arcs[arcs.length - 1];
      this.pendBar.replaceChildren(el('span', { class: 'bartxt', title: a.label }, el('b', {}, String(a.changeCount)), a.changeCount === 1 ? ' alteração pendente' : ' alterações pendentes'),
        el('button', { class: 'bbtn', type: 'button', onclick: () => this.app.discardArchive(this, a) }, 'Descartar'),
        el('button', { class: 'bbtn primary', type: 'button', onclick: () => this.app.saveArchive(this, a) }, 'Salvar .tme'));
      this.pendBar.hidden = false;
    } else this.pendBar.hidden = true;
    // colar
    const cb = this.app.clip;
    if (cb && prov.writable) {
      const n = cb.items.length;
      this.pasteBar.replaceChildren(el('span', { class: 'bartxt' }, (cb.move ? 'Mover ' : 'Colar ') + n + (n === 1 ? ' item' : ' itens') + ' aqui'),
        el('button', { class: 'bbtn', type: 'button', onclick: () => this.app.setClip(null) }, 'Cancelar'),
        el('button', { class: 'bbtn primary', type: 'button', onclick: () => this.app.paste(this) }, cb.move ? 'Mover aqui' : 'Colar aqui'));
      this.pasteBar.hidden = false;
    } else this.pasteBar.hidden = true;
  }
  renderCrumbs() {
    const parts = [];
    this.trail.forEach((f, fi) => {
      parts.push({ label: fi === 0 ? 'Início' : f.prov.label, trail: [...this.trail.slice(0, fi), { prov: f.prov, path: '' }] });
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
    if (!this.atHome && !this.selecting) frag.append(this.row({ name: '..', isDir: true, up: true }, -1));
    items.forEach((it, i) => frag.append(this.row(it, i)));
    if (!items.length) frag.append(el('div', { class: 'empty' }, this.emptyText()));
    this.list.replaceChildren(frag);
    this.sorted = items;
    const files = items.filter(i => !i.isDir), dirs = items.length - files.length, total = files.reduce((a, i) => a + (i.size || 0), 0);
    this.status.textContent = this.atHome ? '' : [dirs ? dirs + (dirs === 1 ? ' pasta' : ' pastas') : '', files.length ? files.length + (files.length === 1 ? ' arquivo' : ' arquivos') + ' · ' + fmtB(total) : ''].filter(Boolean).join(' · ') || 'vazia';
    this.root.classList.toggle('selecting', this.selecting);
    this.updateSelCount();
  }
  emptyText() {
    const k = this.cur.prov.kind;
    if (k === 'session') return 'Nenhum arquivo aberto. Toque em "Abrir .tme" no topo.';
    if (k === 'opfs') return this.cur.path ? 'Pasta vazia.' : 'O armazenamento do app está vazio. Use ⋯ → "Importar arquivos aqui", ou copie arquivos de um .tme para cá.';
    return 'Pasta vazia.';
  }
  row(it, i) {
    let sub;
    if (it.up) sub = 'Subir';
    else if (it.target) sub = it.sub || '';
    else if (it.isDir) sub = [it.count != null ? it.count + (it.count === 1 ? ' item' : ' itens') : '', it.size ? fmtB(it.size) : '', fmtD(it.mtime)].filter(Boolean).join(' · ');
    else sub = [fmtB(it.size), fmtD(it.mtime)].filter(Boolean).join(' · ');
    const kind = it.up ? 'up' : it.isDir ? 'dir' : isArchiveName(it.name) ? 'arc' : 'file';
    const on = this.sel.has(it.path);
    return el('div', { class: 'row ' + kind + (on ? ' on' : '') + (it.changed ? ' changed' : ''), role: 'listitem', 'data-i': i, tabindex: '0', 'aria-selected': this.selecting ? String(on) : null },
      this.selecting && !it.up ? el('span', { class: 'cbox', html: on ? ICON.check : '' }) : null,
      el('span', { class: 'ico', html: it.up ? ICON.up : iconFor(it) }),
      el('span', { class: 'txt' }, el('span', { class: 'nm' }, it.name, it.changed ? el('i', { class: 'dot', title: 'Alterado (pendente)' }) : null), sub ? el('span', { class: 'sub' }, sub) : null),
      kind === 'arc' && !this.selecting && this.cur.prov.kind !== 'archive' ? el('span', { class: 'badge' }, 'abrir') : null);
  }
  itemAt(rowEl) { const i = +rowEl.dataset.i; return i < 0 ? { up: true } : this.sorted[i]; }

  // ---------- seleção ----------
  startSelect(it) { if (this.atHome) return; this.selecting = true; this.sel.clear(); if (it && !it.up) this.sel.add(it.path); this.foot.hidden = true; this.selBar.hidden = false; this.renderList(); }
  endSelect(quiet) { this.selecting = false; this.sel.clear(); this.foot.hidden = false; this.selBar.hidden = true; if (!quiet) this.renderList(); }
  toggle(it) { if (it.up) return; this.sel.has(it.path) ? this.sel.delete(it.path) : this.sel.add(it.path); const r = this.list.querySelector('.row[data-i="' + this.sorted.indexOf(it) + '"]'); if (r) { const on = this.sel.has(it.path); r.classList.toggle('on', on); r.setAttribute('aria-selected', on); const cb = r.querySelector('.cbox'); if (cb) cb.innerHTML = on ? ICON.check : ''; } this.updateSelCount(); }
  selectAll() { const all = this.sorted.length && this.sorted.every(i => this.sel.has(i.path)); this.sel.clear(); if (!all) this.sorted.forEach(i => this.sel.add(i.path)); this.renderList(); }
  selected() { return this.sorted.filter(i => this.sel.has(i.path)); }
  updateSelCount() { this.selCount.textContent = String(this.sel.size); }

  async activateItem(it) {
    if (this.selecting) return this.toggle(it);
    if (it.up) return this.up();
    if (it.target) return this.enterProvider(it.target, it.targetPath || '');
    if (it.isDir) return this.enterDir(it.path);
    return this.app.openItem(this, it);
  }
  bindGestures() {
    let t = null, start = null, longFired = false, rowEl = null;
    const clear = () => { clearTimeout(t); t = null; if (rowEl) rowEl.classList.remove('press'); };
    this.list.addEventListener('pointerdown', e => {
      rowEl = e.target.closest('.row'); if (!rowEl || e.button > 0) return;
      start = { x: e.clientX, y: e.clientY }; longFired = false; rowEl.classList.add('press');
      t = setTimeout(() => {
        longFired = true; clear(); const it = this.itemAt(rowEl); if (it.up) return;
        if (navigator.vibrate) navigator.vibrate(10);
        if (this.selecting) this.toggle(it); else this.app.itemMenu(this, it);
      }, LONG_MS);
    });
    this.list.addEventListener('pointermove', e => { if (t && start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) clear(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => this.list.addEventListener(ev, clear));
    this.list.addEventListener('contextmenu', e => { const r = e.target.closest('.row'); if (r) { e.preventDefault(); if (!longFired && e.pointerType !== 'touch' && !('ontouchstart' in window)) { const it = this.itemAt(r); if (!it.up) this.app.itemMenu(this, it); } } });
    this.list.addEventListener('click', e => {
      const r = e.target.closest('.row'); if (!r) return;
      if (longFired) { longFired = false; return; }
      this.activateItem(this.itemAt(r));
    });
    this.list.addEventListener('keydown', e => {
      const r = e.target.closest('.row'); if (!r) return;
      if (e.key === 'Enter') this.activateItem(this.itemAt(r));
      else if (e.key === ' ') { e.preventDefault(); const it = this.itemAt(r); if (!it.up) { if (!this.selecting) this.startSelect(it); else this.toggle(it); } }
      else if (e.key === 'Backspace') this.up();
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const n = e.key === 'ArrowDown' ? r.nextElementSibling : r.previousElementSibling; if (n && n.classList.contains('row')) n.focus(); }
    });
  }
}
