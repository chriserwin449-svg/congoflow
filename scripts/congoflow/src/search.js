// CongoFlow — Explorer (V1.3) : recherche intelligente façon YouTube/TikTok.
// Comprend des phrases (« événements gratuits autour de moi ») grâce au moteur
// search-config.js ; 5 grandes cellules colorées ; suggestions en carrousels ;
// pastilles des filtres détectés, supprimables ; tri pertinence/hype/date/distance.
import { t, tx, state, save, ev, hypeScore, feedOrder, fmtDate, fmtTime, fmtPrice, trendingHashtags, plural, IMG, icon, CITIES, userById, avatarHTML } from './core.js';
import { openDetail } from './feed.js';
import { ILLU } from './feed.js';
import { parseQuery, applyFilters, rankEvents } from './search-config.js';


// ————— 5 cellules colorées de l'écran d'arrivée Événements —————
const CELLS = [
  { id: 'friends', color: '#F0A12B', text: 'ink', draw: 'glasses' },
  { id: 'family',  color: '#1F7A52', text: 'cream', draw: 'hands' },
  { id: 'couple',  color: '#C2255C', text: 'cream', draw: 'heart' },
  { id: 'free',    color: '#167C7C', text: 'cream', draw: 'ticket' },
  { id: 'solo',    color: '#4B3AA8', text: 'cream', draw: 'wave' },
];
// dessins SVG en traits épais arrondis
function cellDraw(kind, col2) {
  const st = 'stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" fill="none"';
  const d = {
    glasses: `<path d="M10 18 h8 l1.5 7 h-11 z" ${st} stroke="COL2"/><path d="M26 18 h8 l1.5 7 h-11 z" ${st} stroke="COL2"/><path d="M19.5 20 c2 2 4 2 6 0" ${st} stroke="COL2"/><path d="M14 13 c1.5-4 4-6 6-6" ${st} stroke="COL2"/>`,
    hands: `<circle cx="14" cy="12" r="3.6" ${st} stroke="COL2"/><circle cx="27" cy="16" r="2.8" ${st} stroke="COL2"/><path d="M14 17v7 M27 20v5 M14 24 c2 3 5 4 8 4 M14 20 c2 2 4 3 6 3" ${st} stroke="COL2"/>`,
    heart: `<path d="M22 15 c-3-5-9-4-9 1 0 5 6 8 9 10 3-2 9-5 9-10 0-5-6-6-9-1z" ${st} stroke="COL2"/>`,
    ticket: `<path d="M8 16 c3 2 3 5 0 7 h24 c-3-2-3-5 0-7 z" ${st} stroke="COL2"/><text x="20" y="24" font-size="10" font-weight="800" fill="COL2" stroke="none" text-anchor="middle" font-family="inherit">0</text>`,
    wave: `<circle cx="20" cy="13" r="3.4" ${st} stroke="COL2"/><path d="M20 17v8 M20 25 c-3-2-5-4-5-6 M20 25 c3-2 5-4 5-6 M20 19 c-1.5-1.5-3-2-5-2" ${st} stroke="COL2"/><path d="M30 8 l1.5 1.5 M34 13 l2 .5 M29 4 l.5 2" ${st} stroke="COL2"/>`,
  };
  return (d[kind] || '').replaceAll('COL2', col2);
}

export function renderSearch(root, nav) {
  const s = state();
  let q = '';
  let tab = 'events'; // events | accounts | hashtags
  let sort = 'relevance';
  const filters = { date: 'all', city: 'all', type: 'all', price: 'all' };
  let parsed = null;       // analyse de la requête (filtres détectés)
  let widened = false;      // élargissement progressif activé ?

  root.innerHTML = `
  <div class="sr-page">
    <div class="search-bar big">
      ${icon('search', 17)}
      <input id="srQ" placeholder="${t('nav.searchPlaceholder')}" autocomplete="off">
      <button class="icon-btn hidden" id="srClear" aria-label="${t('common.close')}">${icon('close', 15)}</button>
    </div>

    <div id="srDetected" class="sr-detected hidden" aria-live="polite"></div>

    <div class="tabs two" id="srTabs">
      <span class="tab-ink" id="srInk"></span>
      <button class="on" data-tab="events">${t('search.tabEvents')}</button>
      <button data-tab="hashtags">${t('search.tabHashtags')}</button>
    </div>
    <div id="srBody"></div>
  </div>`;

  const $ = (q) => root.querySelector(q);
  const body = $('#srBody');

  // ——— position approximative de l'utilisateur (ville du profil ; jamais conservée) ———
  const myCity = CITIES.find(c => c.name === (s.user?.city || 'Kinshasa')) || CITIES[0];
  const myPos = { lat: myCity.lat, lng: myCity.lng };

  function analyze() {
    parsed = q ? parseQuery(q, CITIES, myCity.name) : null;
    widened = false;
  }

  // pastilles des filtres détectés (supprimables → relance)
  function renderDetected() {
    const host = $('#srDetected');
    if (!parsed || !Object.keys(parsed.filters).length) { host.classList.add('hidden'); host.innerHTML = ''; return; }
    host.classList.remove('hidden');
    const LABELS = { price: () => t('search.detFree'), nearby: () => t('search.detNearby'), tonight: () => t('search.detTonight'),
      tomorrow: () => t('search.detTomorrow'), weekend: () => t('search.detWeekend'), week: () => t('search.filterWeek'),
      family: () => t('search.detFamily'), friends: () => t('search.detFriends'), couple: () => t('search.detCouple'), solo: () => t('search.detSolo'),
      city: v => v, area: v => v, category: v => t('feed.categories.' + v) };
    host.innerHTML = Object.entries(parsed.filters).map(([k, v]) =>
      `<button class="sr-pill" data-rm="${k}">${(LABELS[k] || (v2 => v2))(v)} ${icon('close', 11)}</button>`).join('');
    host.querySelectorAll('[data-rm]').forEach(b => b.addEventListener('click', () => {
      delete parsed.filters[b.dataset.rm];
      // réanalyser sans relancer le parse (garder les autres filtres)
      renderDetected(); renderResults();
    }));
  }

  // ————— page d'accueil de la Recherche (Événements) : écran d'arrivée —————
  // 5 cellules colorées (En amis / En famille / En amoureux / Gratuits / En solo)
  // + 3 sections : Tendances à {city} / Choisis pour toi / Ce week-end près de chez toi.
  // Ces cellules n'apparaissent QUE sur cet écran d'arrivée (jamais sur l'onglet Hashtags).
  function renderHome() {
    const city = s.user?.city || 'Kinshasa';
    const all = s.events.filter(e => e.status === 'ok' && new Date(e.date) > Date.now());

    const trendCity = all.filter(e => e.city === city).sort((a, b) => hypeScore(b) - hypeScore(a)).slice(0, 6);
    const forYou = feedOrder({ tab: 'foryou', city }).slice(0, 6);
    const weekend = all.filter(e => [6, 0].includes(new Date(e.date).getDay()) && e.city === city).slice(0, 6);

    body.innerHTML = `
      <div class="exp-cells" id="expCells">
        ${CELLS.map((c, i) => `
        <button class="exp-cell" data-cell="${c.id}" style="--cell:${c.color};--txt:${c.text === 'ink' ? '#0E0E10' : '#F7F4EF'};--i:${i}">
          <span class="exp-draw" aria-hidden="true"><svg viewBox="0 0 40 32">${cellDraw(c.draw, c.text === 'ink' ? '#0E0E10' : '#F7F4EF')}</svg></span>
          <strong>${t('search.exp' + c.id[0].toUpperCase() + c.id.slice(1))}</strong>
        </button>`).join('')}
      </div>

      <h2 class="t-h3 mt-24">${icon('flame', 15)} ${t('search.sugTrending', { city })}</h2>
      ${pagesCarouselHTML(trendCity, 'trend')}

      <h2 class="t-h3 mt-24">${icon('sparkle', 15)} ${t('search.sugForYou')}</h2>
      ${pagesCarouselHTML(forYou, 'foryou')}

      <h2 class="t-h3 mt-24">${icon('calendar', 15)} ${t('search.sugWeekend')}</h2>
      ${pagesCarouselHTML(weekend, 'weekend')}
    `;
    // cellules → recherche filtrée d'un clic
    body.querySelectorAll('[data-cell]').forEach(b => b.addEventListener('click', () => {
      const map = { friends: 'en amis', family: 'en famille', couple: 'en amoureux', free: 'gratuit', solo: 'en solo' };
      q = map[b.dataset.cell]; $('#srQ').value = q; analyze(); renderDetected(); renderResults();
    }));
    body.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => openDetail(b.dataset.open, nav)));
    bindPagesCarousels();
  }

  // ————— carrousel en PAGES : swipe fluide, flou de transition, sans barrettes —————
  function pagesCarouselHTML(list, kind) {
    if (!list.length) return `<p class="t-small">${t('search.noResults')}</p>`;
    const PER = 3;                                     // cartes par page (mobile)
    const pages = [];
    for (let i = 0; i < list.length; i += PER) pages.push(list.slice(i, i + PER));
    return `
    <div class="pc-carousel" data-kind="${kind}">
      <div class="pc-track" data-page="0">
        ${pages.map((pg, pi) => `
        <div class="pc-page" style="--i:${pi}">
          ${pg.map(e => `
          <button class="pc-card" data-open="${e.id}">
            <img src="${e.img.startsWith('data:') ? e.img : IMG('w-poster-' + e.img)}" alt="${tx(e.title)}" loading="lazy" onload="this.classList.add('loaded')">
            <span class="pc-day"><b>${new Date(e.date).getDate()}</b><i>${new Date(e.date).toLocaleDateString(s.lang === 'en' ? 'en-GB' : 'fr-FR', { month: 'short' }).replace('.', '').toUpperCase()}</i></span>
            <strong>${tx(e.title)}</strong>
            <em>${icon('flame', 10)} ${hypeScore(e).toLocaleString()} · ${e.price?.on ? fmtPrice(e.price) : t('common.free')}</em>
          </button>`).join('')}
        </div>`).join('')}
      </div>
    </div>`;
  }

  // câblage du swipe par pages (délégation : appelé après chaque renderHome)
  function bindPagesCarousels() {
    body.querySelectorAll('.pc-carousel').forEach(car => {
      const track = car.querySelector('.pc-track');
      const pages = car.querySelectorAll('.pc-page');
      if (!pages.length) return;
      let idx = 0, startX = 0, dx = 0, dragging = false;
      const go = (n, smooth = true) => {
        idx = Math.max(0, Math.min(pages.length - 1, n));
        track.style.transition = smooth ? 'transform .45s var(--cf-ease), filter .45s' : 'none';
        track.style.transform = `translateX(calc(${-idx * 100}% + ${dx}px))`;
        // page active nette, les autres légèrement floutées (profondeur)
        pages.forEach((p, i) => {
          p.style.filter = Math.abs(i - idx) <= 0 ? '' : (i === idx + 1 || i === idx - 1) ? 'blur(0)' : 'blur(1.5px)';
          p.style.opacity = Math.abs(i - idx) <= 1 ? '' : '.4';
        });
      };
      const down = x => { dragging = true; startX = x; dx = 0; track.style.transition = 'none'; };
      const move = x => { if (!dragging) return; dx = x - startX; if (Math.abs(dx) < 4) return;
        track.style.transform = `translateX(calc(${-idx * 100}% + ${dx}px))`; };
      const up = () => { if (!dragging) return; dragging = false;
        if (Math.abs(dx) > 40) go(idx + (dx < 0 ? 1 : -1)); else go(idx); dx = 0; };
      car.addEventListener('pointerdown', e2 => down(e2.clientX));
      car.addEventListener('pointermove', e2 => move(e2.clientX));
      addEventListener('pointerup', up, { passive: true });
      // clavier : flèches gauche/droite quand le carrousel a le focus
      car.setAttribute('tabindex', '0');
      car.addEventListener('keydown', e2 => {
        if (e2.key === 'ArrowRight') go(idx + 1);
        if (e2.key === 'ArrowLeft') go(idx - 1);
      });
      go(0, false);
    });
  }

  function carouselHTML(list, kind) {
    if (!list.length) return `<p class="t-small">${t('search.noResults')}</p>`;
    return `<div class="exp-carousel">
      ${list.map(e => `
      <button class="exp-card" data-open="${e.id}">
        <img src="${e.img.startsWith('data:') ? e.img : IMG('w-poster-' + e.img)}" alt="${tx(e.title)}" loading="lazy">
        <strong>${tx(e.title)}</strong>
        <span class="t-small">${icon('pin', 10)} ${e.area}, ${e.city}</span>
        <span class="badge-hype">${icon('flame', 10)} ${hypeScore(e).toLocaleString()}</span>
      </button>`).join('')}
    </div>`;
  }

  // ————— résultats intelligents —————
  function smartEvents() {
    let list = s.events.filter(e => e.status === 'ok');
    // filtres du moteur (requête) + filtres de la barre (selects)
    if (parsed) list = applyFilters(list, parsed.filters, s, parsed.filters.nearby ? myPos : null, CITIES);
    if (filters.date !== 'all') { const lim = filters.date === 'week' ? 7 : 30;
      list = list.filter(e => (new Date(e.date) - Date.now()) / 864e5 <= lim); }
    if (filters.city !== 'all') list = list.filter(e => e.city === filters.city);
    if (filters.type !== 'all') list = list.filter(e => e.category === filters.type);
    if (filters.price === 'free') list = list.filter(e => !e.price?.on);
    if (filters.price === 'paid') list = list.filter(e => e.price?.on);

    // élargissement progressif si peu de résultats exacts
    if (parsed && list.length < 3 && !widened) {
      const relaxed = { ...parsed.filters };
      delete relaxed.city; delete relaxed.area; delete relaxed.weekend; delete relaxed.tonight; delete relaxed.tomorrow;
      const wider = applyFilters(s.events.filter(e => e.status === 'ok'), relaxed, s, null, CITIES);
      if (wider.length > list.length) { list = wider; widened = true; }
    }
    // classement
    const emptyQ = !parsed || !parsed.terms.length;
    if (sort === 'popular') list = list.slice().sort((a, b) => hypeScore(b) - hypeScore(a));
    else if (sort === 'soon') list = list.slice().sort((a, b) => new Date(a.date) - new Date(b.date));
    else if (sort === 'near') list = list.slice().sort((a, b) => ((a._dist ?? 1e9) - (b._dist ?? 1e9)));
    else list = rankEvents(list.slice(), parsed || { terms: [] }, hypeScore);
    // requête vague (aucun filtre ni terme) : les plus hypés — jamais de page vide
    if (emptyQ && sort === 'relevance') list = list.slice().sort((a, b) => hypeScore(b) - hypeScore(a));
    return list;
  }

  function renderResults() {
    renderDetected();
    // écran vide : la page d'accueil (cellules + sections) n'est QUE pour
    // l'onglet Événements ; l'onglet Hashtags a sa propre vue d'accueil.
    if (!q) {
      if (tab === 'hashtags') { renderHashtags(); return; }
      renderHome(); return;
    }
    // skeleton des résultats (dimensions exactes : cartes 4:5 + lignes)
    if (window.__CF_SKEL) {
      body.innerHTML = window.__CF_SKEL.lines(4);
      clearTimeout(skelT);
      skelT = setTimeout(paint, 380);          // ≥ 300 ms de skeleton
    } else paint();
  }
  let skelT = 0;
  function paint() {

    if (tab === 'events') {
      const res = smartEvents();
      body.innerHTML = `
      <div class="filter-row mt-8">
        <select id="sf-sort"><option value="relevance">${t('search.sortRelevance')}</option><option value="popular">${t('search.sortPopular')}</option><option value="soon">${t('search.sortSoon')}</option><option value="near">${t('search.sortNear')}</option></select>
        <select id="sf-date"><option value="all">${t('search.filterDate')} · ${t('search.filterAll')}</option><option value="week">${t('search.filterWeek')}</option><option value="month">${t('search.filterMonth')}</option></select>
        <select id="sf-city"><option value="all">${t('search.filterCity')} · ${t('search.filterAll')}</option>${[...new Set(s.events.map(e => e.city))].map(a => `<option ${filters.city === a ? 'selected' : ''}>${a}</option>`).join('')}</select>
        <select id="sf-type"><option value="all">${t('search.filterType')} · ${t('search.filterAll')}</option>${Object.entries(t('feed.categories')).filter(([k]) => k !== 'all').map(([k, v]) => `<option value="${k}" ${filters.type === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
        <select id="sf-price"><option value="all">${t('search.filterPrice')} · ${t('search.filterAny')}</option><option value="free">${t('search.filterFree')}</option><option value="paid">${t('search.filterPaid')}</option></select>
      </div>
      ${widened ? `<p class="t-small mt-8" style="color:#A3640F">${t('search.fewExact')}</p>` : ''}
      <p class="t-small mt-12">${plural('search.resultsCount', res.length)}</p>
      <div class="stack-list">
        ${res.length ? res.map(e => cardHTML(e)).join('') : emptyHTML()}
      </div>`;
      body.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => import('./feed.js').then(m => m.openDetail(b.dataset.open, nav))));
      const sel = (id, key, cb) => body.querySelector(id)?.addEventListener('change', e2 => { (cb || ((v) => filters[key] = v))(e2.target.value); renderResults(); });
      sel('#sf-date', 'date'); sel('#sf-city', 'city'); sel('#sf-type', 'type'); sel('#sf-price', 'price');
      body.querySelector('#sf-sort')?.addEventListener('change', e2 => { sort = e2.target.value; renderResults(); });
    }

    if (tab === 'hashtags') renderHashtags();
  }

  const cardHTML = e => `
    <button class="mine-item card" data-open="${e.id}">
      <div class="mi-media"><img src="${e.img.startsWith('data:') ? e.img : IMG('w-poster-' + e.img)}" alt="${tx(e.title)}" loading="lazy"></div>
      <div class="mi-body">
        <div class="flex gap-8 ai-c wrap"><span class="badge-hype">${icon('flame', 12)} ${hypeScore(e).toLocaleString()}</span>
        <span class="ev-price ${e.price?.on ? '' : 'free'}">${e.price?.on ? e.price.amount + ' ' + e.price.cur : t('common.free')}</span>
        ${e._dist != null ? `<span class="t-small">${icon('pin', 10)} ${e._dist < 1 ? e._dist.toFixed(1) : Math.round(e._dist)} km</span>` : ''}</div>
        <strong class="mi-title">${tx(e.title)}</strong>
        <span class="t-small mi-meta">${icon('calendar', 12)} ${fmtDate(e.date)} · ${fmtTime(e.date)}</span>
        <span class="t-small mi-meta">${icon('pin', 12)} ${e.area}, ${e.city}${e.landmark ? ' · ' + e.landmark : ''}</span>
        ${e.lat == null ? `<span class="t-small mi-meta" style="color:#A3640F">${icon('warn', 11)} ${t('map.noPosition')}</span>` : ''}
      </div>
    </button>`;

  const emptyHTML = () => `
    <div class="state-box card">
      <div class="state-illu">${ILLU.noresults()}</div>
      <p class="t-body"><strong>${t('search.noResults')}</strong></p>
      <p class="t-small mt-8">${t('search.noResultsHint')}</p>
      <button class="btn btn-ghost btn-sm mt-12" id="srWiden">${t('search.widen')}</button>
    </div>`;

  function matchHashtags() {
    const all = [...new Set(s.events.filter(e => e.status === 'ok').flatMap(e => e.hashtags || []))];
    if (!q) return trendingHashtags(12);
    const ql = q.toLowerCase().replace('#', '');
    const norm = h => h.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return all.filter(h => norm(h).includes(ql)).sort((a, b) => hypeOfTag(b) - hypeOfTag(a));
  }
  function hypeOfTag(tag) {
    return s.events.filter(e => (e.hashtags || []).includes(tag)).reduce((a, e) => a + hypeScore(e), 0);
  }

  function renderHashtags() {
    const res = matchHashtags();
    // sans requête : historique + tendances classées par usage, SANS compteur
    if (!q) {
      const hist = (s.searchHistory || []).slice(0, 8);
      body.innerHTML = `
        ${hist.length ? `
        <div class="flex jc-b ai-c mt-16 mb-8"><span class="t-small"><strong>${t('search.history')}</strong></span>
        <button class="link-btn" id="clearHist">${t('search.clearHistory')}</button></div>
        <div class="sr-hist">${hist.map(h => `<button class="tag-chip" data-q="${h}">${h}</button>`).join('')}</div>` : ''}
        <h2 class="t-h3 mt-24">${icon('flame', 15)} ${t('search.trendingTitle')}</h2>
        <p class="t-small">${t('search.trendingSubtitle')}</p>
        <div class="trend-list">
          ${res.map((h, i) => `
          <button class="trend-item card" data-tag="${h}">
            <span class="trend-rank">${i + 1}</span>
            <div><strong>#${h}</strong></div>
            <span class="trend-meta badge-hype">${icon('flame', 12)}</span>
          </button>`).join('')}
        </div>`;
      body.querySelectorAll('[data-tag]').forEach(b => b.addEventListener('click', () => { location.hash = '#/tag/' + b.dataset.tag; }));
      body.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => { q = b.dataset.q; $('#srQ').value = q; renderResults(); }));
      $('#clearHist')?.addEventListener('click', () => { s.searchHistory = []; save(); renderResults(); });
      return;
    }
    body.innerHTML = `
    <div class="stack-list">
      ${res.length ? res.map(h => `
      <button class="trend-item card" data-tag="${h}">
        <span class="so-ico" style="background:rgba(155,28,40,.1);color:var(--red)">${icon('tag', 17)}</span>
        <div><strong>#${h}</strong></div>
        <span class="trend-meta badge-hype">${icon('flame', 12)}</span>
      </button>`).join('') : `<div class="state-box card"><div class="state-illu">${ILLU.noresults()}</div><p class="t-body">${t('search.noResults')}</p></div>`}
    </div>`;
    body.querySelectorAll('[data-tag]').forEach(b => b.addEventListener('click', () => { location.hash = '#/tag/' + b.dataset.tag; }));
  }

  // élargir (état vide)
  body.addEventListener('click', e2 => {
    if (e2.target.closest('#srWiden')) { widened = true; filters.city = 'all'; if (parsed) { delete parsed.filters.city; delete parsed.filters.area; } renderResults(); }
  });

  function pushHist(term) {
    s.searchHistory = [term, ...s.searchHistory.filter(x => x !== term)].slice(0, 10);
    save();
  }

  function switchTab(which) {
    tab = which;
    root.querySelectorAll('#srTabs button').forEach(x => x.classList.toggle('on', x.dataset.tab === which));
    const k = which === 'events' ? 0 : 1;
    $('#srInk').style.transform = `translateX(${k * 100}%)`;
    renderResults();
  }

  root.querySelectorAll('#srTabs button').forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));

  let deb;
  $('#srQ').addEventListener('input', e => {
    clearTimeout(deb);
    deb = setTimeout(() => { q = e.target.value.trim(); analyze(); renderResults(); }, 250);
  });
  $('#srQ').addEventListener('keydown', e => { if (e.key === 'Enter' && q) pushHist(q); });
  $('#srClear').addEventListener('click', () => { q = ''; $('#srQ').value = ''; analyze(); renderResults(); $('#srQ').focus(); });

  renderHome();
  bindPagesCarousels();
}

// ————— Page hashtag (façon TikTok) —————
export function renderTag(root, nav, tag) {
  const s = state();
  const favTags = s.favTags = s.favTags || [];
  const isFav = favTags.includes(tag);

  const items = s.events.filter(e => e.status === 'ok' && (e.hashtags || []).includes(tag));
  const popular = items.slice().sort((a, b) => hypeScore(b) - hypeScore(a));
  const recent = items.slice().sort((a, b) => new Date(b.ts || b.date) - new Date(a.ts || a.date));
  let tab = 'popular';

  root.innerHTML = `
  <div class="sr-page">
    <button class="link-btn" id="tagBack">${icon('chevL', 15)} ${t('common.search')}</button>
    <div class="tag-hero card">
      <div class="th-row">
        <span class="th-ico">${icon('tag', 22)}</span>
        <h1 class="t-h2">#${tag}</h1>
        <button class="btn ${isFav ? 'btn-dark' : 'btn-ghost'} btn-sm" id="tagFav" aria-pressed="${isFav}">${icon('bookmark', 14)} ${isFav ? t('search.unfavorite') : t('search.favorite')}</button>
      </div>
    </div>
    <div class="tabs two" id="tagTabs">
      <span class="tab-ink"></span>
      <button class="on" data-tab="popular">${t('search.tabPopular')}</button>
      <button data-tab="recent">${t('search.tabRecent')}</button>
    </div>
    <div class="tag-grid" id="tagGrid"></div>
  </div>`;

  const $ = (q) => root.querySelector(q);

  function renderGrid() {
    const list = tab === 'popular' ? popular : recent;
    $('#tagGrid').innerHTML = list.length ? list.map(e => `
      <button class="tg-item" data-open="${e.id}">
        <img src="${e.img.startsWith('data:') ? e.img : IMG('w-poster-' + e.img)}" alt="${tx(e.title)}" loading="lazy" class="img-prog" onload="this.classList.add('loaded')">
        <div class="tg-shade"></div>
        <span class="badge-hype tg-hype">${icon('flame', 11)} ${hypeScore(e).toLocaleString()}</span>
        <div class="tg-cap"><strong>${tx(e.title)}</strong><span>${icon('pin', 10)} ${e.city}</span></div>
      </button>`).join('')
      : `<div class="state-box card" style="grid-column:1/-1"><div class="state-illu">${ILLU.noresults()}</div><p class="t-body">${t('search.noResults')}</p></div>`;
    root.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => import('./feed.js').then(m => m.openDetail(b.dataset.open, nav))));
  }

  $('#tagBack').addEventListener('click', () => location.hash = '#/app/search');
  $('#tagFav').addEventListener('click', function () {
    const on = !favTags.includes(tag);
    s.favTags = on ? [...favTags, tag] : favTags.filter(x => x !== tag);
    save();
    this.classList.toggle('btn-dark', on); this.classList.toggle('btn-ghost', !on);
    this.setAttribute('aria-pressed', on);
    this.innerHTML = `${icon('bookmark', 14)} ${on ? t('search.unfavorite') : t('search.favorite')}`;
    toast(on ? t('search.favorited') : t('search.unfavorite'), 'ok');
  });
  root.querySelectorAll('#tagTabs button').forEach(b => b.addEventListener('click', () => {
    tab = b.dataset.tab;
    root.querySelectorAll('#tagTabs button').forEach(x => x.classList.toggle('on', x === b));
    root.querySelector('#tagTabs .tab-ink').classList.toggle('right', tab !== 'popular');
    renderGrid();
  }));
  renderGrid();
}
