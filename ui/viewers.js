// Editor de texto, visualizador de imagens (PNG/JPG/WebP/DDS) e visualizador hex.
import { el, fmtB, ext, ICON, errStr } from './util.js';
import { fullscreen, confirm, alertBox } from './dialogs.js';
import { decodeText, encodeText, validateTmc, looksBinary, lineStart } from '../core/text.js';
import { decodeDDS } from '../core/dds.js';

const TEXT_MAX = 8 * 1048576;

async function readAll(app, prov, item, max) {
  const b = await app.blobOf(prov, item, max);
  if (!b) throw new Error('Arquivo grande demais para abrir aqui (' + fmtB(item.size) + ').');
  return new Uint8Array(await b.arrayBuffer());
}

// ---------- editor de texto ----------
export async function openEditor(app, prov, item) {
  if ((item.size || 0) > TEXT_MAX) { if (await confirm({ title: 'Arquivo grande', message: item.name + ' tem ' + fmtB(item.size) + '. O editor de texto aceita até 8 MB. Abrir no visualizador hex?', okLabel: 'Ver em hex' })) openHex(app, prov, item); return; }
  const bytes = await app.busy('Abrindo ' + item.name + '…', () => readAll(app, prov, item, TEXT_MAX));
  if (looksBinary(bytes) && !(await confirm({ title: 'Parece binário', message: item.name + ' tem bytes nulos e pode não ser texto. Editar como texto pode estragar o arquivo.', okLabel: 'Abrir mesmo assim', cancelLabel: 'Cancelar' }))) return;
  let meta; try { meta = decodeText(bytes); } catch (e) { return app.toast(errStr(e)); }
  const canSave = prov.writable;
  let dirty = false, savedText = meta.text;
  const ta = el('textarea', { class: 'editor', spellcheck: 'false', autocapitalize: 'off', autocorrect: 'off', autocomplete: 'off', wrap: 'off', 'aria-label': 'Conteúdo de ' + item.name });
  ta.value = meta.text;
  const st = el('div', { class: 'estatus' });
  const findIn = el('input', { class: 'field small', type: 'search', placeholder: 'Buscar', enterkeyhint: 'search', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' });
  const repIn = el('input', { class: 'field small', type: 'text', placeholder: 'Substituir por', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' });
  const findInfo = el('span', { class: 'finfo' });
  const findBar = el('div', { class: 'findbar', hidden: true }, findIn, el('button', { class: 'bbtn', type: 'button', onclick: () => findNext() }, 'Próximo'), repIn, el('button', { class: 'bbtn', type: 'button', onclick: () => replaceAll() }, 'Trocar todos'), findInfo);
  const issues = el('div', { class: 'issues', hidden: true });
  const lines = () => ta.value.split('\n').length;
  const pos = () => { const v = ta.value.slice(0, ta.selectionStart); const l = v.split('\n'); return 'Linha ' + l.length + ', col ' + (l[l.length - 1].length + 1); };
  const paint = () => { st.textContent = [meta.encoding.toUpperCase() + (meta.bom ? ' + BOM' : ''), meta.eol === '\r\n' ? 'CRLF (Windows)' : 'LF', lines() + ' linhas', pos(), dirty ? '● não salvo' : canSave ? 'salvo' : 'só leitura · salvar cria cópia'].join(' · '); };
  const goLine = n => { const i = lineStart(ta.value, n); ta.focus(); ta.setSelectionRange(i, ta.value.indexOf('\n', i) < 0 ? ta.value.length : ta.value.indexOf('\n', i)); const lh = parseFloat(getComputedStyle(ta).lineHeight) || 20; ta.scrollTop = Math.max(0, (n - 4) * lh); paint(); };
  const findNext = () => {
    const q = findIn.value; if (!q) return;
    const hay = ta.value.toLowerCase(), needle = q.toLowerCase();
    let i = hay.indexOf(needle, ta.selectionEnd); if (i < 0) i = hay.indexOf(needle);
    const count = hay.split(needle).length - 1; findInfo.textContent = count ? count + ' encontrado(s)' : 'nada encontrado';
    if (i >= 0) { ta.focus(); ta.setSelectionRange(i, i + q.length); const lh = parseFloat(getComputedStyle(ta).lineHeight) || 20; ta.scrollTop = Math.max(0, (ta.value.slice(0, i).split('\n').length - 4) * lh); paint(); }
  };
  const replaceAll = () => { const q = findIn.value; if (!q) return; const parts = ta.value.split(q); if (parts.length < 2) { findInfo.textContent = 'nada encontrado'; return; } ta.value = parts.join(repIn.value); findInfo.textContent = (parts.length - 1) + ' trocado(s)'; dirty = ta.value !== savedText; paint(); };
  findIn.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); findNext(); } });
  const validate = () => {
    const v = validateTmc(ta.value);
    const rows = [el('div', { class: 'ihead ' + (v.ok ? 'good' : 'bad') }, v.ok ? '✓ Estrutura válida: ' + v.tags + ' blocos "<…>", profundidade máxima ' + v.maxDepth + '.' : '✗ ' + v.errors.length + ' problema(s) na estrutura:')];
    for (const e of v.errors) rows.push(el('button', { class: 'issue bad', type: 'button', onclick: () => goLine(e.line) }, 'Linha ' + e.line + ', col ' + e.col + ': ' + e.msg));
    for (const w of v.warnings.slice(0, 5)) rows.push(el('button', { class: 'issue', type: 'button', onclick: () => goLine(w.line) }, 'Aviso · linha ' + w.line + ': ' + w.msg));
    rows.push(el('button', { class: 'bbtn', type: 'button', onclick: () => { issues.hidden = true; } }, 'Fechar'));
    issues.replaceChildren(...rows); issues.hidden = false;
    return v;
  };
  const save = async () => {
    let out; try { out = encodeText(ta.value, meta); } catch (e) { return alertBox('Não foi possível salvar', errStr(e)); }
    if (/\.(tmc|tmd)$/i.test(item.name)) { const v = validateTmc(ta.value); if (!v.ok) { validate(); if (!(await confirm({ title: 'Estrutura com problemas', message: 'O validador encontrou ' + v.errors.length + ' problema(s) (veja a lista). O Aerofly pode não carregar este arquivo. Salvar mesmo assim?', okLabel: 'Salvar mesmo assim' }))) return; } }
    try {
      const blob = new Blob([out], { type: 'text/plain' });
      if (canSave) { await app.busy('Salvando…', () => prov.writeFrom(item.path, { blob, size: blob.size })); app.toast(prov.kind === 'archive' ? 'Salvo no .tme como alteração pendente. Use "Salvar .tme" para gerar o arquivo.' : 'Salvo.'); }
      else { const name = await app.saveCopyToApp(blob, item.name); app.toast('Este local é só leitura. Cópia salva no armazenamento do app: ' + name); }
      savedText = ta.value; dirty = false; paint(); app.refreshAll();
    } catch (e) { alertBox('Não foi possível salvar', errStr(e)); }
  };
  ta.addEventListener('input', () => { dirty = ta.value !== savedText; paint(); });
  ['keyup', 'click', 'select'].forEach(ev => ta.addEventListener(ev, paint));
  ta.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); } if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') { e.preventDefault(); findBar.hidden = false; findIn.focus(); } });
  const tool = (label, icon, fn, cls = '') => el('button', { class: 'tbtn ' + cls, type: 'button', 'aria-label': label, onclick: fn, html: icon + '<span>' + label + '</span>' });
  const fs = fullscreen({
    title: item.name,
    tools: [tool('Buscar', ICON.search, () => { findBar.hidden = !findBar.hidden; if (!findBar.hidden) findIn.focus(); }, 'ghost'),
      /\.(tmc|tmd)$/i.test(item.name) ? tool('Validar', ICON.shield, validate, 'ghost') : null,
      tool(canSave ? 'Salvar' : 'Salvar cópia', ICON.save, save, 'primary')],
    body: el('div', { class: 'ebody' }, findBar, issues, ta, st),
    onClose: async () => !dirty || await confirm({ title: 'Descartar alterações?', message: 'As alterações em ' + item.name + ' não foram salvas.', okLabel: 'Descartar', danger: true }),
  });
  paint();
  return fs;
}

// ---------- imagens ----------
function canvasFrom(rgba, w, h) { const c = el('canvas', { class: 'imgc' }); c.width = w; c.height = h; c.getContext('2d').putImageData(new ImageData(rgba, w, h), 0, 0); return c; }
const findSig = (u8, sig, lim = 4096) => { outer: for (let i = 0; i <= Math.min(lim, u8.length - sig.length); i++) { for (let k = 0; k < sig.length; k++) if (u8[i + k] !== sig[k]) continue outer; return i; } return -1; };
const hexHead = (u8, n = 64) => { const L = []; for (let o = 0; o < Math.min(n, u8.length); o += 16) { const r = u8.subarray(o, o + 16); L.push(o.toString(16).padStart(4, '0') + '  ' + [...r].map(b => b.toString(16).padStart(2, '0')).join(' ').padEnd(48) + ' ' + [...r].map(b => b >= 32 && b < 127 ? String.fromCharCode(b) : '·').join('')); } return L.join('\n'); };

export async function openImage(app, prov, item) {
  const e = ext(item.name);
  const blob = await app.busy('Abrindo ' + item.name + '…', () => app.blobOf(prov, item, 256 * 1048576));
  if (!blob) return app.toast('Imagem grande demais para abrir (' + fmtB(item.size) + ').');
  const info = el('div', { class: 'iinfo' }), stage = el('div', { class: 'istage fit' });
  let view = null, url = null;
  try {
    if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'].includes(e)) {
      url = URL.createObjectURL(blob); view = el('img', { class: 'imgc', src: url, alt: item.name });
      await new Promise((res, rej) => { view.onload = res; view.onerror = () => rej(new Error('O Safari não conseguiu decodificar esta imagem.')); });
      info.textContent = view.naturalWidth + '×' + view.naturalHeight + ' px · ' + fmtB(item.size);
    } else {
      const u8 = new Uint8Array(await blob.arrayBuffer());
      let off = e === 'dds' ? 0 : findSig(u8, [0x44, 0x44, 0x53, 0x20]);
      const png = findSig(u8, [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]), jpg = findSig(u8, [0xFF, 0xD8, 0xFF]);
      if (off >= 0) {
        const d = decodeDDS(u8.subarray(off)); view = canvasFrom(d.rgba, d.width, d.height);
        info.textContent = d.width + '×' + d.height + ' px · ' + d.format + ' · ' + d.mips + ' nível(is) de mip' + (off ? ' · DDS embutido a partir do byte ' + off : '');
      } else if (png >= 0 || jpg >= 0) {
        const o = png >= 0 ? png : jpg; url = URL.createObjectURL(blob.slice(o)); view = el('img', { class: 'imgc', src: url, alt: item.name });
        await new Promise((res, rej) => { view.onload = res; view.onerror = () => rej(new Error('Imagem embutida não decodificou.')); });
        info.textContent = view.naturalWidth + '×' + view.naturalHeight + ' px · ' + (png >= 0 ? 'PNG' : 'JPEG') + ' embutido no byte ' + o;
      } else {
        throw new Error('Formato .' + e + ' ainda não reconhecido. O Alv Files só mostra o que já foi testado com arquivos reais; me mande uma amostra para eu adicionar o suporte.\n\nCabeçalho (64 bytes):\n' + hexHead(u8));
      }
    }
  } catch (err) {
    if (url) URL.revokeObjectURL(url);
    return alertBox('Não foi possível mostrar ' + item.name, el('pre', { class: 'detail' }, errStr(err)), [{ label: 'Ver em hex', value: 'hex', run: () => { setTimeout(() => openHex(app, prov, item), 0); } }]);
  }
  stage.append(view);
  stage.addEventListener('click', () => stage.classList.toggle('fit'));
  const bgBtn = el('button', { class: 'tbtn ghost', type: 'button', onclick: () => stage.classList.toggle('checker') }, 'Fundo');
  fullscreen({ title: item.name, tools: [bgBtn], body: el('div', { class: 'ibody' }, stage, el('div', { class: 'ifoot' }, info, el('span', { class: 'hint' }, 'Toque na imagem para alternar entre ajustar à tela e tamanho real.'))), onClose: () => { if (url) URL.revokeObjectURL(url); return true; } });
}

// ---------- hex ----------
export async function openHex(app, prov, item) {
  const PAGE = 4096;
  const src = await prov.source(item.path), size = src.size || 0, pages = Math.max(1, Math.ceil(size / PAGE));
  const read = async (start, len) => prov.readRange ? prov.readRange(item.path, start, len) : new Uint8Array(await src.blob.slice(start, start + len).arrayBuffer());
  const pre = el('pre', { class: 'hexv' }), pageInfo = el('span', { class: 'finfo' });
  const go = el('input', { class: 'field small', type: 'text', placeholder: 'Ir para offset (ex.: 0x1F00 ou 8000)', inputmode: 'text', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' });
  let page = 0;
  const show = async p => {
    page = Math.max(0, Math.min(pages - 1, p)); pre.textContent = 'Lendo…';
    try {
      const u8 = await read(page * PAGE, PAGE), L = [];
      for (let o = 0; o < u8.length; o += 16) {
        const r = u8.subarray(o, o + 16), off = page * PAGE + o;
        L.push(off.toString(16).toUpperCase().padStart(8, '0') + '  ' + [...r].map(b => b.toString(16).toUpperCase().padStart(2, '0')).join(' ').padEnd(47) + '  ' + [...r].map(b => b >= 32 && b < 127 ? String.fromCharCode(b) : '.').join(''));
      }
      pre.textContent = L.join('\n') || '(vazio)';
      pageInfo.textContent = 'Página ' + (page + 1) + ' de ' + pages + ' · ' + fmtB(size);
      pre.scrollTop = 0;
    } catch (e) { pre.textContent = errStr(e); }
  };
  go.addEventListener('keydown', e => { if (e.key !== 'Enter') return; e.preventDefault(); const v = go.value.trim(); const n = /^0x/i.test(v) ? parseInt(v, 16) : /[a-f]/i.test(v) ? parseInt(v, 16) : parseInt(v, 10); if (!isNaN(n)) show(Math.floor(n / PAGE)); });
  const nav = el('div', { class: 'findbar' },
    el('button', { class: 'bbtn', type: 'button', onclick: () => show(0) }, '⇤'), el('button', { class: 'bbtn', type: 'button', onclick: () => show(page - 1) }, '◀'),
    el('button', { class: 'bbtn', type: 'button', onclick: () => show(page + 1) }, '▶'), el('button', { class: 'bbtn', type: 'button', onclick: () => show(pages - 1) }, '⇥'), go, pageInfo);
  fullscreen({ title: item.name + ' · hex', body: el('div', { class: 'ebody' }, nav, pre) });
  if (prov.kind === 'archive' && !src.blob && size > 64 * 1048576) app.toast('Arquivo comprimido grande: páginas longe do início demoram um pouco mais para abrir.');
  show(0);
}
