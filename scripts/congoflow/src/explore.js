// CongoFlow — Page « Explore » (V2, ex-Accueil) — DA façon apps modernes (Partiful/Luma) :
// header ville + calendrier horizontal de dates (jour semaine + numéro, jour sélectionné
// en cercle noir plein, jours avec événements marqués), chips catégories avec compteurs,
// feuille blanche arrondie (bottom sheet) : titre de jour navigable ‹ mardi 10 ›,
// liste verticale de cartes compactes (vignette carrée + titre + date/h · hype · distance
// + avatars d'amis qui ont interagi). Sections Recommandé / Populaire au-dessus de la
// feuille. Swipe fluide entre pages de résultats (sans barrettes de progression).
import { t, tx, state, save, ev, hypeScore, feedOrder, hypeLevel, bumpStat, fmtDate, fmtTime, fmtPrice, plural, IMG, icon, CITIES, userById, avatarHTML, dateBadge } from './core.js';
import { openDetail } from './feed.js';

// ————— amis qui ont interagi : comptes suivis qui ont aimé / boosté l'événement —————
function friendsOn(e, s) {
  const follows = s.follows || [];
  if (!follows.length) return [];
  const ids = (e.friendLikes && e.friendLikes.length) ? e.friendLikes : [];
  return ids.map(id => userById(id)).filter(u => u && (follows.includes(u.id)));
}

// ————— carte compacte « ligne » (façon Nearby) : vignette carrée + infos —————
export function rowCardHTML(e, s, opts = {}) {
  const u = userById(e.organizer);
  const hs = hypeScore(e);
  const cover = e.img.startsWith('data:') ? e.img : IMG('w-poster-' + e.img);
  const d = new Date(e.date);
  const when = dateBadge(e) || fmtDate(e.date);
  const friends = opts.friends !== false ? friendsOn(e, s) : [];
  const price = e.price?.on ? fmtPrice(e.price) : t('common.free');
  return `
  <button class="xrow" data-ev="${e.id}">
    <span class="xrow-img"><img src="${cover}" alt="${tx(e.title)}" loading="lazy" decoding="async" onload="this.classList.add('loaded')">
      ${opts.showDate !== false ? `<span class="xrow-day"><b>${d.getDate()}</b><i>${d.toLocaleDateString(s.lang === 'en' ? 'en-GB' : 'fr-FR', { month: 'short' }).replace('.', '').toUpperCase()}</i></span>` : ''}
    </span>
    <span class="xrow-body">
      <strong class="xrow-title">${tx(e.title)}</strong>
      <span class="xrow-meta">${icon('calendar', 12)} ${when} · ${fmtTime(e.date)}</span>
      <span class="xrow-meta">${icon('flame', 12)} ${hs.toLocaleString()} · ${icon('pin', 12)} ${e.area || e.city}${opts.km != null ? ' · ' + t('map.km', { n: opts.km }) : ''}</span>
      <span class="xrow-foot">
        <span class="xrow-price ${e.price?.on ? '' : 'free'}">${price}</span>
        ${friends.length ? `<span class="xrow-friends">${friends.slice(0, 3).map(f => avatarHTML(f, 'xav')).join('')}<em>${friends.slice(0, 2).map(f => (f.name || '').split(' ')[0]).join(', ')}${friends.length > 2 ? ' +' + (friends.length - 2) : ''}</em></span>` : ''}
      </span>
    </span>
  </button>`;
}

// ————— page Explore —————
export function renderExplore(root, nav) {
  const s = state();
  const myCity = s.user.city || 'Kinshasa';
  const cityObj = CITIES.find(c => c.name === myCity) || CITIES[0];
  let selDate = new Date(); selDate.setHours(0, 0, 0, 0);   // jour sélectionné = aujourd'hui
  let category = 'all';
  let view = 'day';                                        // day | week (feuille semaine)

  const cats = t('feed.categories');
  const catIcons = t('feed.catIcons');

  // pool de base : événements à venir, visibles, de la ville d'abord
  const pool = () => s.events.filter(e => e.status === 'ok' && new Date(e.date) > new Date());

  // calendrier : 14 jours à partir d'aujourd'hui
  const days = [];
  for (let i = 0; i < 14; i++) {
    const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + i);
    days.push(d);
  }
  // jour sélectionné par défaut : aujourd'hui, sinon le premier jour AVEC événements
  // (jamais d'écran vide au premier regard — première impression = DA concurrent)
  const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const dayKey = d => d.toISOString().slice(0, 10);
  // nb d'événements par jour (toutes catégories, ville d'abord, autres villes si hype)
  const dayCounts = {};
  pool().forEach(e => {
    const k = dayKey(new Date(e.date));
    dayCounts[k] = (dayCounts[k] || 0) + 1;
  });
  if (!dayCounts[dayKey(selDate)]) {
    const first = days.find(d => dayCounts[dayKey(d)]);
    if (first) selDate = first;
  }

  const first = (s.user?.name || '').split(' ')[0] || '';
  const h = new Date().getHours();
  const greetKey = h < 5 ? 'feed.greetNight' : h < 12 ? 'feed.greetMorning' : h < 18 ? 'feed.greetAfternoon' : 'feed.greetEvening';

  root.innerHTML = `
  <div class="xp-page">
    <div class="xp-head">
      <button class="xp-city" id="xpCity" aria-label="${t('loc.yourCityHint')}">
        ${icon('pin', 16)}
        <span class="xp-city-name"><strong>${myCity}</strong><em class="t-small">${t('explore.nearCity')}</em></span>
        ${icon('chevD', 14)}
      </button>
      <a href="#/app/profile" class="ah-me" aria-label="${t('nav.profile')}">${avatarHTML(s.user)}</a>
    </div>

    <p class="feed-greet t-small" id="feedGreet">${t(greetKey, { name: first })}</p>

    <div class="xp-cal" id="xpCal" role="tablist" aria-label="${t('explore.calendar')}">
      ${days.map((d, i) => {
        const k = dayKey(d);
        const on = sameDay(d, selDate);
        const has = (dayCounts[k] || 0) > 0;
        const wd = d.toLocaleDateString(s.lang === 'en' ? 'en-GB' : 'fr-FR', { weekday: 'short' }).replace('.', '');
        return `<button class="xp-day ${on ? 'on' : ''} ${i === 0 ? 'today' : ''}" data-day="${k}" role="tab" aria-selected="${on}">
          <span class="xp-wd">${wd}</span>
          <span class="xp-num">${d.getDate()}</span>
          ${has ? '<span class="xp-dot" aria-hidden="true"></span>' : ''}
        </button>`;
      }).join('')}
    </div>

    <div class="xp-chips" id="xpChips">
      <button class="xp-chip ${category === 'all' ? 'on' : ''}" data-cat="all">${icon(catIcons.all || 'sparkle', 13)} ${cats.all} <i>${countFor('all')}</i></button>
      ${['party', 'concert', 'sport', 'culture', 'gastronomy', 'fair', 'conference', 'church', 'solidarity'].map(k => {
        const n = countFor(k);
        if (!n) return '';
        return `<button class="xp-chip ${category === k ? 'on' : ''}" data-cat="${k}">${icon(catIcons[k] || 'sparkle', 13)} ${cats[k]} <i>${n}</i></button>`;
      }).join('')}
    </div>

    <div class="xp-sheet" id="xpSheet">
      <div class="xp-grabber" aria-hidden="true"></div>
      <div class="xp-sheet-head">
        <button class="xp-nav-btn" id="xpPrev" aria-label="${t('common.back')}">${icon('chevL', 16)}</button>
        <h2 class="xp-day-title" id="xpDayTitle">${dayTitle()}</h2>
        <button class="xp-nav-btn" id="xpNext" aria-label="${t('common.next')}">${icon('chevR', 16)}</button>
      </div>
      <div class="xp-body" id="xpBody"></div>
    </div>
  </div>`;

  const $ = q => root.querySelector(q);
  const body = $('#xpBody');

  function countFor(cat) {
    return pool().filter(e => e.city === myCity && (cat === 'all' || e.category === cat)).length;
  }

  function dayTitle() {
    const fmt = { weekday: 'long', day: 'numeric', month: 'long' };
    const title = selDate.toLocaleDateString(s.lang === 'en' ? 'en-GB' : 'fr-FR', fmt);
    const n = itemsFor(selDate).length;
    return title + (n ? ` · ${t('explore.nEvents', { n })}` : '');
  }

  function itemsFor(date, cat = category) {
    let list = pool().filter(e => sameDay(new Date(e.date), date));
    if (cat !== 'all') list = list.filter(e => e.category === cat);
    // ville d'abord, autres villes seulement si bien hypées
    const inCity = list.filter(e => e.city === myCity);
    const others = list.filter(e => e.city !== myCity && hypeLevel(hypeScore(e)) >= 3);
    return inCity.concat(others).sort((a, b) => hypeScore(b) - hypeScore(a));
  }

  // distance approximative (centre ville → événement)
  const dist = (e) => {
    if (e.lat == null || e.lng == null) return null;
    const R = 6371, dLat = (e.lat - cityObj.lat) * Math.PI / 180, dLng = (e.lng - cityObj.lng) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(cityObj.lat * Math.PI / 180) * Math.cos(e.lat * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
    const d = 2 * R * Math.asin(Math.sqrt(a));
    return d < 1 ? d.toFixed(1) : Math.round(d);
  };

  function renderDay() {
    const list = itemsFor(selDate);
    $('#xpDayTitle').textContent = dayTitle();
    if (!list.length) {
      body.innerHTML = `
        <div class="xp-empty">
          <div class="state-illu">${icon('calendar', 28)}</div>
          <p class="t-body">${t('explore.emptyDay')}</p>
          <p class="t-small mt-8">${t('explore.emptyDayHint')}</p>
        </div>`;
      return;
    }
    body.innerHTML = list.map(e => rowCardHTML(e, s, { km: dist(e) })).join('');
    body.querySelectorAll('[data-ev]').forEach(b => b.addEventListener('click', () => openDetail(b.dataset.ev, nav)));
  }

  // ————— sections au-dessus de la feuille : Recommandé / Populaire (swipe pages) —————
  function renderSections() {
    const all = pool();
    const recos = feedOrder({ tab: 'foryou', city: myCity }).slice(0, 6);
    const popular = all.filter(e => e.city === myCity).sort((a, b) => hypeScore(b) - hypeScore(a)).slice(0, 6);

    const sec = (title, list, id) => {
      if (!list.length) return '';
      return `
      <section class="xp-sec" id="${id}">
        <div class="xp-sec-head">
          <h3 class="t-h3">${title}</h3>
          <button class="xp-sec-more" data-more="${id}">${icon('chevR', 14)}</button>
        </div>
        <div class="xp-hscroll" data-pages>
          ${list.map(e => `
          <button class="xp-mini" data-ev="${e.id}">
            <img src="${e.img.startsWith('data:') ? e.img : IMG('w-poster-' + e.img)}" alt="${tx(e.title)}" loading="lazy" onload="this.classList.add('loaded')">
            <span class="xp-mini-day"><b>${new Date(e.date).getDate()}</b><i>${new Date(e.date).toLocaleDateString(s.lang === 'en' ? 'en-GB' : 'fr-FR', { month: 'short' }).replace('.', '').toUpperCase()}</i></span>
            <strong>${tx(e.title)}</strong>
            <em>${icon('flame', 10)} ${hypeScore(e).toLocaleString()} · ${e.price?.on ? fmtPrice(e.price) : t('common.free')}</em>
          </button>`).join('')}
        </div>
      </section>`;
    };

    const host = document.createElement('div');
    host.className = 'xp-secs';
    host.innerHTML =
      sec(t('search.sugForYou'), recos, 'reco') +
      sec(t('explore.popularIn', { city: myCity }), popular, 'pop');

    // la feuille prend la suite des sections
    $('#xpSheet').before(host);
    host.querySelectorAll('[data-ev]').forEach(b => b.addEventListener('click', () => openDetail(b.dataset.ev, nav)));
    host.querySelectorAll('[data-more]').forEach(b => b.addEventListener('click', () => {
      // « tout voir » : bascule la sélection de catégorie du jour vers la section
      const id = b.dataset.more;
      if (id === 'reco') { nav('mine'); }
      else {
        // popular → scroll vers la feuille du jour
        $('#xpSheet').scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }));
  }

  renderSections();
  renderDay();

  // ————— interactions —————
  root.querySelectorAll('[data-day]').forEach(b => b.addEventListener('click', () => {
    const d = new Date(b.dataset.day + 'T00:00:00');
    selDate = d;
    root.querySelectorAll('[data-day]').forEach(x => {
      const on = x.dataset.day === b.dataset.day;
      x.classList.toggle('on', on); x.setAttribute('aria-selected', on);
    });
    renderDay();
  }));

  root.querySelectorAll('[data-cat]').forEach(b => b.addEventListener('click', () => {
    category = b.dataset.cat;
    root.querySelectorAll('[data-cat]').forEach(x => x.classList.toggle('on', x.dataset.cat === category));
    renderDay();
  }));

  const step = (n) => {
    const d = new Date(selDate); d.setDate(d.getDate() + n);
    if (d < days[0] || d > days[days.length - 1]) return;
    selDate = d;
    root.querySelectorAll('[data-day]').forEach(x => {
      const on = x.dataset.day === dayKey(selDate);
      x.classList.toggle('on', on); x.setAttribute('aria-selected', on);
    });
    renderDay();
  };
  $('#xpPrev').addEventListener('click', () => step(-1));
  $('#xpNext').addEventListener('click', () => step(1));

  // changement de ville → garde la feuille Paramètres (cityPickerSheet de pages.js)
  $('#xpCity')?.addEventListener('click', () => { location.hash = '#/app/settings'; });
}
