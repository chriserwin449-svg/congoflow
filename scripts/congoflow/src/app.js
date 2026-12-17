// CongoFlow — App shell : routeur, en-tête, dock de navigation, états globaux, PWA
import { t, tx, state, save, load, detectLang, ensureDemoEvents, setLang, avatarHTML, CITIES, icon } from './core.js';
import { renderLanding, LOGO_RED, legalPage } from './landing.js';
import { renderAuth, renderOnboarding } from './auth.js';
import { renderFeed, renderEventPage, ILLU } from './feed.js';
import { renderExplore } from './explore.js';
import { renderPublish } from './publish.js';
import { renderMine, renderActivity, renderProfile, renderLangPicker, cityPickerSheet, settingsPage } from './pages.js';
import { renderNearby } from './nearby.js';
import { renderSearch, renderTag } from './search.js';

const $app = () => document.getElementById('app');
let cleanupFn = null;

function nav(view, arg) {
  const map = { feed: '#/app/feed', mine: '#/app/mine', publish: '#/app/publish', activity: '#/app/activity', profile: '#/app/profile', settings: '#/app/settings', onboarding: '#/onboarding' };
  if (view === 'activity' && arg === 'messages') { location.hash = '#/app/activity'; sessionStorage.setItem('cf_tab', 'msg'); }
  else if (view === 'publish' && arg) location.hash = '#/app/publish/' + arg;
  else location.hash = map[view] || '#/app/feed';
}


// ——— Barrière d'erreur : une page qui plante n'efface plus l'écran ———
function errorBoundaryUI(err) {
  return `
  <div class="state-box card eb-box" role="alert">
    <div class="eb-illu">${icon('warn', 34)}</div>
    <h2 class="t-h3">${t('states.errorTitle')}</h2>
    <p class="t-body">${t('states.errorText')}</p>
    <p class="t-small eb-detail" id="ebDetail">${(err && err.message || String(err)).slice(0, 140)}</p>
    <button class="btn btn-primary mt-16" id="ebRetry">${icon('undo', 16)} ${t('states.errorRetry')}</button>
  </div>`;
}

export function router() {
  if (cleanupFn) { try { cleanupFn(); } catch (e) {} cleanupFn = null; }
  const hash = location.hash || '#/';
  const app = $app();
  window.scrollTo(0, 0);
  const s = state();

  // ——— Ancres internes de la landing (Fonctionnalités / FAQ) ———
  if (hash.startsWith('#/') === false && hash.length > 1) {
    const targetId = hash.slice(1); // features | faq | hero…
    const isLanding = !!document.querySelector('#landing');
    if (!isLanding) { cleanupFn = renderLanding(app, { nav }); }
    requestAnimationFrame(() => {
      const el = document.getElementById(targetId);
      if (el) {
        const y = el.getBoundingClientRect().top + window.scrollY - 84;
        window.scrollTo({ top: Math.max(0, y), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      }
    });
    return;
  }

  // ——— Routes publiques ———
  if (hash === '#/' || hash === '') {
    cleanupFn = renderLanding(app, { nav });
    afterRender('landing');
    return;
  }
  if (hash.startsWith('#/legal/')) {
    const kind = hash.split('/')[2];
    app.innerHTML = legalPage(kind);
    afterRender('legal');
    return;
  }
  if (hash.startsWith('#/auth')) {
    if (s.user) return nav('feed');
    cleanupFn = renderAuth(app, nav);
    afterRender('auth');
    return;
  }
  if (hash.startsWith('#/onboarding')) {
    if (!s.user) return location.hash = '#/auth';
    renderOnboarding(app, nav);
    afterRender('onboarding');
    return;
  }

  // ——— App (connexion requise) ———
  if (hash.startsWith('#/app') || hash.startsWith('#/tag/') || hash.startsWith('#/ev/') || hash.startsWith('#/u/')) {
    if (!s.user) return location.hash = '#/auth';
    const sub = hash.startsWith('#/tag/') ? '/tag/' + hash.split('/')[2]
      : hash.startsWith('#/ev/') ? '/ev/' + hash.split('/')[2]
      : hash.startsWith('#/u/') ? '/u/' + hash.split('/')[2]
      : (hash.replace('#/app', '') || '/feed');
    const parts = sub.split('/').filter(Boolean);
    const view = parts[0] || 'feed';

    let inner = null, title = '';
    const main = document.createElement('div');
    main.className = 'app-main';
    app.innerHTML = '';
    app.appendChild(main);

    switch (view) {
      case 'feed': inner = () => renderExplore(main, nav); title = t('nav.home'); break; // V2 : Explore (ex-Accueil)
      case 'swipe': inner = () => renderFeed(main, nav); title = t('nav.home'); break; // fil à swiper infini
      case 'mine': inner = () => renderMine(main, nav); title = t('nav.mine'); break;
      case 'map': inner = () => renderNearby(main, nav); title = t('nav.nearby'); break;
      case 'publish': inner = () => renderPublish(main, nav, parts[1]); title = t('nav.publish'); break;
      case 'activity': inner = () => renderActivity(main, nav, sessionStorage.getItem('cf_tab') === 'msg' ? 'msg' : 'notif'); sessionStorage.removeItem('cf_tab'); break;
      case 'profile': inner = () => renderProfile(main, nav); title = t('nav.profile'); break;
      case 'settings': inner = () => settingsPage(main, nav); title = t('settings.title'); break;
      case 'search': inner = () => renderSearch(main, nav); title = t('common.search'); break;
      case 'tag': inner = () => renderTag(main, nav, parts[1] || ''); break;
      case 'ev': inner = () => { renderEventPage(main, nav, parts[1] || ''); }; break;
      case 'u': inner = () => { renderProfile(main, nav, parts[1] || ''); }; break;
      default:
        app.innerHTML = `
        <div class="notfound">
          <div class="state-illu card-drop">${ILLU.notfound()}</div>
          <h1 class="t-h2">${t('states.pageNotFound')}</h1>
          <p class="t-body">${t('states.pageNotFoundText')}</p>
          <button class="btn btn-primary mt-16" onclick="location.hash='#/'">${t('states.backHome')}</button>
        </div>`;
        afterRender('404');
        return;
    }
    // Barrière d'erreur : une exception dans une page n'efface plus tout l'écran
    try {
      cleanupFn = inner();
    } catch (err) {
      console.error('[CongoFlow] render error:', err);
      try { console.warn('[CongoFlow] état (résumé) :', { user: !!(state().user), notifs: (state().notifs || []).length, convs: (state().convs || []).length, stories: (state().stories || []).length }); } catch (e2) {}
      main.innerHTML = errorBoundaryUI(err);
      main.querySelector('#ebRetry').addEventListener('click', (e) => { e.preventDefault(); router(); });
      renderShell(title);
      return;
    }
    renderShell(title);
    return;
  }

  // ——— 404 ———
  app.innerHTML = `
  <div class="notfound">
    <div class="state-illu card-drop">${ILLU.notfound()}</div>
    <h1 class="t-h2">${t('states.pageNotFound')}</h1>
    <p class="t-body">${t('states.pageNotFoundText')}</p>
    <button class="btn btn-primary mt-16" onclick="location.hash='#/'">${t('states.backHome')}</button>
  </div>`;
  afterRender('404');
}

// ——— En-tête + dock de navigation ———
function renderShell() {
  const s = state();
  const old = document.getElementById('appHeader'), oldb = document.getElementById('appNav');
  old?.remove(); oldb?.remove();

  // En-tête : logo | recherche (centre, desktop) | langue + avatar
  // (le changement de ville reste dans Paramètres → Changer de ville)
  const header = document.createElement('header');
  header.className = 'app-header';
  header.id = 'appHeader';
  header.innerHTML = `
    <a href="#/app/feed" class="ah-logo" aria-label="CongoFlow">${LOGO_RED}</a>
    <button class="ah-search" id="ahSearch" aria-label="${t('common.search')}">
      ${icon('search', 16)}
      <span>${t('nav.searchPlaceholder')}</span>
    </button>
    <div class="flex ai-c gap-8" style="margin-left:auto">
      <div class="lang-menu" id="langApp"></div>
      <a href="#/app/profile" class="ah-me" aria-label="${t('nav.profile')}">${avatarHTML(s.user)}</a>
    </div>`;
  document.body.prepend(header);

  // Dock flottant à 5 cellules-orbes SÉPARÉES
  const bar = document.createElement('nav');
  bar.className = 'app-dock';
  bar.id = 'appNav';
  bar.setAttribute('aria-label', t('common.appName'));
  const cur = ((location.hash.startsWith('#/tag/') ? 'search' : location.hash.startsWith('#/ev/') ? 'feed' : location.hash.startsWith('#/u/') ? 'profile' : (location.hash.replace('#/app', '') || '/feed')).split('/')[1]) || 'feed';
  const items = [
    ['feed', t('nav.home'), 'home'],
    ['map', t('nav.nearby'), 'pin'],
    ['__add', t('nav.publish'), 'plus'],
    ['activity', t('nav.activity'), 'bell'],
    ['profile', t('nav.profile'), 'user'],
  ];
  bar.innerHTML = `<span class="dock-bubble" id="dockBubble" aria-hidden="true"></span>` + items.map(([id, label, ic]) => {
    if (id === '__add') return `<a href="#/app/publish" class="dock-cell dock-add" aria-label="${t('nav.publish')}" data-tip="${label}">${icon(ic, 26)}</a>`;
    const on = cur === id || (id === 'feed' && cur === 'ev');
    return `<a href="#/app/${id}" class="dock-cell ${on ? 'on' : ''}" aria-current="${on ? 'page' : 'false'}" data-tip="${label}" data-dock="${id}">
      ${icon(ic, 24, 'dock-ic')}
      <span class="dock-label" aria-hidden="true">${label}</span>
      ${id === 'activity' && (s.notifs || []).some(n => !n.read) ? '<span class="notif-dot dock-dot"></span>' : ''}
    </a>`;
  }).join('');
  // bulle rouge : se place sur la cellule active (glisse au changement de route)
  const placeBubble = () => {
    const bub = bar.querySelector('#dockBubble'), cell = bar.querySelector('.dock-cell.on');
    if (!bub) return;
    if (!cell) { bub.style.opacity = '0'; return; }
    const b = bar.getBoundingClientRect(), c = cell.getBoundingClientRect();
    bub.style.width = c.width + 'px'; bub.style.height = c.height + 'px';
    bub.style.transform = `translate(${c.left - b.left}px, ${c.top - b.top}px)`;
    bub.style.opacity = '1';
  };
  requestAnimationFrame(placeBubble);
  bar.__placeBubble = placeBubble;
  document.body.appendChild(bar);

  // la bulle suit la cellule active quand le dock est re-rendu
  if (bar.__placeBubble) requestAnimationFrame(bar.__placeBubble);

  // Pastille notification qui pulse une fois à l'arrivée
  const dot = bar.querySelector('.dock-dot');
  if (dot) { dot.classList.add('pulse'); setTimeout(() => dot.classList.remove('pulse'), 950); }

  // Recherche centrale → page recherche
  header.querySelector('#ahSearch').addEventListener('click', () => { location.hash = '#/app/search'; });

  renderLangPicker(header.querySelector('#langApp'), () => router());

  // Le dock se réduit au scroll vers le bas, revient en remontant
  let lastY = window.scrollY;
  const onScroll = () => {
    const y = window.scrollY;
    if (y > lastY + 14 && y > 220) bar.classList.add('slim');
    else if (y < lastY - 14) bar.classList.remove('slim');
    lastY = y;
  };
  addEventListener('scroll', onScroll, { passive: true });
  const prevCleanup = cleanupFn;
  cleanupFn = () => { try { prevCleanup?.(); } catch (e) {} removeEventListener('scroll', onScroll); };
}

// ————— Après chaque rendu : retirer le shell app —————
function afterRender(kind) {
  document.getElementById('appHeader')?.remove();
  document.getElementById('appNav')?.remove();
}

// ————— Toast global —————
let toastT;
window.toast = function (msg, type = '') {
  let el = document.getElementById('cfToast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'cfToast'; el.className = 'toast'; el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.className = 'toast show ' + type;
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.remove('show'), 2600);
};

// ————— Fond : grille de points interactive — UNIQUEMENT sur la landing (zone hero) —————
function initDots() {
  const cv = document.createElement('canvas');
  cv.className = 'dots-bg';
  cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');
  let W, H, dots = [], mouse = { x: -999, y: -999 };
  const GAP = 26, R = 1.4;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const heroEl = () => document.querySelector('#hero');

  function resize() {
    const hero = heroEl();
    if (!hero) { cv.style.display = 'none'; return; }
    cv.style.display = '';
    const r = hero.getBoundingClientRect();
    W = cv.width = Math.ceil(r.width);
    H = cv.height = Math.ceil(Math.max(r.height, window.innerHeight * .9));
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    dots = [];
    for (let y = GAP / 2; y < H; y += GAP) for (let x = GAP / 2; x < W; x += GAP) dots.push({ x, y });
  }
  function place() {
    const hero = heroEl();
    if (!hero) return;
    const r = hero.getBoundingClientRect();
    cv.style.position = 'absolute';
    cv.style.left = Math.round(r.left + window.scrollX) + 'px';
    cv.style.top = Math.round(r.top + window.scrollY) + 'px';
    cv.style.zIndex = '0';
  }
  let rafOn = true;
  function draw() {
    if (!heroEl()) { rafOn = false; return; }
    ctx.clearRect(0, 0, W, H);
    const hot = !reduce;
    for (const d of dots) {
      let r = R, c = '218,213,204';
      if (hot) {
        const dist = Math.hypot(d.x - mouse.x, d.y - mouse.y);
        if (dist < 130) {
          const k = 1 - dist / 130;
          r = R + k * 1.7; c = '155,28,40';
          ctx.globalAlpha = .18 + k * .55;
        } else { ctx.globalAlpha = 1; }
      }
      ctx.fillStyle = `rgba(${c},1)`;
      ctx.beginPath(); ctx.arc(d.x, d.y, r, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    }
    requestAnimationFrame(draw);
  }
  const watch = () => { place(); resize(); };
  addEventListener('resize', watch, { passive: true });
  addEventListener('hashchange', () => setTimeout(watch, 60));
  addEventListener('scroll', () => place(), { passive: true });
  addEventListener('pointermove', e => {
    const cvr = cv.getBoundingClientRect();
    mouse.x = e.clientX - cvr.left; mouse.y = e.clientY - cvr.top;
  }, { passive: true });
  addEventListener('pointerleave', () => { mouse.x = -999; mouse.y = -999; });
  watch();
  draw();
  setInterval(() => { if (heroEl() && !rafOn) { rafOn = true; watch(); draw(); } }, 800);
}

// ————— Bandeau réseau —————
function initNetwork() {
  const el = document.createElement('div');
  el.className = 'netbanner';
  el.setAttribute('role', 'status');
  el.innerHTML = `<span class="nb-dot"></span><span id="nbTxt"></span>`;
  document.body.appendChild(el);
  const show = (off) => {
    el.classList.toggle('show', off);
    el.classList.toggle('ok', !off);
    el.querySelector('.nb-dot').style.background = off ? '' : 'var(--bg)';
    el.querySelector('#nbTxt').textContent = off ? t('states.offlineTitle') : t('states.backOnline');
    if (!off) setTimeout(() => el.classList.remove('show'), 2600);
  };
  addEventListener('offline', () => show(true));
  addEventListener('online', () => show(false));
  if (!navigator.onLine) setTimeout(() => show(true), 800);
}

// ————— PWA : manifeste inline + bouton installer —————
function initPWA() {
  const manifest = {
    name: 'CongoFlow', short_name: 'CongoFlow', start_url: '.', display: 'standalone',
    background_color: '#F7F4EF', theme_color: '#9B1C28', lang: 'fr',
    description: 'Les événements du Congo, au même endroit.',
    icons: [{ src: CF_IMG['icon-192'] || '', sizes: '192x192', type: 'image/png' }, { src: CF_IMG['icon-512'] || '', sizes: '512x512', type: 'image/png' }]
  };
  const link = document.createElement('link');
  link.rel = 'manifest';
  link.href = URL.createObjectURL(new Blob([JSON.stringify(manifest)], { type: 'application/json' }));
  document.head.appendChild(link);

  let tip = document.createElement('div');
  tip.className = 'pwa-tip hidden';
  document.body.appendChild(tip);

  let deferred = null;
  addEventListener('beforeinstallprompt', e => {
    e.preventDefault(); deferred = e;
    tip.classList.remove('hidden');
    tip.innerHTML = `<div class="install-tip">
      <span class="so-ico" style="background:var(--red)">${icon('download', 18)}</span>
      <div style="flex:1"><strong class="small">${t('pwa.installTitle')}</strong><br><span class="t-small">${t('pwa.installText')}</span></div>
      <button class="btn btn-primary btn-sm" id="pwaYes">${t('pwa.installBtn')}</button>
      <button class="icon-btn" id="pwaNo" aria-label="${t('pwa.later')}">${icon('close', 16)}</button>
    </div>`;
    tip.querySelector('#pwaYes').addEventListener('click', async () => { deferred?.prompt(); deferred = null; tip.classList.add('hidden'); });
    tip.querySelector('#pwaNo').addEventListener('click', () => tip.classList.add('hidden'));
  });
}

// ————— Démarrage —————
export function boot() {
  load();
  detectLang();
  document.documentElement.lang = state().lang;
  ensureDemoEvents();

  // splash : logo en fondu avec pulsation douce
  const splash = document.createElement('div');
  splash.id = 'splash';
  splash.innerHTML = `<div class="splash-logo">${LOGO_RED.replace('width="150" height="24"', 'width="220" height="34"')}</div>`;
  document.body.appendChild(splash);
  setTimeout(() => splash.classList.add('hide'), 700);
  setTimeout(() => splash.remove(), 1250);

  initDots();
  initNetwork();
  initPWA();
  addEventListener('hashchange', router);
  router();
}
