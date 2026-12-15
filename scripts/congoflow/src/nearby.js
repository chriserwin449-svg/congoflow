// CongoFlow — « Près de chez toi » (carte, version simple P2).
// Carte rendue maison en SVG (coût 0 €, aucune dépendance externe, hors-ligne) :
// fond neutre crème, rue/parcelles stylisées, épingles colorées par catégorie,
// flamme pour les événements très hypés, panneau du bas, filtres et rayon.
// La solution carto libérée (tuiles OpenStreetMap + Leaflet) reste prête pour
// après le lancement : voir P3 — remplacer ce SVG par <div id="map"> + Leaflet.
import { t, tx, state, ev, hypeScore, fmtDate, fmtTime, IMG, icon, CITIES } from './core.js';

// couleurs des épingles = couleurs des cellules Explorer (cohérence)
const PIN_COLORS = {
  party: '#C2255C', concert: '#9B1C28', conference: '#4B3AA8', sport: '#1F7A52',
  culture: '#167C7C', gastronomy: '#F0A12B', fair: '#D98A2B', church: '#9B1C28', solidarity: '#1F7A52',
};

export function renderNearby(root, nav) {
  const s = state();
  let radius = 5;          // km (1, 5, 10, 25)
  let when = 'all';        // all | tonight | tomorrow | weekend | free
  let listMode = false;    // bascule carte / liste
  let sel = null;          // événement sélectionné (panneau)

  const myCity = CITIES.find(c => c.name === (s.user?.city || 'Kinshasa')) || CITIES[0];

  // position de l'utilisateur : acceptée → autour de lui ; refusée → centre-ville
  let me = { lat: myCity.lat, lng: myCity.lng, geo: false };

  root.innerHTML = `
  <div class="nearby-page">
    <div class="nb-filters" id="nbFilters">
      <button class="nb-f" data-when="tonight">${t('map.tonight')}</button>
      <button class="nb-f" data-when="tomorrow">${t('map.tomorrow')}</button>
      <button class="nb-f" data-when="weekend">${t('map.weekend')}</button>
      <button class="nb-f" data-when="free">${t('map.free')}</button>
      <select class="nb-f nb-radius" id="nbRadius" aria-label="${t('map.radius')}">
        <option value="1">1 km</option><option value="5" selected>5 km</option>
        <option value="10">10 km</option><option value="25">25 km</option>
      </select>
      <button class="nb-f" id="nbGeo" title="${t('map.aroundMe')}">${icon('pin', 13)} ${t('map.aroundMe')}</button>
    </div>
    <div class="nb-geo-note hidden" id="nbGeoNote" role="status"></div>
    <div class="nb-stage">
      <div class="nb-map" id="nbMap" role="application" aria-label="${t('map.title')}"></div>
      <div class="nb-sheet hidden" id="nbSheet" role="dialog"></div>
    </div>
    <button class="nb-toggle" id="nbToggle">${t('map.list')}</button>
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
    if (when === 'tomorrow') list = list.filter(e => sameDay(e.date, 1));
    if (when === 'weekend') list = list.filter(e => isWeekend(e.date));
    if (when === 'free') list = list.filter(e => !e.price?.on);
    return list.sort((a, b) => hypeScore(b) - hypeScore(a));
  }
  const sameDay = (d, k) => { const a = new Date(d), b = new Date(); b.setDate(b.getDate() + k);
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); };
  const isWeekend = d => { const w = new Date(d).getDay(); return w === 6 || w === 0; };

  // ——— carte SVG maison : projection simple autour de moi ———
  function renderMap() {
    const list = items();
    const kmDeg = 0.009;                       // ~1 km en degrés
    const span = radius * kmDeg;
    const project = (lat, lng) => ({
      x: 50 + 46 * (lng - me.lng) / span,      // 4 % → 96 % de la largeur
      y: 50 + 46 * (me.lat - lat) / span,
    });

    // fond de carte neutre avec épingles (skeleton de carte pendant le calcul)
    const pins = list.map(e => {
      const p = project(e.lat, e.lng);
      const big = hypeScore(e) > 5000;         // très hypé → épingle plus grande + flamme
      const col = PIN_COLORS[e.category] || '#9B1C28';
      return `<g class="nb-pin" data-id="${e.id}" transform="translate(${p.x} ${p.y})" tabindex="0" role="button"
                 aria-label="${tx(e.title)}" ${big ? 'data-big="1"' : ''}>
        <circle r="${big ? 5.5 : 4}" fill="transparent"/>  <!-- zone tactile/comple clic -->
        <circle r="${big ? 3.4 : 2.2}" fill="${col}" stroke="#F7F4EF" stroke-width=".9"/>
        ${big ? `<circle r="6" fill="none" stroke="${col}" stroke-width=".5" opacity=".45"/>` : ''}
        ${big ? `<path d="M1.6-4.2q.9.5.9 1.2 0 .9-1.6 1.9t-2 1q-.2-.9.7-2 .8-.9 2-1.1z" fill="#D98A2B" transform="translate(2.2 -2.2) scale(.8)"/>` : ''}
      </g>`;
    }).join('');

    $('#nbMap').innerHTML = `
    <svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="100" height="100" fill="#EDE8E0"/>
      <g stroke="#DDD6CB" stroke-width=".5">
        ${[20, 40, 60, 80].map(v => `<line x1="${v}" y1="0" x2="${v}" y2="100"/>`).join('')}
        ${[25, 50, 75].map(v => `<line x1="0" y1="${v}" x2="100" y2="${v}"/>`).join('')}
      </g>
      <path d="M0 50 Q 30 46 55 52 T 100 48" stroke="#D8D0C4" stroke-width="6" fill="none"/>
      <circle cx="50" cy="50" r="1.6" fill="#0E0E10" class="nb-me"/>
      <circle cx="50" cy="50" r="4" fill="none" stroke="rgba(14,14,16,.25)" stroke-width=".6"/>
      ${pins}
    </svg>`;

    // clic épingle → panneau du bas
    $('#nbMap').querySelectorAll('.nb-pin').forEach(pin => {
      const open = () => select(items().find(e => e.id === pin.dataset.id));
      pin.addEventListener('click', open);
      pin.addEventListener('keydown', e2 => { if (e2.key === 'Enter') open(); });
    });
  }

  function select(e) {
    sel = e;
    if (!e) { $('#nbSheet').classList.add('hidden'); return; }
    const d = dist(e.lat, e.lng);
    $('#nbSheet').innerHTML = `
      <img class="nbs-img" src="${e.img.startsWith('data:') ? e.img : IMG('w-poster-' + e.img)}" alt="${tx(e.title)}">
      <div class="nbs-body">
        <strong class="nbs-title">${tx(e.title)}</strong>
        <span class="t-small">${icon('calendar', 11)} ${fmtDate(e.date)} · ${fmtTime(e.date)}</span>
        <span class="t-small">${icon('pin', 11)} ${e.area}, ${e.city} · ${t('map.km', { n: d < 1 ? d.toFixed(1) : Math.round(d) })}</span>
        <span class="ev-price ${e.price?.on ? '' : 'free'}">${e.price?.on ? e.price.amount + ' ' + e.price.cur : t('common.free')}</span>
        <div class="nbs-actions">
          <button class="btn btn-sm btn-primary" id="nbsView">${t('map.view')}</button>
          <a class="btn btn-sm btn-ghost" id="nbsRoute" target="_blank" rel="noopener">${t('map.route')}</a>
          <button class="icon-btn" id="nbsClose" aria-label="${t('common.close')}">${icon('close', 15)}</button>
        </div>
      </div>`;
    // itinéraire → application de cartes du téléphone (liens universels)
    $('#nbsRoute').href = `geo:${e.lat},${e.lng}`;
    $('#nbsView').addEventListener('click', () => { location.hash = '#/ev/' + e.id; });
    $('#nbsClose').addEventListener('click', () => select(null));
    $('#nbSheet').classList.remove('hidden');
  }

  // ——— liste (bascule) ———
  function renderList() {
    const list = items();
    root.querySelector('.nb-stage').innerHTML = `
    <div class="nb-listmode">
      ${list.length ? list.map(e => `
      <button class="mine-item card" data-open="${e.id}">
        <div class="mi-media"><img src="${e.img.startsWith('data:') ? e.img : IMG('w-poster-' + e.img)}" alt="${tx(e.title)}" loading="lazy"></div>
        <div class="mi-body">
          <div class="flex gap-8 ai-c wrap"><span class="badge-hype">${icon('flame', 12)} ${hypeScore(e).toLocaleString()}</span>
          <span class="ev-price ${e.price?.on ? '' : 'free'}">${e.price?.on ? e.price.amount + ' ' + e.price.cur : t('common.free')}</span></div>
          <strong class="mi-title">${tx(e.title)}</strong>
          <span class="t-small mi-meta">${icon('calendar', 12)} ${fmtDate(e.date)} · ${fmtTime(e.date)}</span>
          <span class="t-small mi-meta">${icon('pin', 12)} ${e.area}, ${e.city}</span>
        </div>
      </button>`).join('') : `
      <div class="state-box card"><div class="state-illu">${icon('pin', 26)}</div>
      <p class="t-body">${t('search.noResults')}</p><p class="t-small mt-8">${t('search.noResultsHint')}</p></div>`}
    </div>`;
    root.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => { location.hash = '#/ev/' + b.dataset.open; }));
  }

  // ——— contrôles ———
  root.querySelectorAll('.nb-f[data-when]').forEach(b => b.addEventListener('click', () => {
    when = when === b.dataset.when ? 'all' : b.dataset.when;
    root.querySelectorAll('.nb-f[data-when]').forEach(x => x.classList.toggle('on', x.dataset.when === when));
    refresh();
  }));
  $('#nbRadius').addEventListener('change', e2 => { radius = +e2.target.value; refresh(); });

  // « Autour de moi » : demande la localisation une fois, message clair si refus
  $('#nbGeo').addEventListener('click', () => {
    if (!navigator.geolocation) return geoFail();
    $('#nbGeo').disabled = true;
    navigator.geolocation.getCurrentPosition(pos => {
      me = { lat: pos.coords.latitude, lng: pos.coords.longitude, geo: true };
      $('#nbGeo').disabled = false;
      $('#nbGeoNote').classList.add('hidden');
      refresh();
    }, () => geoFail(), { timeout: 6000 });
  });
  function geoFail() {
    $('#nbGeo').disabled = false;
    me = { lat: myCity.lat, lng: myCity.lng, geo: false };
    const note = $('#nbGeoNote');
    note.textContent = t('map.noGeo', { city: myCity.name });
    note.classList.remove('hidden');
    refresh();
  }

  // bascule carte / liste
  $('#nbToggle').addEventListener('click', function () {
    listMode = !listMode;
    this.textContent = listMode ? t('map.map') : t('map.list');
    refresh();
  });

  function refresh() { listMode ? renderList() : (renderMap(), select(sel && items().some(e => e.id === sel.id) ? sel : null)); }

  root.querySelectorAll('.nb-f[data-when="all"], .nb-f.on');
  refresh();
}
