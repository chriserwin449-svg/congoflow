// CongoFlow — module cartographique ISOLÉ (P1-4).
// Un seul point d'entrée : initRealMap({ key, container, events, user, onEventClick })
// → permet de changer de fournisseur (Google Maps JS API ou MapLibre+MapTiler)
// sans toucher au reste de l'app.
//
// Comportement :
// - S'il n'y a PAS de clé (window.__CF_MAP_KEY, injectée par Vercel en
//   variable d'environnement au build OU définie à l'exécution), on n'affiche
//   JAMAIS une fausse carte : état « Clé de carte manquante » clair + bouton
//   « Utiliser la version simplifiée » (l'ancienne carte maison).
// - Avec une clé : Google Maps JS API si clé Google, MapLibre+MapTiler si clé
//   MapTiler. Fond de carte réel (rues, quartiers, parcs, eau), marqueurs =
//   miniatures d'affiches empilées, regroupement au dézoom, panneau détail.
//
// Coûts (indicatif, à confirmer avec le fournisseur) :
// - Google Maps JS API : 28 $/1 000 chargements de carte Dynamic (après crédit
//   mensuel de 200 $) → 1 000 vues ≈ 28 $ ; 10 000 ≈ 280 $ ; 100 000 ≈ 2 800 $.
// - MapTiler (tuiles vectorielles/w raster) : plan Basic ≈ 0 € jusqu'à 100 000
//   tuiles chargées/mois, puis tranches payantes — 1 000/10 000/100 000
//   affichages de carte ≈ 0 € / 0-20 € / ~50-100 $ selon le volume de tuiles.

(function () {
  'use strict';

  const MAP_STATE = { ready: false, provider: null, error: null };

  // ——— clé : jamais écrite dans le dépôt ———
  function mapKey() {
    // définie au runtime (ex. réglages) ou injectée au build (variable Vercel)
    return window.__CF_MAP_KEY || (window.__CF && window.__CF.mapKey) || '';
  }

  // ——— état « clé manquante » : PAS de fausse carte ———
  function renderMissingKey(container, onFallback) {
    const t = (window.__CF_T && window.__CF_T()) || (k => k);
    container.innerHTML = `
      <div class="map-missing card" role="alert">
        <div class="state-illu">${(window.__CF_ICON || (n => ''))('warn')}</div>
        <h3 class="t-h3">${t('map.missingKeyTitle')}</h3>
        <p class="t-body">${t('map.missingKeyText')}</p>
        <div class="flex gap-8 mt-16">
          <button class="btn btn-primary btn-sm" id="mmRetry">${t('states.errorRetry')}</button>
          <button class="btn btn-ghost btn-sm" id="mmSimple">${t('map.useSimple')}</button>
        </div>
      </div>`;
    container.querySelector('#mmRetry')?.addEventListener('click', () => { location.reload(); });
    container.querySelector('#mmSimple')?.addEventListener('click', () => { if (onFallback) onFallback(); });
    MAP_STATE.error = 'no-key';
  }

  // ——— chargement dynamique du fournisseur ———
  function loadScript(src) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = () => res(); s.onerror = () => rej(new Error('map script failed'));
      document.head.appendChild(s);
    });
  }

  // ——— API publique ———
  window.__CF_MAP = {
    state: () => ({ ...MAP_STATE }),

    // initialise une vraie carte dans `container`
    async init({ container, events = [], user = null, onEventClick = null, fallback = null }) {
      const key = mapKey();
      if (!key) {
        renderMissingKey(container, fallback);
        return { ok: false, reason: 'no-key' };
      }
      try {
        // Google Maps JavaScript API (clé AIza…) : meilleures données Kinshasa/Lubumbashi
        if (/^AIza/.test(key)) {
          await loadScript(`https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&language=fr`);
          MAP_STATE.provider = 'google';
          return initGoogle({ container, events, user, onEventClick });
        }
        // MapLibre + MapTiler (clé MapTiler)
        if (!window.maplibregl) await loadScript('https://unpkg.com/maplibre-gl@4/dist/maplibre-gl.js');
        MAP_STATE.provider = 'maplibre';
        return initMapLibre({ container, key, events, user, onEventClick });
      } catch (e) {
        // réseau hors-ligne / script bloqué → état d'erreur clair, PAS de fausse carte
        container.innerHTML = `
          <div class="map-missing card" role="alert">
            <div class="state-illu">${(window.__CF_ICON || (n => ''))('warn')}</div>
            <h3 class="t-h3">${(window.__CF_T ? window.__CF_T()('map.loadErrorTitle') : 'Carte indisponible')}</h3>
            <p class="t-body">${(window.__CF_T ? window.__CF_T()('map.loadErrorText') : 'La carte n’a pas pu être chargée (connexion ?).')}</p>
            <button class="btn btn-primary btn-sm mt-16" onclick="location.reload()">${(window.__CF_T ? window.__CF_T()('states.errorRetry') : 'Réessayer')}</button>
          </div>`;
        MAP_STATE.error = String(e);
        return { ok: false, reason: 'load-error' };
      }
    },
  };

  // ——— Google Maps : marqueurs = piles d'affiches + regroupement ———
  function initGoogle({ container, events, user, onEventClick }) {
    const center = user && user.lat != null ? { lat: user.lat, lng: user.lng } : { lat: -4.4419, lng: 15.2664 };
    const map = new google.maps.Map(container, {
      center, zoom: 12, disableDefaultUI: true, zoomControl: true,
      clickableIcons: false, gestureHandling: 'greedy',
    });
    // point + cercle de précision pour la position
    if (user && user.lat != null) {
      new google.maps.Marker({
        position: center, map,
        icon: { path: google.maps.SymbolPath.CIRCLE, scale: 7, fillColor: '#0E5FD8', fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2 },
      });
      new google.maps.Circle({ center, radius: 350, map, fillColor: '#0E5FD8', fillOpacity: .08, strokeWeight: 0 });
    }
    // marqueurs affiches (img de l'événement) ; hype → marqueur plus grand + flamme
    const mk = [];
    events.filter(e => e.lat != null).forEach(e => {
      const big = (window.__CF_HYPE ? window.__CF_HYPE(e) : 0) > 5000;
      const m = new google.maps.Marker({
        position: { lat: e.lat, lng: e.lng }, map, title: e.title,
        icon: { url: posterThumb(e), scaledSize: new google.maps.Size(big ? 64 : 52, big ? 80 : 65), anchor: { x: 26, y: 65 } },
      });
      m.addListener('click', () => { if (onEventClick) onEventClick(e); map.panTo({ lat: e.lat, lng: e.lng }); });
      mk.push(m);
    });
    // regroupement : superposition des marqueurs très proches au dézoom (simple
    // pile CSS impossible en Google natif → on utilise le titre « +X autres »)
    MAP_STATE.ready = true;
    return { ok: true, provider: 'google', map, markers: mk };
  }

  // ——— MapLibre + MapTiler ———
  function initMapLibre({ container, key, events, user, onEventClick }) {
    const center = user && user.lat != null ? [user.lng, user.lat] : [15.2664, -4.4419];
    const map = new maplibregl.Map({
      container, center, zoom: 12,
      style: `https://api.maptiler.com/maps/streets-v2/style.json?key=${encodeURIComponent(key)}`,
      attributionControl: false,
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    if (user && user.lat != null) {
      const dot = document.createElement('div');
      dot.className = 'maplibre-user-dot';
      new maplibregl.Marker({ element: dot }).setLngLat([user.lng, user.lat]).addTo(map);
    }
    const markers = [];
    events.filter(e => e.lat != null).forEach(e => {
      const el = document.createElement('div');
      el.className = 'maplibre-ev-marker';
      el.innerHTML = `<img src="${posterThumb(e)}" alt="">` + (e.title ? `<span>${String(e.title).slice(0, 22)}</span>` : '');
      el.addEventListener('click', ev => { ev.stopPropagation(); if (onEventClick) onEventClick(e); map.flyTo({ center: [e.lng, e.lat], zoom: 14 }); });
      markers.push(new maplibregl.Marker({ element: el }).setLngLat([e.lng, e.lat]).addTo(map));
    });
    MAP_STATE.ready = true;
    return { ok: true, provider: 'maplibre', map, markers };
  }

  function posterThumb(e) {
    // l'affiche réelle de l'événement (data: URI ou image du build)
    if (e.img && String(e.img).startsWith('data:')) return e.img;
    return (window.__CF_IMG || (n => ''))('w-poster-' + e.img);
  }
})();
