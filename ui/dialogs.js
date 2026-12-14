// Diálogos: folhas, menus, confirmação, nome, progresso e telas cheias. Todos devolvem Promises.
import { el, fmtB, ICON } from './util.js';

let z = 20;
function layer(cls, onBackdrop) {
  const wrap = el('div', { class: cls }); wrap.style.zIndex = ++z;
  if (onBackdrop) wrap.addEventListener('click', e => { if (e.target === wrap) onBackdrop(); });
  document.body.append(wrap);
  const prevFocus = document.activeElement;
  return { wrap, close() { wrap.remove(); z--; if (prevFocus && prevFocus.focus) try { prevFocus.focus({ preventScroll: true }); } catch (_) {} } };
}
const stack = [];
document.addEventListener('keydown', e => { if (e.key === 'Escape' && stack.length) { e.preventDefault(); stack[stack.length - 1](); } });

// Folha genérica. actions: [{ label, value, primary, danger }]
export function sheet({ title, body = [], actions = [{ label: 'Fechar', value: null }], dismiss = null, wide = false }) {
  return new Promise(resolve => {
    let done = false;
    const finish = v => { if (done) return; done = true; stack.pop(); L.close(); resolve(v); };
    const L = layer('sheet-wrap', () => finish(dismiss));
    stack.push(() => finish(dismiss));
    const acts = el('div', { class: 'acts' }, actions.map(a => el('button', { class: 'btn' + (a.primary ? ' primary' : '') + (a.danger ? ' danger' : ''), type: 'button', onclick: async () => { if (a.run) { const r = await a.run(); if (r === false) return; } finish(a.value); } }, a.label)));
    const s = el('div', { class: 'sheet' + (wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': title || 'Diálogo' }, el('div', { class: 'grab' }), title ? el('h2', {}, title) : null, ...body, actions.length ? acts : null);
    L.wrap.append(s);
    const f = s.querySelector('input,textarea,.btn.primary,.btn'); if (f) setTimeout(() => f.focus(), 30);
  });
}

// Menu de ações. items: [{ label, value, icon, danger, hint }] ou null para separador
export function menu(title, items, sub) {
  return new Promise(resolve => {
    let done = false;
    const finish = v => { if (done) return; done = true; stack.pop(); L.close(); resolve(v); };
    const L = layer('sheet-wrap', () => finish(null));
    stack.push(() => finish(null));
    const clean = items.filter(Boolean).filter((it, i, a) => it !== '-' || (i > 0 && i < a.length - 1 && a[i - 1] !== '-'));
    const list = el('div', { class: 'menu' }, clean.map(it => it === '-' ? el('div', { class: 'msep' }) :
      el('button', { class: 'mitem' + (it.danger ? ' danger' : ''), type: 'button', disabled: !!it.disabled, onclick: () => finish(it.value) },
        el('span', { class: 'mico', html: it.icon || '' }), el('span', { class: 'mtxt' }, el('span', {}, it.label), it.hint ? el('small', {}, it.hint) : null))));
    L.wrap.append(el('div', { class: 'sheet', role: 'menu', 'aria-label': title }, el('div', { class: 'grab' }), title ? el('h2', { class: 'mtitle' }, title) : null, sub ? el('p', { class: 'hint' }, sub) : null, list,
      el('div', { class: 'acts' }, el('button', { class: 'btn', type: 'button', onclick: () => finish(null) }, 'Cancelar'))));
    const f = list.querySelector('.mitem:not([disabled])'); if (f) setTimeout(() => f.focus(), 30);
  });
}

export async function confirm({ title, message, okLabel = 'OK', danger = false, cancelLabel = 'Cancelar' }) {
  return !!(await sheet({ title, body: [el('p', { class: 'msg' }, message)], actions: [{ label: cancelLabel, value: false }, { label: okLabel, value: true, primary: !danger, danger }], dismiss: false }));
}
export async function alertBox(title, message, extra = []) { await sheet({ title, body: [typeof message === 'string' ? el('p', { class: 'msg' }, message) : message], actions: [...extra, { label: 'OK', value: true, primary: true }] }); }

export function choose(title, message, options) {
  return sheet({ title, body: [el('p', { class: 'msg' }, message)], actions: options, dismiss: null });
}

// Pede um nome. Seleciona só a parte antes da extensão.
export function prompt({ title, value = '', okLabel = 'OK', validate, placeholder = '', type = 'text' }) {
  const input = el('input', { class: 'field', type, value, placeholder, autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done' });
  const errP = el('p', { class: 'err', hidden: true });
  const p = sheet({ title, body: [input, errP], dismiss: null, actions: [
    { label: 'Cancelar', value: null },
    { label: okLabel, primary: true, value: undefined, run: () => { const e = validate && validate(input.value); if (e) { errP.textContent = e; errP.hidden = false; return false; } okVal = input.value.trim(); } },
  ] }).then(v => v === undefined ? okVal : v);
  let okVal = null;
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); input.closest('.sheet').querySelector('.btn.primary').click(); } });
  setTimeout(() => { input.focus(); const i = value.lastIndexOf('.'); try { if (type === 'text') input.setSelectionRange(0, i > 0 ? i : value.length); } catch (_) {} }, 60);
  return p;
}

// Progresso com cancelar. Retorna { update(done,total,label), signal, close() }
export function progress(title, { cancellable = true, controller } = {}) {
  const ac = controller || new AbortController();
  const bar = el('progress', { max: 1, value: 0 }), lab = el('p', { class: 'plabel' }, ''), num = el('p', { class: 'pnum' }, '');
  const L = layer('sheet-wrap center');
  const cancel = el('button', { class: 'btn', type: 'button', onclick: () => { ac.abort(); cancel.disabled = true; cancel.textContent = 'Cancelando…'; } }, 'Cancelar');
  L.wrap.append(el('div', { class: 'sheet small', role: 'dialog', 'aria-label': title }, el('h2', {}, title), lab, bar, num, cancellable ? el('div', { class: 'acts' }, cancel) : null));
  const t0 = performance.now();
  return {
    signal: ac.signal,
    update(done, total, label) {
      bar.value = total ? Math.min(1, done / total) : 0; if (label != null) lab.textContent = label;
      const s = (performance.now() - t0) / 1000;
      num.textContent = total > 1 ? fmtB(done) + ' de ' + fmtB(total) + (s > 1 ? ' · ' + fmtB(done / s) + '/s' : '') : '';
    },
    close() { L.close(); },
  };
}

// Tela cheia (editor e visualizadores).
export function fullscreen({ title, tools = [], body, onClose }) {
  const L = layer('full');
  const close = async () => { if (onClose && (await onClose()) === false) return; stack.splice(stack.indexOf(close), 1); L.close(); };
  stack.push(close);
  const head = el('header', { class: 'fhead' },
    el('button', { class: 'ibtn', type: 'button', 'aria-label': 'Fechar', html: ICON.close, onclick: close }),
    el('h2', { class: 'ftitle' }, title), el('div', { class: 'ftools' }, tools));
  L.wrap.append(head, body);
  return { close, wrap: L.wrap, head };
}
