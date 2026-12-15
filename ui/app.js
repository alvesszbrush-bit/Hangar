// Alv Files · app principal: painéis, ações de arquivo, importar/exportar, editar .tme e visualizadores.
import { el, fmtVal, errStr, LS, ICON, fmtB, ext, isArchiveName, isText, isImage, MB } from './util.js';
import { Panel } from './panel.js';
import { sheet, menu, confirm, alertBox, choose, prompt, progress } from './dialogs.js';
import { openEditor, openImage, openHex } from './viewers.js';
import { createHome } from './home.js';
import { LANGS, LANG, setLang, startI18n } from './i18n.js';
import { THEMES, getTheme, setTheme, applyTheme } from './theme.js';
import { opfsProvider, opfsSupported, opfsSink, cleanTmp, TMP } from '../vfs/opfs.js';
import { sessionProvider, addSessionFile, sessionCount, onSessionChange } from '../vfs/session.js';
import { openArchive } from '../vfs/archive.js';
import { openRar, isRarSig } from '../vfs/rar.js';
import { transfer, removeAll, renameItem, uniqueName, validName, join, dirName } from '../vfs/ops.js';
import { writeZip } from '../core/zipwrite.js';
import { validateTmc, decodeText } from '../core/text.js';

export const BUILD = '1.8.1';
const LOGO = '<svg viewBox="0 0 512 512"><path d="M150 388 L236 124 H292 L378 388 H318 L300 330 H228 L210 388 Z M244 280 H284 L264 214 Z" fill="currentColor"/><rect x="150" y="408" width="228" height="18" rx="9" fill="#e10600"/></svg>';
const SHARE_LIMIT = 800 * MB;   // medido no iPhone: acima disso a folha de Compartilhar trava
const opfs = opfsProvider();

// ---------- favoritos ----------
const favs = () => LS.get('hangar.favs', []);
const isFav = path => favs().includes(path);
function toggleFav(path) { const f = favs(); const i = f.indexOf(path); if (i >= 0) f.splice(i, 1); else f.push(path); LS.set('hangar.favs', f); refreshAll(); return i < 0; }

const home = {
  kind: 'home', label: 'Início', writable: false,
  async list() {
    const L = [
      { name: 'Armazenamento do app', isDir: true, target: opfs, path: '#opfs', sub: opfsSupported() ? 'Arquivos guardados no Alv Files' + (usage ? ' · ' + fmtB(usage) + ' em uso' : '') : 'Indisponível neste navegador' },
      { name: 'Abertos nesta sessão', isDir: true, target: sessionProvider, path: '#session', sub: sessionCount() ? sessionCount() + (sessionCount() === 1 ? ' arquivo' : ' arquivos') + ' · usados sem cópia' : 'Nenhum ainda · use "Abrir .tme"' },
    ];
    for (const f of favs()) L.push({ name: f.split('/').pop(), isDir: true, target: opfs, targetPath: f, fav: true, path: '#fav:' + f, sub: 'Favorito · /' + f });
    return L;
  },
  async info() { return [['Alv Files', 'build ' + BUILD], ['Pressionar e segurar', 'Abre o menu de ações de um item (copiar, mover, renomear, exportar…)'], ['Onde ficam os arquivos', 'No armazenamento privado do app, dentro do Safari. Para levar ao Aerofly, use Exportar → Salvar em Arquivos.']]; },
};
let usage = 0;
async function updateUsage() { try { usage = (await navigator.storage.estimate()).usage || 0; } catch (_) {} }

// ---------- avisos e carregamento ----------
const toastBox = el('div', { class: 'toast', role: 'status', 'aria-live': 'polite', hidden: true });
let toastT = null;
function toast(msg, ms = 4200) { toastBox.textContent = msg; toastBox.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { toastBox.hidden = true; }, ms); }
const busyBox = el('div', { class: 'busy', hidden: true }, el('div', { class: 'spin' }), el('div', { class: 'busytxt' }));
let busyN = 0, busyPaused = 0;
async function busy(msg, fn) { busyBox.querySelector('.busytxt').textContent = msg; busyN++; const t = setTimeout(() => { if (busyN && !busyPaused) busyBox.hidden = false; }, 120); try { return await fn(); } finally { clearTimeout(t); if (!--busyN) busyBox.hidden = true; } }
// esconde o "carregando" enquanto um diálogo pede algo ao usuário no meio de uma operação
async function askDuringBusy(fn) { busyPaused++; busyBox.hidden = true; try { return await fn(); } finally { if (!--busyPaused && busyN) busyBox.hidden = false; } }
const isAbort = e => e && e.name === 'AbortError';
async function fail(title, e) { if (isAbort(e)) return toast('Cancelado.'); console.error(e); await alertBox(title, errStr(e)); }

// ---------- conteúdo dos arquivos ----------
async function blobOf(prov, item, max = 64 * MB) {
  if (prov.getBlob) return prov.getBlob(item.path, max);
  const s = await prov.source(item.path); if (s.blob) return s.blob;
  return s.size <= max ? new Response(s.stream()).blob() : null;
}
let tmpN = 0;
const tmpPath = name => TMP + '/' + Date.now().toString(36) + (tmpN++) + '/' + name;
// Arquivo com acesso aleatório em disco (para abrir .tme dentro de .tme e para exportar).
async function materialize(prov, item, label) {
  const s = await prov.source(item.path); if (s.blob) return s.blob;
  const p = tmpPath(item.name), pr = progress(label || 'Extraindo ' + item.name + '…'); let d = 0;
  try { await opfs.writeFrom(p, s, n => { d += n; pr.update(d, s.size); }); } finally { pr.close(); }
  return opfs.getFile(p);
}
async function saveCopyToApp(blob, name) { const n = await uniqueName(opfs, '', name); await opfs.writeFrom(n, { blob, size: blob.size }); return n; }

// ---------- .tme abertos (compartilhados entre os painéis) ----------
const archives = new Map();
function invalidate(prov, path) { if (prov !== opfs) return; for (const k of [...archives.keys()]) { const p = k.slice(5); if (k.startsWith('opfs:') && (p === path || p.startsWith(path + '/'))) { const a = archives.get(k); if (!a.dirty) archives.delete(k); } } }
async function getArchive(prov, item) {
  const nested = prov.kind === 'archive' || prov.kind === 'rar';
  const key = prov.kind + ':' + (nested ? prov.label + '/' : '') + item.path;
  let arc = archives.get(key);
  if (!arc) {
    const file = !nested && prov.getFile ? await prov.getFile(item.path) : await materialize(prov, item);
    const head = new Uint8Array(await file.slice(0, 8).arrayBuffer());
    if (isRarSig(head) || (ext(item.name) === 'rar' && !(head[0] === 0x50 && head[1] === 0x4B))) {
      const ask = wrong => askDuringBusy(() => prompt({ title: wrong ? 'Senha incorreta. Tente de novo' : 'Este .rar tem senha', value: '', placeholder: 'Senha', type: 'password', okLabel: 'Abrir' }));
      arc = await busy('Lendo ' + item.name + '…', () => openRar(file, item.name, ask));
    } else {
      arc = await busy('Lendo o diretório de ' + item.name + '…', () => openArchive(file, item.name));
      arc.onChange = () => { for (const p of [A, B]) if (p.trail.some(f => f.prov === arc)) p.renderBars(); };
    }
    arc.origin = { prov, path: item.path };
    archives.set(key, arc);
  }
  return arc;
}
async function openArchiveIn(panel, prov, item) {
  try { await panel.enterProvider(await getArchive(prov, item)); }
  catch (e) { if (isAbort(e)) return; toast('Não foi possível abrir ' + item.name + ': ' + errStr(e), 6500); }
}

// ---------- abrir por tipo ----------
// Reconhece .tme/ZIP pelo conteúdo (assinatura "PK\x03\x04"), mesmo com nome estranho.
// Reconhece .tme/ZIP ("PK\x03\x04") e .rar ("Rar!") pelo conteúdo, mesmo com nome estranho.
async function sniffZip(prov, it) {
  if (it.isDir || (it.size != null && it.size < 22) || prov.kind === 'rar') return false;
  try {
    const b = prov.readRange ? await prov.readRange(it.path, 0, 8) : new Uint8Array(await (await prov.source(it.path)).blob.slice(0, 8).arrayBuffer());
    return (b[0] === 0x50 && b[1] === 0x4B && b[2] === 3 && b[3] === 4) || isRarSig(b);
  } catch (_) { return false; }
}
async function openItem(panel, it) {
  const prov = panel.prov;
  try {
    if (isArchiveName(it.name) || (!isText(it.name) && !isImage(it.name) && await sniffZip(prov, it))) return openArchiveIn(panel, prov, it);
    if (isText(it.name)) return await openEditor(app, prov, it);
    if (isImage(it.name)) return await openImage(app, prov, it);
    return itemMenu(panel, it);
  } catch (e) { fail('Não foi possível abrir ' + it.name, e); }
}

// ---------- propriedades ----------
async function showInfo(panel, item) {
  const prov = item && item.target ? item.target : panel.prov;
  const path = item ? (item.target ? item.targetPath || '' : item.path) : panel.cur.path;
  let rows; try { rows = await prov.info(path); } catch (e) { return toast(errStr(e)); }
  const title = item ? item.name : (path ? path.split('/').pop() : panel.atHome ? 'Alv Files' : prov.label);
  const res = el('pre', { class: 'detail', hidden: true }), bar = el('progress', { max: 1, value: 0, hidden: true });
  const body = [el('dl', { class: 'props' }, rows.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, fmtVal(v))])), bar, res];
  const actions = [];
  if (item && !item.isDir && prov.canVerify && prov.canVerify(path)) actions.push({ label: 'Verificar CRC-32', run: async () => {
    bar.hidden = false; res.hidden = true; let done = 0; const t0 = performance.now();
    try { const r = await prov.verify(path, n => { done += n; bar.value = done / (item.size || 1); }); res.textContent = (r.ok ? '✓ CRC-32 confere' : '✗ CRC-32 NÃO confere (arquivo danificado)') + '\n' + fmtB(r.size) + ' em ' + ((performance.now() - t0) / 1000).toFixed(2).replace('.', ',') + ' s'; res.className = 'detail ' + (r.ok ? 'good' : 'bad'); }
    catch (e) { res.textContent = errStr(e); res.className = 'detail bad'; }
    res.hidden = false; bar.hidden = true; return false;
  } });
  actions.push({ label: 'Fechar', value: null, primary: true });
  await sheet({ title, body, actions });
}

// ---------- menus ----------
const other = panel => layout === 'dual' ? (panel === A ? B : A) : null;
async function itemMenu(panel, it) {
  const prov = panel.prov, o = other(panel), e = ext(it.name);
  const isArc = !it.isDir && (isArchiveName(it.name) || await sniffZip(prov, it));
  if (it.target) { const v = await menu(it.name, [{ label: 'Abrir', value: 'open', icon: ICON.folder }, it.fav ? { label: 'Remover dos favoritos', value: 'unfav', icon: ICON.star } : null, { label: 'Propriedades', value: 'info', icon: ICON.info }].filter(Boolean)); if (v === 'open') panel.activateItem(it); else if (v === 'unfav') toggleFav(it.targetPath); else if (v === 'info') showInfo(panel, it); return; }
  const w = prov.writable, oW = o && o.prov.writable;
  const v = await menu(it.name, [
    it.isDir ? { label: 'Abrir', value: 'open', icon: ICON.folder } : null,
    isArc ? { label: 'Abrir como pasta', value: 'open', icon: ICON.archive } : null,
    !it.isDir && isText(it.name) ? { label: 'Editar texto', value: 'edit', icon: ICON.pencil } : null,
    !it.isDir && !isText(it.name) && !isArc && !isImage(it.name) && (it.size || 0) <= 8 * MB ? { label: 'Abrir como texto', value: 'edit', icon: ICON.text } : null,
    !it.isDir && isImage(it.name) ? { label: 'Ver imagem', value: 'img', icon: ICON.eye } : null,
    !it.isDir ? { label: 'Ver em hex', value: 'hex', icon: ICON.hex } : null,
    '-',
    { label: 'Selecionar', value: 'select', icon: ICON.select },
    oW ? { label: 'Copiar para o outro painel', value: 'copyO', icon: ICON.copy, hint: o.prov.label + (o.cur.path ? ' / ' + o.cur.path : '') } : { label: 'Copiar', value: 'copy', icon: ICON.copy, hint: 'Depois navegue até o destino e toque em "Colar aqui"' },
    (w || prov.closable) ? (oW ? { label: 'Mover para o outro painel', value: 'moveO', icon: ICON.move } : { label: 'Mover', value: 'move', icon: ICON.move }) : null,
    (w || prov.renamable) ? { label: 'Renomear', value: 'rename', icon: ICON.pencil, hint: prov.renamable && !w ? 'Muda o nome no app; o original no iPhone fica igual' : null } : null,
    isArc ? { label: oW ? 'Extrair para o outro painel' : prov.kind === 'opfs' ? 'Extrair aqui' : 'Extrair para o armazenamento do app', value: 'extract', icon: ICON.extract } : null,
    prov.kind === 'opfs' ? { label: 'Compactar em .zip', value: 'zip', icon: ICON.zip } : null,
    prov.kind === 'session' ? { label: 'Importar para o app', value: 'import', icon: ICON.download, hint: 'Guarda uma cópia no armazenamento do app' } : null,
    { label: it.isDir ? 'Exportar como .zip' : 'Exportar (Baixar / Compartilhar)', value: 'export', icon: ICON.share },
    !it.isDir && /\.(tmc|tmd)$/i.test(it.name) ? { label: 'Validar estrutura', value: 'validate', icon: ICON.shield } : null,
    prov.kind === 'opfs' && it.isDir ? { label: isFav(it.path) ? 'Remover dos favoritos' : 'Adicionar aos favoritos', value: 'fav', icon: isFav(it.path) ? ICON.starFill : ICON.star } : null,
    { label: 'Propriedades', value: 'info', icon: ICON.info },
    '-',
    w ? { label: 'Excluir', value: 'delete', icon: ICON.trash, danger: true } : prov.closable ? { label: 'Fechar (tirar da lista)', value: 'delete', icon: ICON.close, danger: true } : null,
  ], [fmtB(it.size), prov.label].filter(Boolean).join(' · '));
  if (!v) return;
  try {
    switch (v) {
      case 'open': return it.isDir ? panel.enterDir(it.path) : openArchiveIn(panel, prov, it);
      case 'edit': return await openEditor(app, prov, it);
      case 'img': return await openImage(app, prov, it);
      case 'hex': return await openHex(app, prov, it);
      case 'select': return panel.startSelect(it);
      case 'copy': case 'move': return setClip({ src: prov, items: [it], move: v === 'move' });
      case 'copyO': case 'moveO': return doTransfer(panel, [it], prov, o.prov, o.cur.path, v === 'moveO', o);
      case 'rename': return renameUI(panel, it);
      case 'extract': return extractUI(panel, it);
      case 'zip': return compressUI(panel, [it]);
      case 'import': return doTransfer(panel, [it], prov, opfs, '', false, null, 'Importado para o armazenamento do app.');
      case 'export': return exportUI(prov, [it]);
      case 'validate': return validateUI(prov, it);
      case 'fav': return toast(toggleFav(it.path) ? 'Adicionado aos favoritos (aparece no Início).' : 'Removido dos favoritos.');
      case 'info': return showInfo(panel, it);
      case 'delete': return deleteUI(panel, [it]);
    }
  } catch (e) { fail('Não foi possível concluir', e); }
}
async function homeMenu() {
  const v = await menu('Alv Files', [
    { label: 'Idioma', value: 'lang', icon: ICON.text, hint: (LANGS.find(l => l[0] === LANG) || LANGS[0])[1] },
    { label: 'Tema', value: 'theme', icon: ICON.eye, hint: (THEMES.find(t => t[0] === getTheme()) || THEMES[0])[1] },
    { label: 'Apoiar no Patreon', value: 'support', icon: HEART },
    '-',
    opfsSupported() ? { label: 'Exportar backup do app (.zip)', value: 'backup', icon: ICON.shield, hint: 'Tudo o que está no armazenamento do app, num .zip' } : null,
    { label: 'Pedir armazenamento persistente', value: 'persist', icon: ICON.shield, hint: 'Reduz o risco de o Safari apagar seus arquivos' },
    { label: 'Página de diagnóstico', value: 'diag', icon: ICON.info },
    { label: 'Sobre o Alv Files', value: 'info', icon: ICON.info },
  ]);
  if (v === 'support') return supportCard(true);
  if (v === 'lang') { const l = await menu('Idioma', LANGS.map(([id, name]) => ({ label: name + (id === LANG ? '  ✓' : ''), value: id }))); if (l && l !== LANG) setLang(l); return; }
  if (v === 'theme') { const t = await menu('Tema', THEMES.map(([id, name]) => ({ label: name + (id === getTheme() ? '  ✓' : ''), value: id }))); if (t) setTheme(t); return; }
  if (v === 'backup') backupUI(); else if (v === 'persist') { await persistUI(); refreshHome(); } else if (v === 'diag') location.href = 'diag.html';
  else if (v === 'info') await sheet({ title: 'Alv Files', body: [el('dl', { class: 'props' }, (await home.info()).flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, fmtVal(v))])), el('p', { class: 'hint' }, 'Projeto desenvolvido por @alvesszfs · TikTok @alvesszfs · Discord @matthsz1')], actions: [{ label: 'Fechar', value: null, primary: true }] });
}
async function folderMenu(panel) {
  const prov = panel.prov, path = panel.cur.path;
  if (panel.atHome) return homeMenu();
  const arc = prov.kind === 'archive' ? prov : null;
  const v = await menu(path ? path.split('/').pop() : prov.label, [
    { label: 'Selecionar', value: 'select', icon: ICON.select },
    prov.writable ? { label: 'Nova pasta', value: 'mkdir', icon: ICON.folder } : null,
    prov.writable ? { label: 'Novo arquivo de texto', value: 'mktxt', icon: ICON.text } : null,
    prov.writable ? { label: 'Importar arquivos aqui', value: 'import', icon: ICON.download, hint: arc ? 'Entram no .tme como alteração pendente' : 'Copia do iPhone para o armazenamento do app' } : null,
    arc && arc.dirty ? { label: 'Salvar como novo .tme', value: 'save', icon: ICON.save } : null,
    arc && arc.dirty ? { label: 'Descartar alterações', value: 'discard', icon: ICON.undo, danger: true } : null,
    arc ? { label: 'Verificar todos os CRC-32', value: 'verify', icon: ICON.shield } : null,
    prov.kind !== 'session' ? { label: 'Exportar esta pasta como .zip', value: 'export', icon: ICON.share } : null,
    prov.kind === 'opfs' && path ? { label: isFav(path) ? 'Remover dos favoritos' : 'Adicionar aos favoritos', value: 'fav', icon: ICON.star } : null,
    { label: 'Atualizar', value: 'refresh', icon: ICON.refresh },
    { label: 'Propriedades', value: 'info', icon: ICON.info },
  ].filter(Boolean));
  try {
    switch (v) {
      case 'select': return panel.startSelect();
      case 'mkdir': return mkdirUI(panel);
      case 'mktxt': return mktxtUI(panel);
      case 'import': return importUI(panel);
      case 'save': return saveArchive(panel, arc);
      case 'discard': return discardArchive(panel, arc);
      case 'verify': return verifyArchiveUI(arc);
      case 'export': { const items = await prov.list(path); if (!items.length) return toast('Pasta vazia.'); return exportUI(prov, items, (path ? path.split('/').pop() : prov.kind === 'archive' ? prov.label.replace(/\.[^.]*$/, '') : 'hangar') + '.zip'); }
      case 'fav': return toast(toggleFav(path) ? 'Adicionado aos favoritos.' : 'Removido dos favoritos.');
      case 'refresh': return panel.refresh();
      case 'info': return showInfo(panel, null);
    }
  } catch (e) { fail('Não foi possível concluir', e); }
}
async function selectionAction(panel, action) {
  const items = panel.selected(), prov = panel.prov, o = other(panel);
  if (!items.length) return toast('Nada selecionado.');
  try {
    if (action === 'copy' || action === 'move') {
      if (action === 'move' && !prov.writable && !prov.closable) return toast('"' + prov.label + '" é só leitura: use Copiar.');
      if (o && o.prov.writable) return doTransfer(panel, items, prov, o.prov, o.cur.path, action === 'move', o);
      setClip({ src: prov, items, move: action === 'move' }); panel.endSelect(); return;
    }
    if (action === 'delete') { if (!prov.writable && !prov.closable) return toast('Este local é só leitura.'); return deleteUI(panel, items); }
    if (action === 'more') {
      const v = await menu(items.length + (items.length === 1 ? ' item' : ' itens'), [
        items.length === 1 && (prov.writable || prov.renamable) ? { label: 'Renomear', value: 'rename', icon: ICON.pencil } : null,
        prov.kind === 'opfs' ? { label: 'Compactar em .zip', value: 'zip', icon: ICON.zip } : null,
        { label: 'Exportar' + (items.length > 1 || items[0].isDir ? ' como .zip' : ''), value: 'export', icon: ICON.share },
        prov.kind === 'session' ? { label: 'Importar para o app', value: 'import', icon: ICON.download } : null,
        items.length === 1 ? { label: 'Propriedades', value: 'info', icon: ICON.info } : null,
      ].filter(Boolean));
      if (v === 'rename') return renameUI(panel, items[0]);
      if (v === 'zip') return compressUI(panel, items);
      if (v === 'export') return exportUI(prov, items);
      if (v === 'import') return doTransfer(panel, items, prov, opfs, '', false, null, 'Importado para o armazenamento do app.');
      if (v === 'info') return showInfo(panel, items[0]);
    }
  } catch (e) { fail('Não foi possível concluir', e); }
}

// ---------- área de transferência ----------
const app = {}; let clip = null;
function setClip(c) { clip = c; app.clip = c; for (const p of [A, B]) p.renderBars(); if (c) toast((c.move ? 'Pronto para mover ' : 'Copiado: ') + c.items.length + (c.items.length === 1 ? ' item' : ' itens') + '. Vá até a pasta de destino e toque em "' + (c.move ? 'Mover aqui' : 'Colar aqui') + '".', 5500); }
async function paste(panel) { if (!clip) return; const c = clip; const ok = await doTransfer(panel, c.items, c.src, panel.prov, panel.cur.path, c.move, panel); if (ok) setClip(null); }

// ---------- operações com progresso ----------
async function askConflict(names) {
  const list = names.length > 3 ? names.slice(0, 3).join(', ') + ' e mais ' + (names.length - 3) : names.join(', ');
  return choose('Já existe no destino', list + (names.length === 1 ? ' já existe' : ' já existem') + ' na pasta de destino.', [
    { label: 'Pular', value: 'skip' }, { label: 'Manter os dois', value: 'keep' }, { label: 'Substituir', value: 'replace', danger: true }]);
}
async function doTransfer(panel, items, src, dst, dstDir, move, dstPanel, doneMsg) {
  if (!dst.writable) { toast('O destino é só leitura.'); return false; }
  const ac = new AbortController(); let pr = null;
  const title = (move ? 'Movendo ' : 'Copiando ') + items.length + (items.length === 1 ? ' item' : ' itens');
  const showT = setTimeout(() => { if (!pr && !asking) pr = progress(title, { controller: ac }); }, 250); let asking = false;
  try {
    const r = await transfer({ items, src, dst, dstDir, move, signal: ac.signal,
      resolveConflict: async n => { asking = true; if (pr) { pr.close(); pr = null; } const v = await askConflict(n); asking = false; return v; },
      onProgress: (d, t, label) => { if (!pr && !asking) pr = progress(title, { controller: ac }); pr.update(d, t, label); } });
    clearTimeout(showT); if (pr) pr.close();
    invalidate(src, ''); invalidate(dst, '');
    panel.endSelect(true); await refreshAll();
    toast(doneMsg || ((move ? 'Movido' : 'Copiado') + ': ' + r.copied + (r.skipped ? ' · pulados: ' + r.skipped : '') + (dst.kind === 'archive' ? ' · pendente até salvar o .tme' : '')));
    if (dst.kind === 'opfs') requestPersist();
    return true;
  } catch (e) { clearTimeout(showT); if (pr) pr.close(); await refreshAll(); fail(move ? 'Não foi possível mover' : 'Não foi possível copiar', e); return false; }
}
async function deleteUI(panel, items) {
  const prov = panel.prov, close = !prov.writable && prov.closable;
  const names = items.length === 1 ? '"' + items[0].name + '"' : items.length + ' itens';
  const msg = close ? 'Tirar ' + names + ' da lista? O arquivo original no iPhone não é afetado.' : prov.kind === 'archive' ? 'Remover ' + names + ' do .tme? Fica pendente até você salvar; o .tme original não é alterado.' : 'Excluir ' + names + ' do armazenamento do app? Isso não pode ser desfeito.';
  if (!(await confirm({ title: close ? 'Fechar' : 'Excluir', message: msg, okLabel: close ? 'Fechar' : 'Excluir', danger: true }))) return;
  try { await busy('Excluindo…', () => removeAll(prov, items)); for (const it of items) invalidate(prov, it.path); panel.endSelect(true); await refreshAll(); toast(close ? 'Fechado.' : 'Excluído.'); }
  catch (e) { await refreshAll(); fail('Não foi possível excluir', e); }
}
async function renameUI(panel, it) {
  const prov = panel.prov;
  const name = await prompt({ title: 'Renomear', value: it.name, okLabel: 'Renomear', validate: validName });
  if (name == null || name === it.name) return;
  try { await busy('Renomeando…', () => renameItem(prov, it, name)); invalidate(prov, it.path); panel.endSelect(true); await refreshAll(); }
  catch (e) { fail('Não foi possível renomear', e); }
}
async function mkdirUI(panel) {
  // fora de um lugar gravável (Início, Abertos), a pasta é criada no armazenamento do app
  if (!panel.prov.writable) { if (!opfsSupported()) return toast('Indisponível neste navegador'); await panel.go([{ prov: home, path: '' }, { prov: opfs, path: '' }]); }
  const prov = panel.prov, dir = panel.cur.path;
  const def = await uniqueName(prov, dir, 'Nova pasta').catch(() => 'Nova pasta');
  const name = await prompt({ title: 'Nova pasta', value: def, okLabel: 'Criar', validate: validName });
  if (name == null) return;
  try {
    if (await prov.stat(join(dir, name))) return toast('Já existe "' + name + '" aqui.');
    await prov.mkdir(join(dir, name)); await refreshAll();
    const row = [...panel.list.querySelectorAll('.row')].find(x => { const it = panel.itemAt(x); return it && it.path === join(dir, name); });
    if (row) { row.scrollIntoView({ block: 'center' }); row.classList.add('flash'); setTimeout(() => row.classList.remove('flash'), 1600); }
    toast('Pasta criada: ' + name + (prov.kind === 'archive' ? ' · pendente até salvar o .tme' : ''));
  } catch (e) { fail('Não foi possível criar a pasta', e); }
}
async function mktxtUI(panel) {
  const prov = panel.prov, dir = panel.cur.path;
  const name = await prompt({ title: 'Novo arquivo de texto', value: 'novo.tmc', okLabel: 'Criar', validate: validName });
  if (name == null) return;
  try {
    if (await prov.stat(join(dir, name))) return toast('Já existe "' + name + '" aqui.');
    const blob = new Blob([/\.(tmc|tmd)$/i.test(name) ? '<[file][][]\n>\n' : ''], { type: 'text/plain' });
    await prov.writeFrom(join(dir, name), { blob, size: blob.size }); await refreshAll();
    await openEditor(app, prov, { name, path: join(dir, name), isDir: false, size: blob.size });
  } catch (e) { fail('Não foi possível criar o arquivo', e); }
}

// ---------- importar (do iPhone para o app ou para dentro do .tme) ----------
const importInput = el('input', { type: 'file', id: 'importPick', multiple: true, class: 'hidden-input' });
let importTarget = null;
function importUI(panel) { importTarget = panel; importInput.click(); }
importInput.addEventListener('change', async () => {
  const files = [...importInput.files]; importInput.value = ''; const panel = importTarget; importTarget = null;
  if (!files.length || !panel) return;
  const picked = { kind: 'picked', label: 'Arquivos escolhidos', writable: false,
    async list() { return files.map(f => ({ name: f.name, path: f.name, isDir: false, size: f.size })); },
    async source(p) { const f = files.find(x => x.name === p); return { size: f.size, mtime: new Date(f.lastModified || Date.now()), blob: f }; } };
  await doTransfer(panel, await picked.list(), picked, panel.prov, panel.cur.path, false, panel, files.length + (files.length === 1 ? ' arquivo importado.' : ' arquivos importados.') + (panel.prov.kind === 'archive' ? ' Pendente até salvar o .tme.' : ''));
});
async function requestPersist() { try { if (navigator.storage && navigator.storage.persist && !(await navigator.storage.persisted())) await navigator.storage.persist(); } catch (_) {} }
async function persistUI() {
  let r = null; try { r = navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : null; } catch (_) {}
  alertBox('Armazenamento persistente', r === null ? 'Este navegador não oferece essa opção.' : r ? 'Concedido: o Safari não deve apagar seus arquivos sozinho.' : 'O Safari negou por enquanto. Instalar o app na Tela de Início ajuda. De todo modo, exporte um backup de vez em quando.');
}

// ---------- exportar (Baixar / Compartilhar) ----------
function download(file, name) { const a = el('a', { href: URL.createObjectURL(file), download: name }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 60000); }
// Os botões ficam numa folha própria: o toque neles é um gesto novo, exigido pelo Safari para Compartilhar.
async function exportSheet(file, name) {
  const big = file.size > SHARE_LIMIT;
  const share = async () => {
    try {
      const f = new File([file], name, { type: 'application/octet-stream' });
      if (!navigator.share) throw new Error('Compartilhar não existe neste navegador. Use Baixar.');
      if (navigator.canShare && !navigator.canShare({ files: [f] })) throw new Error('O Safari recusou compartilhar este arquivo. Use Baixar.');
      await navigator.share({ files: [f], title: name });
    } catch (e) { if (!isAbort(e)) toast(errStr(e), 6000); }
    return false;
  };
  await sheet({ title: 'Pronto para exportar', body: [
    el('dl', { class: 'props' }, el('dt', {}, 'Arquivo'), el('dd', {}, name), el('dt', {}, 'Tamanho'), el('dd', {}, fmtB(file.size))),
    el('p', { class: 'hint' }, big ? 'Acima de ~800 MB a folha de Compartilhar do iPhone trava. Use Baixar: o arquivo vai para Arquivos › Downloads, e de lá você move para a pasta do Aerofly.'
      : 'Compartilhar → "Salvar em Arquivos" deixa você escolher a pasta (por exemplo, a do Aerofly). Baixar salva em Arquivos › Downloads.'),
  ], actions: [
    big ? null : { label: 'Compartilhar', run: share },
    { label: 'Baixar', primary: true, run: () => { download(file, name); toast('Download iniciado. Veja em Arquivos › Downloads.'); return false; } },
    { label: 'Fechar', value: null },
  ].filter(Boolean) });
}
async function exportUI(prov, items, zipName) {
  try {
    if (items.length === 1 && !items[0].isDir) { const f = await materialize(prov, items[0], 'Preparando ' + items[0].name + '…'); return exportSheet(f, items[0].name); }
    const name = zipName || (items.length === 1 ? items[0].name : 'hangar_' + new Date().toISOString().slice(0, 10)) + (zipName ? '' : '.zip');
    const p = tmpPath(name);
    await zipTo(prov, items, opfs, p, 'Compactando ' + name + '…');
    exportSheet(await opfs.getFile(p), name);
  } catch (e) { fail('Não foi possível exportar', e); }
}
// Compacta itens de um provedor num .zip/.tme gravado em fluxo no armazenamento do app.
async function zipTo(prov, items, dst, path, title) {
  const list = [];
  const add = async (it, rel) => {
    if (it.isDir) { list.push({ name: rel + '/', isDir: true, mtime: it.mtime || new Date() }); for (const c of await prov.list(it.path)) await add(c, rel + '/' + c.name); }
    else { const s = await prov.source(it.path); list.push({ name: rel, isDir: false, mtime: s.mtime || new Date(), ntfs: { m: s.mtime || new Date(), a: s.mtime || new Date(), c: s.mtime || new Date() }, src: s.entry ? { kind: 'raw', file: s.file, entry: s.entry } : s.blob ? { kind: 'blob', blob: s.blob } : { kind: 'stream', size: s.size, stream: s.stream } }); }
  };
  await busy('Preparando a lista de arquivos…', async () => { for (const it of items) await add(it, it.name); });
  const pr = progress(title); const sink = await opfsSink(path);
  try { await writeZip(sink, list, { signal: pr.signal, onProgress: (d, t) => pr.update(d, t) }); await sink.close(); }
  catch (e) { await sink.abort().catch(() => {}); throw e; }
  finally { pr.close(); }
}
async function compressUI(panel, items) {
  const prov = panel.prov, dir = panel.cur.path;
  const def = (items.length === 1 ? items[0].name.replace(/\.[^.]*$/, '') || items[0].name : (dir ? dir.split('/').pop() : 'pacote')) + '.zip';
  const name = await prompt({ title: 'Compactar ' + items.length + (items.length === 1 ? ' item' : ' itens'), value: def, okLabel: 'Compactar', validate: n => validName(n) || (!/\.(zip|tme)$/i.test(n.trim()) ? 'Use a extensão .zip ou .tme.' : null) });
  if (name == null) return;
  try { const n = await uniqueName(prov, dir, name); await zipTo(prov, items, opfs, join(dir, n), 'Compactando ' + n + '…'); panel.endSelect(true); await refreshAll(); toast('Criado: ' + n); }
  catch (e) { await refreshAll(); fail('Não foi possível compactar', e); }
}
async function extractUI(panel, it) {
  const o = other(panel), toOther = o && o.prov.writable;
  const dst = toOther ? o.prov : panel.prov.kind === 'opfs' ? opfs : opfs;
  const baseDir = toOther ? o.cur.path : panel.prov.kind === 'opfs' ? panel.cur.path : '';
  try {
    const arc = await getArchive(panel.prov, it);
    const folder = await uniqueName(dst, baseDir, it.name.replace(/\.[^.]*$/, '') || 'extraido');
    await dst.mkdir(join(baseDir, folder));
    const ok = await doTransfer(panel, await arc.list(''), arc, dst, join(baseDir, folder), false, toOther ? o : panel, 'Extraído em ' + folder + '.');
    if (ok && !toOther && panel.prov !== opfs) toast('Extraído no armazenamento do app, na pasta ' + folder + '.');
  } catch (e) { fail('Não foi possível extrair', e); }
}
async function backupUI() {
  try {
    const items = await opfs.list(''); if (!items.length) return toast('O armazenamento do app está vazio.');
    const name = 'hangar-backup-' + new Date().toISOString().slice(0, 10) + '.zip', p = tmpPath(name);
    await zipTo(opfs, items, opfs, p, 'Gerando backup…');
    exportSheet(await opfs.getFile(p), name);
  } catch (e) { fail('Não foi possível gerar o backup', e); }
}

// ---------- .tme: salvar, descartar, verificar ----------
async function saveArchive(panel, arc) {
  const o = arc.origin && arc.origin.prov === opfs ? arc.origin : null;
  const dir = o ? dirName(o.path) : '';
  const base = arc.label.replace(/\.[^.]*$/, ''), ex = (arc.label.match(/\.[^.]*$/) || ['.tme'])[0];
  const def = await uniqueName(opfs, dir, base.replace(/_editado( \(\d+\))?$/, '') + '_editado' + ex);
  const name = await prompt({ title: 'Salvar como novo ' + ex, value: def, okLabel: 'Salvar', validate: n => validName(n) || (o && join(dir, n.trim()) === o.path ? 'Esse é o arquivo original. Escolha outro nome: o original nunca é sobrescrito.' : null) });
  if (name == null) return;
  const path = join(dir, name);
  if (await opfs.stat(path) && !(await confirm({ title: 'Substituir?', message: '"' + name + '" já existe no armazenamento do app. Substituir?', okLabel: 'Substituir', danger: true }))) return;
  const pr = progress('Gravando ' + name + '…');
  let sink = null;
  try {
    sink = await opfsSink(path);
    await writeZip(sink, arc.saveItems(), { signal: pr.signal, onProgress: (d, t) => pr.update(d, t, 'Gravando no armazenamento do app') });
    await sink.close(); sink = null;
    // conferência: reabre o arquivo gravado e confere o CRC-32 de todas as entradas
    const file = await opfs.getFile(path), check = await openArchive(file, name), total = check.totalRaw(); let d = 0;
    const r = await check.verifyAll(n => { d += n; pr.update(d, total, 'Conferindo o CRC-32 de cada arquivo'); }, pr.signal);
    pr.close();
    if (r.bad.length) return alertBox('Atenção: conferência falhou', r.bad.length + ' arquivo(s) não conferem no .tme gravado: ' + r.bad.slice(0, 5).join(', ') + '. Não use este arquivo. O original está intacto.');
    arc.discard();
    for (const k of [...archives.keys()]) if (archives.get(k) === arc) archives.delete(k);
    invalidate(opfs, path);
    // os painéis que estavam dentro do .tme antigo passam a mostrar o novo
    const nu = await getArchive(opfs, { name, path });
    for (const p of [A, B]) { const i = p.trail.findIndex(f => f.prov === arc); if (i >= 0) { const parts = [{ prov: home, path: '' }, { prov: opfs, path: dir }, { prov: nu, path: '' }]; await p.go(parts); } }
    await refreshAll(); requestPersist();
    const v = await sheet({ title: 'Salvo ✓', body: [el('p', { class: 'msg' }, name + ' foi gravado no armazenamento do app' + (dir ? ' (/' + dir + ')' : '') + ' com ' + fmtB(file.size) + '. Os ' + r.n + ' arquivos conferem (CRC-32). O original não foi alterado.')],
      actions: [{ label: 'OK', value: null }, { label: 'Exportar', value: 'export', primary: true }] });
    if (v === 'export') exportSheet(file, name);
  } catch (e) { pr.close(); if (sink) await sink.abort().catch(() => {}); await refreshAll(); fail('Não foi possível salvar', e); }
}
async function discardArchive(panel, arc) {
  if (!(await confirm({ title: 'Descartar alterações?', message: 'As ' + arc.changeCount + ' alterações pendentes em ' + arc.label + ' serão perdidas.', okLabel: 'Descartar', danger: true }))) return;
  arc.discard(); await refreshAll();
}
async function verifyArchiveUI(arc) {
  const pr = progress('Conferindo ' + arc.label + '…'), total = arc.totalRaw(); let d = 0;
  try { const t0 = performance.now(); const r = await arc.verifyAll(n => { d += n; pr.update(d, total, 'Conferindo o CRC-32'); }, pr.signal); pr.close();
    alertBox(r.bad.length ? '✗ Problemas encontrados' : '✓ Tudo confere', r.bad.length ? r.bad.length + ' arquivo(s) com CRC divergente: ' + r.bad.slice(0, 8).join(', ') : r.n + ' arquivos (' + fmtB(total) + ') conferidos em ' + ((performance.now() - t0) / 1000).toFixed(1).replace('.', ',') + ' s.'); }
  catch (e) { pr.close(); fail('Conferência interrompida', e); }
}
async function validateUI(prov, it) {
  const b = await blobOf(prov, it, 16 * MB); if (!b) return toast('Arquivo grande demais.');
  const v = validateTmc(decodeText(new Uint8Array(await b.arrayBuffer())).text);
  const msg = v.ok ? '✓ Estrutura válida: ' + v.tags + ' blocos, profundidade máxima ' + v.maxDepth + ', ' + v.lines + ' linhas.' : '✗ ' + v.errors.length + ' problema(s):\n' + v.errors.slice(0, 10).map(e => 'Linha ' + e.line + ', col ' + e.col + ': ' + e.msg).join('\n');
  const r = await sheet({ title: it.name, body: [el('pre', { class: 'detail ' + (v.ok ? 'good' : 'bad') }, msg)], actions: [{ label: 'Abrir no editor', value: 'edit' }, { label: 'OK', value: null, primary: true }] });
  if (r === 'edit') openEditor(app, prov, it);
}

// ---------- painéis e layout ----------
Object.assign(app, { home, toast, busy, blobOf, saveCopyToApp, openItem, showInfo, itemMenu, folderMenu, selectionAction, paste, setClip, saveArchive, discardArchive, refreshAll, clip: null,
  openArchive: openArchiveIn, activate(p) { if (active === p) return; active = p; paintActive(); }, saveState });
const A = new Panel(app, 'a'), B = new Panel(app, 'b');
let active = A, layout = LS.get('hangar.layout', 'single');
// divisória arrastável entre os painéis
const divider = el('div', { class: 'divider', role: 'separator', tabindex: '0', 'aria-label': 'Arraste para mudar o tamanho dos painéis (duplo toque: metade)' }, el('span', { class: 'grip' }));
const panes = el('div', { class: 'panes' }, A.root, divider, B.root);
let splitDir = LS.get('hangar.split.dir', null) || (innerWidth > innerHeight ? 'row' : 'col');   // row = lado a lado, col = em cima e embaixo
let splitRatio = LS.get('hangar.split.ratio', 0.5);
function applySplit() {
  const dual = layout === 'dual', r = Math.min(0.8, Math.max(0.2, splitRatio));
  divider.hidden = !dual; dirBtn.hidden = !dual; panes.classList.toggle('split-row', dual && splitDir === 'row'); panes.classList.toggle('split-col', dual && splitDir === 'col');
  divider.setAttribute('aria-orientation', splitDir === 'row' ? 'vertical' : 'horizontal');
  divider.setAttribute('aria-valuenow', Math.round(r * 100));
  if (!dual) { panes.style.gridTemplateColumns = panes.style.gridTemplateRows = ''; return; }
  const t = Math.round(r * 1000) + 'fr 14px ' + Math.round((1 - r) * 1000) + 'fr';  // soma dos fr ≥ 1 para ocupar todo o espaço
  if (splitDir === 'row') { panes.style.gridTemplateColumns = t; panes.style.gridTemplateRows = '1fr'; }
  else { panes.style.gridTemplateRows = t; panes.style.gridTemplateColumns = '1fr'; }
  dirBtn.hidden = !dual;
  dirBtn.innerHTML = (splitDir === 'row' ? ICON.stack : ICON.dual) + '<span>' + (splitDir === 'row' ? 'Empilhar' : 'Lado a lado') + '</span>';
  dirBtn.title = splitDir === 'row' ? 'Dividir em cima e embaixo' : 'Dividir lado a lado';
}
const dirBtn = el('button', { class: 'tbtn', type: 'button', onclick: () => { splitDir = splitDir === 'row' ? 'col' : 'row'; LS.set('hangar.split.dir', splitDir); applySplit(); } });
{
  let drag = null;
  divider.addEventListener('pointerdown', e => { e.preventDefault(); divider.setPointerCapture(e.pointerId); drag = panes.getBoundingClientRect(); divider.classList.add('drag'); });
  divider.addEventListener('pointermove', e => {
    if (!drag) return;
    splitRatio = splitDir === 'row' ? (e.clientX - drag.left) / drag.width : (e.clientY - drag.top) / drag.height;
    splitRatio = Math.min(0.8, Math.max(0.2, splitRatio)); applySplit();
  });
  const end = () => { if (!drag) return; drag = null; divider.classList.remove('drag'); LS.set('hangar.split.ratio', splitRatio); };
  divider.addEventListener('pointerup', end); divider.addEventListener('pointercancel', end);
  divider.addEventListener('dblclick', () => { splitRatio = 0.5; LS.set('hangar.split.ratio', 0.5); applySplit(); });
  let lastTap = 0; divider.addEventListener('pointerup', () => { const n = Date.now(); if (n - lastTap < 320) { splitRatio = 0.5; LS.set('hangar.split.ratio', 0.5); applySplit(); } lastTap = n; });
  divider.addEventListener('keydown', e => {
    const k = e.key, step = 0.05;
    if (['ArrowLeft', 'ArrowUp'].includes(k)) splitRatio -= step; else if (['ArrowRight', 'ArrowDown'].includes(k)) splitRatio += step; else return;
    e.preventDefault(); splitRatio = Math.min(0.8, Math.max(0.2, splitRatio)); LS.set('hangar.split.ratio', splitRatio); applySplit();
  });
}
const layoutBtn = el('button', { class: 'tbtn', type: 'button', onclick: () => { setLayout(layout === 'dual' ? 'single' : 'dual'); showView('files'); } });
function setLayout(l) {
  layout = l; LS.set('hangar.layout', l); panes.classList.toggle('dual', l === 'dual'); B.root.hidden = l !== 'dual';
  if (l !== 'dual') active = A;
  layoutBtn.innerHTML = (l === 'dual' ? ICON.single : ICON.dual) + '<span>' + (l === 'dual' ? 'Um painel' : 'Dois painéis') + '</span>';
  layoutBtn.setAttribute('aria-label', l === 'dual' ? 'Um painel' : 'Dois painéis'); layoutBtn.title = l === 'dual' ? 'Um painel' : 'Dois painéis';
  layoutBtn.setAttribute('aria-pressed', l === 'dual');
  paintActive(); applySplit();
}
function paintActive() { for (const p of [A, B]) { const on = p === active; p.root.classList.toggle('active', on && layout === 'dual'); p.tag.textContent = layout === 'dual' ? (on ? 'ATIVO · origem' : 'destino') : ''; } }
async function refreshAll() {
  await updateUsage();
  for (const p of [A, B]) {
    try { await p.refresh(); }
    catch (_) { // a pasta sumiu (apagada/renomeada): sobe até um lugar que exista
      let t = p.trail.slice();
      while (t.length > 1) {
        const c = t[t.length - 1];
        t = c.path ? [...t.slice(0, -1), { prov: c.prov, path: dirName(c.path) }] : t.slice(0, -1);
        const n = t[t.length - 1]; try { await n.prov.list(n.path); break; } catch (_) {}
      }
      await p.go(t);
    }
  }
  refreshHome();
}
function saveState() {
  const s = {}; for (const p of [A, B]) { const t = p.trail; if (t.length === 2 && t[1].prov === opfs) s[p.id] = { opfs: t[1].path }; else if (t.length === 2 && t[1].prov === sessionProvider) s[p.id] = { session: true }; }
  LS.set('hangar.state', s);
}

// ---------- abrir .tme (por referência, sem copiar) ----------
const input = el('input', { type: 'file', id: 'pick', multiple: true, class: 'hidden-input' });
input.addEventListener('change', async () => {
  const list = [...input.files]; input.value = ''; if (!list.length) return;
  showView('files');
  const target = active, names = list.map(f => addSessionFile(f));
  const firstArc = list.findIndex(f => isArchiveName(f.name));
  if (firstArc >= 0) { await target.go([{ prov: home, path: '' }, { prov: sessionProvider, path: '' }]); await openArchiveIn(target, sessionProvider, { name: names[firstArc], path: names[firstArc], isDir: false }); if (list.length > 1) toast((list.length - 1) + ' outro(s) arquivo(s) em "Abertos nesta sessão".'); }
  else { await target.go([{ prov: home, path: '' }, { prov: sessionProvider, path: '' }]); toast('Nenhum .tme/.zip na seleção. Os arquivos estão em "Abertos nesta sessão".'); }
});
onSessionChange(() => { for (const p of [A, B]) if (p.atHome || p.prov === sessionProvider) p.refresh().catch(() => {}); refreshHome(); });

// ---------- busca ----------
const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
async function search(term) {
  const t = norm(term), out = [];
  for (const f of await sessionProvider.list('')) if (norm(f.name).includes(t)) out.push({ kind: 'session', name: f.name, path: f.path, isDir: false, sub: 'Aberto nesta sessão · ' + fmtB(f.size) });
  if (opfsSupported()) {
    let seen = 0;
    const walk = async path => {
      for (const it of await opfs.list(path)) {
        if (++seen > 5000 || out.length >= 40) return;
        if (norm(it.name).includes(t)) out.push({ kind: 'opfs', name: it.name, path: it.path, isDir: it.isDir, sub: '/' + it.path + (it.isDir ? '' : ' · ' + fmtB(it.size)) });
        if (it.isDir) await walk(it.path);
      }
    };
    try { await walk(''); } catch (_) {}
  }
  return out.slice(0, 40);
}
async function openResult(r) {
  showView('files');
  const p = active;
  if (r.kind === 'session') { await p.go([{ prov: home, path: '' }, { prov: sessionProvider, path: '' }]); return openArchiveIn(p, sessionProvider, { name: r.name, path: r.path, isDir: false }); }
  const dir = r.isDir ? r.path : dirName(r.path);
  if (await p.go([{ prov: home, path: '' }, { prov: opfs, path: dir }]) && !r.isDir) {
    const row = [...p.list.querySelectorAll('.row')].find(x => { const it = p.itemAt(x); return it && it.path === r.path; });
    if (row) { row.scrollIntoView({ block: 'center' }); row.classList.add('flash'); setTimeout(() => row.classList.remove('flash'), 1600); }
  }
}

// ---------- tela inicial ----------
const homeView = createHome({
  async stats() {
    let quota = 0, persisted = false; try { const e = await navigator.storage.estimate(); quota = e.quota || 0; usage = e.usage || 0; } catch (_) {}
    try { persisted = await navigator.storage.persisted(); } catch (_) {}
    const session = await sessionProvider.list('');
    return { supported: opfsSupported(), usage, quota, persisted, session, favs: favs(), pending: [...archives.values()].reduce((s, a) => s + a.changeCount, 0) };
  },
  search, openResult, homeMenu,
  async goOpfs(path) { showView('files'); await active.go([{ prov: home, path: '' }, { prov: opfs, path: path || '' }]); },
  async goSession() { showView('files'); await active.go([{ prov: home, path: '' }, { prov: sessionProvider, path: '' }]); },
  async openSession(name) { showView('files'); await active.go([{ prov: home, path: '' }, { prov: sessionProvider, path: '' }]); await openArchiveIn(active, sessionProvider, { name, path: name, isDir: false }); },
});
let homeT = null;
function refreshHome() { clearTimeout(homeT); homeT = setTimeout(() => { homeView.refresh().catch(() => {}); updateDock(); }, 60); }

async function updateDock() {}

// ---------- navegação (abas) ----------
const TABS = [['home', 'Início'], ['files', 'Arquivos'], ['session', 'Abertos']];
const tabBtns = TABS.map(([id, label]) => el('button', { class: 'tab', type: 'button', 'data-tab': id, onclick: () => onTab(id) }, label));
let view = 'home';
async function onTab(id) {
  if (id === 'session') { showView('files', 'session'); await active.go([{ prov: home, path: '' }, { prov: sessionProvider, path: '' }]); return; }
  showView(id);
}
function showView(v, tab) {
  view = v; homeView.el.hidden = v !== 'home'; filesView.hidden = v !== 'files'; frame.classList.toggle('is-files', v === 'files');
  const t = tab || v; for (const b of tabBtns) { const on = b.dataset.tab === t; b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'page' : 'false'); }
  if (v === 'home') refreshHome();
  LS.set('hangar.view', v);
}
const filesView = el('section', { class: 'view files', hidden: true },
  el('div', { class: 'ftoolbar' }, el('label', { class: 'tbtn primary', for: 'pick', html: ICON.open + '<span>Abrir .tme</span>' }),
    el('button', { class: 'tbtn', type: 'button', title: 'Nova pasta', 'aria-label': 'Nova pasta', html: ICON.folderPlus + '<span>Nova pasta</span>', onclick: () => mkdirUI(active) }), layoutBtn, dirBtn), panes);
const frame = el('main', { class: 'frame' }, homeView.el, filesView);
const nav = el('nav', { class: 'nav glass', 'aria-label': 'Principal' },
  el('button', { class: 'brand', type: 'button', onclick: () => onTab('home'), 'aria-label': 'Alv Files, início' }, el('img', { class: 'brand-logo', src: 'logo.png', alt: 'Alv' }), el('span', { class: 'brand-name' }, 'Files')),
  el('div', { class: 'tabs' }, tabBtns));

// ---------- créditos (só texto, como no WQ Files) ----------
const PATREON = 'https://www.patreon.com/Alvessz?utm_campaign=creatorshare_creator';
const HEART = '<svg viewBox="0 0 24 24"><path d="M12 20.5s-7.5-4.6-9.3-9.4C1.6 8 3.5 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.5 0 5.4 3.5 4.3 6.6-1.8 4.8-9.3 9.4-9.3 9.4z" fill="currentColor"/></svg>';
async function supportCard(fromMenu) {
  let close;
  const p = sheet({ title: '', actions: [], dismiss: null, body: [el('div', { class: 'support' },
    el('div', { class: 'support-ico', html: HEART }),
    el('h2', {}, 'Gostou do Alv Files?'),
    el('p', {}, 'O app é gratuito e feito com carinho. Se ele te ajudou, considere apoiar no Patreon para eu continuar melhorando.'),
    el('a', { class: 'btn primary', href: PATREON, target: '_blank', rel: 'noopener', onclick: () => { LS.set('hangar.support', 'supported'); setTimeout(() => close && close(), 300); }, html: HEART + '<span>Apoiar no Patreon</span>' }),
    el('button', { class: 'later', type: 'button', onclick: () => close() }, 'Agora não'),
    fromMenu ? null : el('button', { class: 'never', type: 'button', onclick: () => { LS.set('hangar.support', 'never'); close(); } }, 'Não mostrar mais'))] });
  close = () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  return p;
}
const copyDiscord = async e => { e.preventDefault(); try { await navigator.clipboard.writeText('matthsz1'); toast('Usuário do Discord @matthsz1 copiado. Cole na busca de amigos do Discord.'); } catch (_) { toast('Discord: @matthsz1'); } };
const TT = '<svg viewBox="0 0 24 24"><path d="M14 3c.4 2.3 1.9 3.9 4.5 4.1v3a7.5 7.5 0 0 1-4.4-1.4v6.1a5.6 5.6 0 1 1-5.6-5.6c.3 0 .6 0 .9.1v3.1a2.6 2.6 0 1 0 1.7 2.4V3z" fill="currentColor"/></svg>';
const DC = '<svg viewBox="0 0 24 24"><path d="M19.3 5.3A16 16 0 0 0 15.4 4l-.5 1a14.6 14.6 0 0 0-5.8 0L8.6 4a16 16 0 0 0-3.9 1.3C2.2 9 1.6 12.6 1.9 16.2a16 16 0 0 0 4.8 2.4l1-1.6c-.6-.2-1.1-.5-1.6-.8l.4-.3a11.4 11.4 0 0 0 11 0l.4.3c-.5.3-1 .6-1.6.8l1 1.6a16 16 0 0 0 4.8-2.4c.4-4.2-.7-7.8-2.8-10.9zM8.7 14c-.9 0-1.7-.9-1.7-2s.7-2 1.7-2 1.7.9 1.7 2-.8 2-1.7 2zm6.6 0c-.9 0-1.7-.9-1.7-2s.7-2 1.7-2 1.7.9 1.7 2-.8 2-1.7 2z" fill="currentColor"/></svg>';
const credits = el('footer', { class: 'credits' },
  el('p', { class: 'ver' }, 'Alv Files ' + BUILD),
  el('div', { class: 'clinks' },
    el('a', { class: 'clink', href: 'https://www.tiktok.com/@alvesszfs', target: '_blank', rel: 'noopener', html: TT + '<span>@alvesszfs</span>' }),
    el('a', { class: 'clink', href: 'discord://', onclick: copyDiscord, html: DC + '<span>@matthsz1</span>' })),
  el('p', { class: 'made' }, 'Projeto desenvolvido por @alvesszfs'),
  el('a', { class: 'clink', href: PATREON, target: '_blank', rel: 'noopener', html: HEART + '<span>Apoiar no Patreon</span>' }));

// ---------- montagem ----------
applyTheme(); startI18n();
document.body.append(el('div', { class: 'bgfx', 'aria-hidden': 'true' }), el('div', { class: 'shell' }, nav, frame, credits), input, importInput, busyBox, toastBox);
setLayout(layout);
showView(LS.get('hangar.view', 'home') === 'files' ? 'files' : 'home');

(async () => { try {
  if (opfsSupported()) await cleanTmp();
  await updateUsage();
  const st = LS.get('hangar.state', {});
  for (const p of [A, B]) {
    const s = st[p.id];
    if (s && s.opfs != null && opfsSupported()) { if (await p.go([{ prov: home, path: '' }, { prov: opfs, path: '' }])) if (s.opfs) await p.enterDir(s.opfs); }
    else if (s && s.session) await p.go([{ prov: home, path: '' }, { prov: sessionProvider, path: '' }]);
    else await p.refresh();
  }
  refreshHome();
  } catch (e) { console.error(e); }
  // tela de abertura: no mínimo ~1,2 s para a logo aparecer e no máximo 2 s (o index.html garante o limite)
  const sp = document.getElementById('splash');
  if (sp && !sp.classList.contains('out')) {
    await new Promise(r => setTimeout(r, Math.max(0, 1200 - performance.now())));
    sp.classList.add('out'); setTimeout(() => sp.remove(), 700);
  }
  await new Promise(r => setTimeout(r, 650));
  if (!LS.get('hangar.support', null)) supportCard(false);   // some depois de "Não mostrar mais" ou de tocar em Apoiar
})();
window.addEventListener('beforeunload', e => { if ([...archives.values()].some(a => a.dirty)) { e.preventDefault(); e.returnValue = ''; } });
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('./sw.js').catch(() => {});
