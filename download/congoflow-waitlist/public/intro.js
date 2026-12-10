// CongoFlow Waitlist — pages de présentation (bienvenue / découvrir / pour qui).
// Même système que la page d'attente : langue mémorisée, points interactifs,
// audience anonyme, source conservée pour l'administration.
(function () {
  'use strict';
  var LANGS = ['fr', 'en', 'ln'];
  var lang = 'fr';
  try {
    var u = new URLSearchParams(location.search);
    lang = u.get('lang') || localStorage.getItem('cfwl_lang') || (navigator.language || 'fr').slice(0, 2).toLowerCase();
    if (LANGS.indexOf(lang) < 0) lang = 'fr';
  } catch (e) {}
  var page = document.body.getAttribute('data-page') || '1'; // 1, 2 ou 3
  var T = (INTRO_I18N[lang] || INTRO_I18N.fr)['p' + page] || INTRO_I18N.fr.p1;
  var $ = function (id) { return document.getElementById(id); };

  // ——— Textes : chaque clé du dictionnaire remplit l'élément du même id ———
  function applyTexts() {
    document.documentElement.lang = lang;
    $('title').innerHTML = '';
    $('title').append(T.h1a);
    var em = document.createElement('span'); em.className = 'serif'; em.textContent = T.h1x;
    $('title').append(em, T.h1b);
    Object.keys(T).forEach(function (k) {
      if (k === 'h1a' || k === 'h1x' || k === 'h1b') return;
      var el = $(k);
      if (!el) return;
      if (k === 'back') { el.setAttribute('aria-label', T[k]); return; } // flèche ← : libellé accessible
      el.textContent = T[k];
    });
    document.title = 'CongoFlow';
  }

  // ——— Sélecteur de langue (identique à la page d'attente) ———
  var langsEl = $('langs');
  function renderLangs() {
    langsEl.innerHTML = '';
    LANGS.forEach(function (l) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = l.toUpperCase();
      if (l === 'ln') { var w = document.createElement('span'); w.className = 'warn'; w.title = 'À faire relire par un locuteur natif'; w.textContent = ' ⚠︎'; b.appendChild(w); }
      if (l === lang) b.classList.add('on');
      b.addEventListener('click', function () {
        lang = l; T = (INTRO_I18N[l] || INTRO_I18N.fr)['p' + page] || INTRO_I18N.fr.p1;
        try { localStorage.setItem('cfwl_lang', l); } catch (e) {}
        applyTexts(); renderLangs();
      });
      langsEl.appendChild(b);
    });
  }

  // ——— Progression : le point de la page en cours s'allume ———
  (function steps() {
    var s = document.querySelector('.steps');
    if (!s) return;
    var dots = s.querySelectorAll('span');
    for (var i = 0; i < dots.length; i++) {
      if (i < +page - 1) dots[i].classList.add('done');
      if (i === +page - 1) dots[i].classList.add('on');
    }
  })();

  // ——— Source (utm_source / ref) conservée pour l'inscription ———
  try {
    var q = new URLSearchParams(location.search);
    var s = q.get('utm_source') || q.get('ref');
    if (s) sessionStorage.setItem('cfwl_src', s);
  } catch (e) {}

  // ——— Les liens du parcours gardent les paramètres (?lang=…&utm_source=…) ———
  Array.prototype.forEach.call(document.querySelectorAll('a[data-carry]'), function (a) {
    if (!location.search) return;
    a.href += (a.href.indexOf('?') < 0 ? location.search : location.search.replace('?', '&'));
  });

  // ——— Mesure d'audience sans cookies : une visite par session de navigation ———
  try {
    if (!sessionStorage.getItem('cfwl_intro')) {
      fetch('/api/analytics', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'visit', lang: lang }) }).catch(function () {});
    }
    sessionStorage.setItem('cfwl_intro', '1');
  } catch (e) {}

  // ——— Grille de points interactive (identique à la page d'attente) ———
  function dots() {
    var cv = $('dots');
    if (!cv) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { cv.style.display = 'none'; return; }
    if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) { cv.style.display = 'none'; return; }
    var ctx = cv.getContext('2d');
    var W, H, dots = [], D = 26;
    function resize() {
      W = cv.width = innerWidth; H = cv.height = innerHeight;
      dots = [];
      for (var y = D; y < H; y += D) {
        for (var x = D / 2; x < W; x += D) {
          dots.push({ x: x, y: y, b: 0 });
        }
      }
    }
    resize();
    var raf = null;
    addEventListener('resize', function () { resize(); });
    var px = -999, py = -999;
    addEventListener('pointermove', function (e) { px = e.clientX; py = e.clientY; }, { passive: true });
    addEventListener('pointerleave', function () { px = py = -999; });
    (function draw() {
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < dots.length; i++) {
        var d = dots[i];
        var dist = Math.hypot(d.x - px, d.y - py);
        var target = dist < 110 ? 1 - dist / 110 : 0;
        d.b += (target - d.b) * .12;
        var alpha = .1 + d.b * .55;
        ctx.fillStyle = d.b > .25 ? 'rgba(155,28,40,' + alpha + ')' : 'rgba(14,14,16,' + alpha + ')';
        var r = 1.3 + d.b * 1.3;
        ctx.beginPath(); ctx.arc(d.x, d.y, r, 0, 6.2832); ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    })();
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) cancelAnimationFrame(raf);
      else raf = requestAnimationFrame(draw);
    });
  }

  // ——— Init ———
  applyTexts();
  renderLangs();
  dots();
})();
