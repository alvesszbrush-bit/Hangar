// Tela inicial do Alv Files: destaque, busca, cartões (armazenamento, abertos, favoritos).
import { el, fmtB, ICON } from './util.js';

const RING_R = 54, RING_C = 2 * Math.PI * RING_R;

export function createHome(ctx) {
  // ---------- busca ----------
  const q = el('input', { class: 'search-in', type: 'search', placeholder: 'Buscar arquivos e pastas…', enterkeyhint: 'search', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', 'aria-label': 'Buscar arquivos e pastas' });
  const results = el('div', { class: 'search-res glass', hidden: true, role: 'listbox' });
  let st = null, seq = 0;
  const runSearch = async () => {
    const term = q.value.trim(), my = ++seq;
    if (term.length < 2) { results.hidden = true; return; }
    results.hidden = false; results.replaceChildren(el('div', { class: 'sr-empty' }, 'Buscando…'));
    const found = await ctx.search(term);
    if (my !== seq) return;
    results.replaceChildren(...(found.length ? found.map(r => el('button', { class: 'sr-item', type: 'button', role: 'option', onclick: () => { results.hidden = true; q.blur(); ctx.openResult(r); } },
      el('span', { class: 'sr-ico', html: r.isDir ? ICON.folder : ICON.file }), el('span', { class: 'sr-txt' }, el('b', {}, r.name), el('small', {}, r.sub))))
      : [el('div', { class: 'sr-empty' }, 'Nada encontrado para "' + term + '".')]));
  };
  q.addEventListener('input', () => { clearTimeout(st); st = setTimeout(runSearch, 280); });
  q.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(st); runSearch(); } if (e.key === 'Escape') { q.value = ''; results.hidden = true; } });
  document.addEventListener('pointerdown', e => { if (!results.hidden && !e.target.closest('.search')) results.hidden = true; });

  const badge = el('span', { class: 'badge-dot', hidden: true });
  const gear = el('button', { class: 'round-btn', type: 'button', 'aria-label': 'Ajustes e ferramentas', onclick: () => ctx.homeMenu() }, el('span', { html: ICON.more }), badge);

  // ---------- destaque ----------
  const hero = el('section', { class: 'hero' },
    el('div', { class: 'hero-top' }, el('div', { class: 'search' }, el('span', { class: 'search-ico', html: ICON.search }), q, results), gear),
    el('div', { class: 'hero-art', 'aria-hidden': 'true', html:
      '<svg viewBox="0 0 400 300"><defs><linearGradient id="hg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff5146"/><stop offset="1" stop-color="#b30400"/></linearGradient></defs>' +
      '<text x="200" y="210" text-anchor="middle" font-size="170" font-weight="900" font-style="italic" font-family="-apple-system,BlinkMacSystemFont,Arial Black,sans-serif" fill="none" stroke="url(#hg)" stroke-width="3" letter-spacing="-6">.tme</text></svg>' }),
    el('p', { class: 'kicker' }, 'Gerenciador de arquivos · Aerofly FS'),
    el('h1', { class: 'hero-title' }, el('span', {}, 'ALV'), el('span', {}, 'FILES')),
    el('p', { class: 'hero-sub' }, 'Arquivos .tme no iPhone e no iPad'),
    el('p', { class: 'hero-desc' }, 'Abra, edite e salve seus mods sem tocar no original. Rápido, offline e direto do Safari.'),
    el('label', { class: 'cta', for: 'pick' }, 'Abrir .tme', el('span', { html: '<svg viewBox="0 0 24 24"><path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>' })));

  // ---------- cartões ----------
  const ring = el('div', { class: 'ring' });
  const stoBig = el('div', { class: 'big' }), stoSub = el('div', { class: 'red' }), stoMeta = el('div', { class: 'meta' });
  const cardSto = el('article', { class: 'card glass tap', tabindex: '0', role: 'button', 'aria-label': 'Abrir o armazenamento do app', onclick: () => ctx.goOpfs('') },
    el('h3', {}, 'Armazenamento'), el('div', { class: 'cline' }, el('span', { class: 'chip-ico', html: ICON.drive }), el('span', {}, 'Armazenamento do app')), stoMeta, ring, el('div', { class: 'cfoot' }, stoBig, stoSub));
  const openList = el('div', { class: 'rank' });
  const cardOpen = el('article', { class: 'card glass' }, el('h3', {}, 'Abertos nesta sessão'), openList,
    el('button', { class: 'link', type: 'button', onclick: () => ctx.goSession() }, 'Ver todos os abertos'));
  const favList = el('div', { class: 'tiles' });
  const cardFav = el('article', { class: 'card glass' }, el('h3', {}, 'Favoritos'), favList,
    el('button', { class: 'link', type: 'button', onclick: () => ctx.goOpfs('') }, 'Ver armazenamento'));
  cardSto.addEventListener('keydown', e => { if (e.key === 'Enter') ctx.goOpfs(''); });
  const cards = el('section', { class: 'cards' }, cardSto, cardOpen, cardFav);

  const root = el('section', { class: 'view home' }, hero, cards);

  async function refresh() {
    const s = await ctx.stats();
    // armazenamento
    const pct = s.quota ? Math.min(1, s.usage / s.quota) : 0, shown = s.usage ? Math.max(pct, 0.02) : 0;
    ring.innerHTML = '<svg viewBox="0 0 140 140" aria-hidden="true"><circle cx="70" cy="70" r="' + RING_R + '" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="10"/>' +
      '<circle cx="70" cy="70" r="' + RING_R + '" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-dasharray="' + (shown * RING_C).toFixed(1) + ' ' + RING_C.toFixed(1) + '" transform="rotate(-90 70 70)"/>' +
      '<text x="70" y="78" text-anchor="middle" fill="#fff" font-size="22" font-weight="800" font-family="-apple-system,sans-serif">' + (pct * 100 < 1 && s.usage ? '<1' : Math.round(pct * 100)) + '%</text></svg>';
    stoBig.textContent = fmtB(s.usage || 0);
    stoSub.textContent = s.quota ? 'em uso de ' + fmtB(s.quota) : 'em uso';
    stoMeta.textContent = s.supported ? (s.persisted ? 'Persistente · o Safari não apaga sozinho' : 'Toque em ⋯ para pedir armazenamento persistente') : 'Indisponível neste navegador';
    // abertos
    if (s.session.length) openList.replaceChildren(...s.session.slice(0, 4).map((f, i) => el('button', { class: 'rank-row' + (i === 0 ? ' first' : ''), type: 'button', onclick: () => ctx.openSession(f.name) },
      el('span', { class: 'pos' }, String(i + 1)), el('span', { class: 'chip-ico small', html: ICON.archive }), el('span', { class: 'rname' }, f.name), el('span', { class: 'rval' }, fmtB(f.size)))));
    else openList.replaceChildren(el('p', { class: 'cempty' }, 'Nenhum arquivo aberto ainda. Toque em "Abrir .tme" para começar.'));
    // favoritos
    if (s.favs.length) favList.replaceChildren(...s.favs.slice(0, 3).map(p => el('button', { class: 'tile', type: 'button', onclick: () => ctx.goOpfs(p) },
      el('span', { class: 'thumb', html: ICON.folder }), el('span', { class: 'ttxt' }, el('b', {}, p.split('/').pop()), el('small', {}, '/' + p)))));
    else favList.replaceChildren(el('p', { class: 'cempty' }, 'Pressione e segure uma pasta do armazenamento e escolha "Adicionar aos favoritos".'));
    badge.hidden = !s.pending; badge.textContent = s.pending ? String(s.pending) : '';
  }
  return { el: root, refresh };
}
