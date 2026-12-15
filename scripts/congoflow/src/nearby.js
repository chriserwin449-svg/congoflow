// CongoFlow — « Près de chez toi » (V2, DA façon apps modernes type Luma/Apple Maps) :
// carte plein écran pastel, pins = clusters de vignettes photo en éventail (2-3 images
// superposées légèrement tournées, bordure blanche, ombre douce), label titre +
// « Voir X autres », quartiers en majuscules grises, point bleu = position utilisateur.
// Barre flottante en bas : recentrer / « Voir la liste » (bouton noir) / localiser.
// Zoom : rayon 5 km ↔ 25 km (toute la ville) ; « Voir la liste » → feuille liste.
// Carte rendue maison en SVG (coût 0 €, hors-ligne, aucune dépendance externe) ;
// la solution carto libérée (tuiles OSM + Leaflet) reste prête pour après le lancement.
import { t, tx, state, ev, hypeScore, fmtDate, fmtTime, fmtPrice, IMG, icon, CITIES, userById, avatarHTML } from './core.js';

export function renderNearby(root, nav) {
  const s = state();
  let radius = 5;          // km (5 ↔ 25 = toute la ville)
  let when = 'all';        // all | tonight | weekend | free
  let listMode = false;    // bascule carte / liste
  let sel = null;          // cluster sélectionné (panneau)

  const myCity = CITIES.find(c => c.name === (s.user?.city || 'Kinshasa')) || CITIES[0];

  // position de l'utilisateur : acceptée → autour de lui ; refusée → centre-ville
  let me = { lat: myCity.lat, lng: myCity.lng, geo: false };

  root.innerHTML = `
  <div class="nb2-page">
    <div class="nb2-top">
      <div class="nb2-filters" id="nb2Filters">
        <button class="nb2-f" data-when="tonight">${t('map.tonight')}</button>
        <button class="nb2-f" data-when="weekend">${t('map.weekend')}</button>
        <button class="nb2-f" data-when="free">${t('map.free')}</button>
        <button class="nb2-f" data-zoom="25">${t('map.cityWide')}</button>
      </div>
      <div class="nb2-geo-note hidden" id="nb2GeoNote" role="status"></div>
    </div>

    <div class="nb2-stage">
      <div class="nb2-map" id="nb2Map" role="application" aria-label="${t('map.title')}"></div>
      <div class="nb2-sheet hidden" id="nb2Sheet" role="dialog"></div>
    </div>

    <div class="nb2-bar">
      <button class="nb2-btn round" id="nb2Recentre" aria-label="${t('map.recenter')}">${icon('arrowUp', 16)}</button>
      <button class="nb2-btn main" id="nb2Toggle">${icon('dots', 14)} ${t('map.showList')}</button>
      <button class="nb2-btn round dark" id="nb2Geo" aria-label="${t('map.locate')}">${icon('pin', 15)}</button>
    </div>
  </div>`;

  const $ = q => root.querySelector(q);

  function dist(lat, lng) {
    const R = 6371, dLat = (lat - me.lat) * Math.PI / 180, dLng = (lng - me.lng) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(me.lat * Math.PI / 180) * Math.cos(lat * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(a));
  }

  function items() {
    let list = s.events.filter(e => e.status === 'ok'
      && e.lat != null && e.lng != null           // sans position précise → listes, pas la carte
      && new Date(e.date) > Date.now());
    list = list.filter(e => dist(e.lat, e.lng) <= radius);
    if (when === 'tonight') list = list.filter(e => sameDay(e.date, 0));
    if (when === 'weekend') list = list.filter(e => isWeekend(e.date));
    if (when === 'free') list = list.filter(e => !e.price?.on);
    return list.sort((a, b) => hypeScore(b) - hypeScore(a));
  }
  const sameDay = (d, k) => { const a = new Date(d), b = new Date(); b.setDate(b.getDate() + k);
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); };
  const isWeekend = d => { const w = new Date(d).getDay(); return w === 6 || w === 0; };

  // ——— carte SVG maison : projection + clusters vignettes photo en éventail ———
  function renderMap() {
    const list = items();
    const kmDeg = 0.009;                       // ~1 km en degrés
    const span = radius * kmDeg;
    const project = (lat, lng) => ({
      x: 50 + 46 * (lng - me.lng) / span,      // 4 % → 96 % de la largeur
      y: 50 + 46 * (me.lat - lat) / span,
    });

    // cluster par position arrondie (≈ même lieu)
    const clusters = [];
    list.forEach(e => {
      const key = Math.round(e.lat * 200) + ':' + Math.round(e.lng * 200);
      let c = clusters.find(x => x.key === key);
      if (!c) { c = { key, lat: e.lat, lng: e.lng, evs: [] }; clusters.push(c); }
      c.evs.push(e);
    });

    // quartiers : labels majuscules au centroïde des événements du quartier
    const areas = {};
    items().forEach(e => { if (e.area) (areas[e.area] = areas[e.area] || []).push(e); });
    const areaHtml = Object.entries(areas).slice(0, 6).map(([name, evs]) => {
      const lat = evs.reduce((a, e) => a + e.lat, 0) / evs.length;
      const lng = evs.reduce((a, e) => a + e.lng, 0) / evs.length;
      const p = project(lat, lng);
      return `<text class="nb2-area" x="${Math.min(85, Math.max(15, p.x))}" y="${Math.min(90, Math.max(14, p.y))}">${name.toUpperCase()}</text>`;
    }).join('');

    // dégroupage visuel : les pins trop proches (< 11% d'écran) sont écartés
    // (relaxation itérative globale : chaque pin pousse ses voisins, avec marges)
    const pts = clusters.map(c => {
      const p0 = project(c.lat, c.lng);
      return { x: Math.min(84, Math.max(16, p0.x)), y: Math.min(86, Math.max(14, p0.y)) };
    });
    // distance anisotrope : au repos seules les vignettes s'affichent (labels au
    // survol/clic uniquement, comme la DA de référence) → écart vertical dominant
    const DX = 14, DY = 14;                            // seuils min (% écran) en x et y
    const ellipse = (dx, dy) => Math.hypot(dx / DX, dy / DY) < 1;
    for (let pass = 0; pass < 80; pass++) {
      let moved = false;
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
        const dx = pts[j].x - pts[i].x, dy = pts[j].y - pts[i].y;
        if (!ellipse(dx, dy)) continue;
        const e = Math.hypot(dx / DX, dy / DY) || .001;
        const push = (1 - e) / 2;                     // profondeur d'écart en unités ellipse
        const ux = (dx / DX) / (e * DX * DX) || dx, uy = (dy / DY) / (e * DY * DY) || dy;
        const n = Math.hypot(ux, uy) || 1;
        pts[i].x -= (ux / n) * push * DX; pts[i].y -= (uy / n) * push * DY;
        pts[j].x += (ux / n) * push * DX; pts[j].y += (uy / n) * push * DY;
        moved = true;
      }
      // re-clamp aux marges élargies de la carte après chaque passe
      pts.forEach(q => { q.x = Math.min(88, Math.max(12, q.x)); q.y = Math.min(88, Math.max(12, q.y)); });
      if (!moved) break;
    }

    // pins : cluster de vignettes photo en éventail (HTML au-dessus du SVG pour les vraies images)
    const pinHtml = clusters.map((c, ci) => {
      const p = pts[ci];
      const evs = c.evs.slice(0, 3);                 // vignettes visibles : max 3
      const more = c.evs.length - 1;                   // autres événements au même lieu
      const title = tx(c.evs[0].title);
      const x = p.x, y = p.y;
      return `
      <button class="nb2-pin" style="left:${x}%;top:${y}%" data-cluster="${c.key}" aria-label="${title}${more > 0 ? ' — ' + t('map.more', { n: more }) : ''}">
        <span class="nb2-stack">
          ${evs.map((e, i) => `<img src="${e.img.startsWith('data:') ? e.img : IMG('w-poster-' + e.img)}" alt="" style="--r:${(i - 1) * 6}deg;--d:${i * 3}px" loading="lazy">`).join('')}
        </span>
        <span class="nb2-label">${title.length > 24 ? title.slice(0, 24) + '…' : title}${more > 0 ? ` <em>· ${t('map.more', { n: more })}</em>` : ''}</span>
      </button>`;
    }).join('');

    $('#nb2Map').innerHTML = `
    <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="100" height="100" fill="#F2EEE6"/>
      <g stroke="#E2DBCF" stroke-width=".45">
        ${[20, 40, 60, 80].map(v => `<line x1="${v}" y1="0" x2="${v}" y2="100"/>`).join('')}
        ${[25, 50, 75].map(v => `<line x1="0" y1="${v}" x2="100" y2="${v}"/>`).join('')}
      </g>
      <path d="M0 50 Q 30 46 55 52 T 100 48" stroke="#D8D0C4" stroke-width="5" fill="none"/>
      <ellipse cx="78" cy="24" rx="14" ry="10" fill="#DDE8D4" opacity=".7"/>
      <ellipse cx="18" cy="76" rx="12" ry="9" fill="#DDE8D4" opacity=".55"/>
      ${areaHtml}
      <circle cx="50" cy="50" r="1.5" fill="#1D6FE8" class="nb2-me"/>
      <circle cx="50" cy="50" r="4" fill="none" stroke="rgba(29,111,232,.3)" stroke-width=".6"/>
    </svg>
    <div class="nb2-pins">${pinHtml}</div>`;

    // clic pin → panneau du bas (liste des événements du cluster)
    root.querySelectorAll('.nb2-pin').forEach(pin => {
      const open = () => {
        root.querySelectorAll('.nb2-pin.on').forEach(x => x.classList.remove('on'));
        pin.classList.add('on');                       // label visible + vignette agrandie
        select(clusters.find(c => c.key === pin.dataset.cluster));
      };
      pin.addEventListener('click', e2 => { e2.stopPropagation(); open(); });
      pin.addEventListener('keydown', e2 => { if (e2.key === 'Enter') open(); });
    });
  }

  function select(cluster) {
    sel = cluster;
    if (!cluster) { $('#nb2Sheet').classList.add('hidden'); return; }
    const evs = cluster.evs.slice().sort((a, b) => hypeScore(b) - hypeScore(a));
    const d = dist(cluster.lat, cluster.lng);
    $('#nb2Sheet').innerHTML = `
      <div class="nb2s-head">
        <img src="${evs[0].img.startsWith('data:') ? evs[0].img : IMG('w-poster-' + evs[0].img)}" alt="">
        <div class="nb2s-body">
          <strong class="nb2s-title">${tx(evs[0].title)}</strong>
          <span class="t-small">${icon('calendar', 11)} ${fmtDate(evs[0].date)} · ${fmtTime(evs[0].date)} · ${icon('flame', 11)} ${hypeScore(evs[0]).toLocaleString()}</span>
          <span class="t-small">${icon('pin', 11)} ${evs[0].area}, ${evs[0].city} · ${t('map.km', { n: d < 1 ? d.toFixed(1) : Math.round(d) })}</span>
        </div>
        <button class="icon-btn" id="nb2sClose" aria-label="${t('common.close')}">${icon('close', 15)}</button>
      </div>
      ${evs.length > 1 ? `<div class="nb2s-list">${evs.map(e => `
        <button class="nb2s-row" data-ev="${e.id}">
          <img src="${e.img.startsWith('data:') ? e.img : IMG('w-poster-' + e.img)}" alt="">
          <span class="nb2s-row-t">${tx(e.title)}</span>
          <span class="nb2s-row-m t-small">${fmtDate(e.date)} · ${e.price?.on ? fmtPrice(e.price) : t('common.free')}</span>
        </button>`).join('')}</div>` : ''}
      <div class="nb2s-actions">
        <button class="btn btn-sm btn-primary" id="nb2sView">${t('map.view')}</button>
        <a class="btn btn-sm btn-ghost" id="nb2sRoute" target="_blank" rel="noopener">${t('map.route')}</a>
      </div>`;
    $('#nb2sRoute').href = `geo:${cluster.lat},${cluster.lng}`;
    $('#nb2sView').addEventListener('click', () => { location.hash = '#/ev/' + evs[0].id; });
    $('#nb2sClose').addEventListener('click', () => select(null));
    $('#nb2Sheet').querySelectorAll('[data-ev]').forEach(b => b.addEventListener('click', () => { location.hash = '#/ev/' + b.dataset.ev; }));
    $('#nb2Sheet').classList.remove('hidden');
  }

  // ——— liste (bascule) ———
  function renderList() {
    const list = items();
    root.querySelector('.nb2-stage').innerHTML = `
    <div class="nb2-listmode">
      ${list.length ? list.map(e => {
        const u = userById(e.organizer);
        const d = dist(e.lat, e.lng);
        return `
      <button class="nb2-li" data-open="${e.id}">
        <img src="${e.img.startsWith('data:') ? e.img : IMG('w-poster-' + e.img)}" alt="${tx(e.title)}" loading="lazy">
        <div class="nb2-li-body">
          <strong>${tx(e.title)}</strong>
          <span class="t-small">${icon('calendar', 11)} ${fmtDate(e.date)} · ${fmtTime(e.date)} · ${icon('flame', 11)} ${hypeScore(e).toLocaleString()}</span>
          <span class="t-small">${icon('pin', 11)} ${e.area}, ${e.city} · ${t('map.km', { n: d < 1 ? d.toFixed(1) : Math.round(d) })}</span>
          <span class="nb2-li-foot"><em class="ev-price ${e.price?.on ? '' : 'free'}">${e.price?.on ? fmtPrice(e.price) : t('common.free')}</em>${u ? `<i class="nb2-li-org">${avatarHTML(u, 'xav')}</i>` : ''}</span>
        </div>
      </button>`;
      }).join('') : `
      <div class="state-box card"><div class="state-illu">${icon('pin', 26)}</div>
      <p class="t-body">${t('search.noResults')}</p></div>`}
    </div>`;
    root.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => { location.hash = '#/ev/' + b.dataset.open; }));
  }

  // ——— contrôles ———
  root.querySelectorAll('.nb2-f[data-when]').forEach(b => b.addEventListener('click', () => {
    when = when === b.dataset.when ? 'all' : b.dataset.when;
    root.querySelectorAll('.nb2-f[data-when]').forEach(x => x.classList.toggle('on', x.dataset.when === when));
    refresh();
  }));
  root.querySelectorAll('.nb2-f[data-zoom]').forEach(b => b.addEventListener('click', () => {
    radius = radius === 25 ? 5 : 25;     // zoom : toute la ville ↔ autour de moi
    b.textContent = radius === 25 ? t('map.cityWide') : t('map.aroundMe2');
    refresh();
  }));

  $('#nb2Recentre').addEventListener('click', () => refresh());    // recentrer (re-render autour de me)
  $('#nb2Geo').addEventListener('click', () => {
    if (!navigator.geolocation) return geoFail();
    $('#nb2Geo').disabled = true;
    navigator.geolocation.getCurrentPosition(pos => {
      me = { lat: pos.coords.latitude, lng: pos.coords.longitude, geo: true };
      $('#nb2Geo').disabled = false;
      $('#nb2GeoNote').classList.add('hidden');
      refresh();
    }, () => geoFail(), { timeout: 6000 });
  });
  function geoFail() {
    $('#nb2Geo').disabled = false;
    me = { lat: myCity.lat, lng: myCity.lng, geo: false };
    const note = $('#nb2GeoNote');
    note.textContent = t('map.noGeo', { city: myCity.name });
    note.classList.remove('hidden');
    refresh();
  }

  // bascule carte / liste
  $('#nb2Toggle').addEventListener('click', function () {
    listMode = !listMode;
    this.innerHTML = listMode ? `${icon('pin', 14)} ${t('map.map')}` : `${icon('dots', 14)} ${t('map.showList')}`;
    refresh();
  });

  function refresh() {
    if (listMode) renderList();
    else {
      root.querySelector('.nb2-stage').innerHTML = `
      <div class="nb2-map" id="nb2Map" role="application" aria-label="${t('map.title')}"></div>
      <div class="nb2-sheet hidden" id="nb2Sheet" role="dialog"></div>`;
      renderMap();
      select(sel && sel.evs.some(e => items().some(x => x.id === e.id)) ? sel : null);
    }
  }

  refresh();
}
