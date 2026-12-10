// CongoFlow Waitlist — logique de la page (simple) :
// textes i18n, points d'arrière-plan, validation, envoi avec reprises, remerciement.
(function () {
  'use strict';
  var STR = (typeof I18N !== 'undefined') ? I18N : {};
  var LANGS = ['fr', 'en', 'ln'];
  var lang = 'fr';
  try {
    var u = new URLSearchParams(location.search);
    lang = u.get('lang') || localStorage.getItem('cfwl_lang') || (navigator.language || 'fr').slice(0, 2).toLowerCase();
    if (LANGS.indexOf(lang) < 0) lang = 'fr';
  } catch (e) {}
  var T = STR[lang] || STR.fr;
  var $ = function (id) { return document.getElementById(id); };

  // ——— Textes ———
  function applyTexts() {
    document.documentElement.lang = lang;
    $('eta').textContent = T.eta;
    $('title').innerHTML = '';
    $('title').append(T.titleA + ' ');
    var b = document.createElement('span'); b.textContent = T.titleB + ' ';
    var em = document.createElement('span'); em.className = 'serif'; em.textContent = T.titleAccent + ' ';
    var c = document.createElement('span'); c.textContent = T.titleC;
    $('title').append(b, em, c);
    $('subtitle').textContent = T.subtitle;
    $('nameLabel').textContent = T.nameLabel;
    $('name').placeholder = T.namePh;
    $('emailLabel').textContent = T.emailLabel;
    $('email').placeholder = T.emailPh;
    $('whatsappLabel').textContent = T.whatsappLabel;
    $('whatsapp').placeholder = T.whatsappPh;
    $('ctaLabel').textContent = T.cta;
    $('privacyNote').innerHTML = '';
    $('privacyNote').append(T.privacyNote + ' ');
    var a = document.createElement('a'); a.href = '/privacy.html'; a.target = '_blank'; a.rel = 'noopener'; a.textContent = T.privacy;
    $('privacyNote').append(a);
    $('privacyLink').textContent = T.privacy;
    $('adminLink').textContent = T.admin;
    document.title = T.titleA + ' ' + T.titleB + ' ' + T.titleAccent + ' ' + T.titleC;
  }

  // ——— Sélecteur de langue ———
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
        lang = l; T = STR[l] || STR.fr;
        try { localStorage.setItem('cfwl_lang', l); } catch (e) {}
        applyTexts(); renderLangs();
      });
      langsEl.appendChild(b);
    });
  }

  // ——— Validation navigateur (le serveur revalide tout) ———
  function setErr(id, msg) {
    var el = $(id); if (!el) return;
    el.textContent = msg || '';
    var field = $(id.replace('err-', ''));
    if (field) { field.classList.toggle('invalid', !!msg); if (msg) field.focus({ preventScroll: true }); }
  }
  function validEmailLocal(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()); }
  function validPhoneLocal(v) { return v.replace(/[^0-9]/g, '').length >= 8; }

  function validateAll() {
    var ok = true;
    if ($('name').value.trim().length < 2) { setErr('err-name', T.errors.nameRequired); ok = false; } else setErr('err-name');
    if (!validEmailLocal($('email').value)) { setErr('err-email', T.errors.emailInvalid); ok = false; } else setErr('err-email');
    if (!validPhoneLocal($('whatsapp').value)) { setErr('err-whatsapp', T.errors.phoneInvalid); ok = false; } else setErr('err-whatsapp');
    return ok;
  }

  // ——— Source (utm_source / ref) ———
  function getSource() {
    try {
      var u = new URL(location.href);
      var s = u.searchParams.get('utm_source') || u.searchParams.get('ref');
      if (s) { sessionStorage.setItem('cfwl_src', s); }
      else s = sessionStorage.getItem('cfwl_src');
      return (s || 'direct').replace(/[^a-zA-Z0-9_.:-]/g, '').slice(0, 60) || 'direct';
    } catch (e) { return 'direct'; }
  }

  // identifiant appareil anonyme (rate-limit serveur), pas un traceur
  function deviceId() {
    try {
      var d = sessionStorage.getItem('cfwl_dev');
      if (!d) { d = Math.random().toString(36).slice(2, 12); sessionStorage.setItem('cfwl_dev', d); }
      return d;
    } catch (e) { return ''; }
  }

  // ——— Envoi avec reprises automatiques (3 essais, délai croissant) ———
  // Pendant l'envoi, le bouton devient une barre de progression rouge 0 → 100 %
  // (animation pour l'utilisateur : les 100 % n'arrivent qu'au succès réel).
  var sending = false;
  var prog = { raf: null, pct: 0, running: false };
  function progRender() {
    var btn = $('cta');
    var fill = btn.querySelector('.pb-fill'), pct = btn.querySelector('.pb-pct');
    if (fill) fill.style.width = Math.min(prog.pct, 100).toFixed(1) + '%';
    if (pct) pct.textContent = Math.floor(Math.min(prog.pct, 100)) + '%';
  }
  function progEase(t) { return 1 - Math.pow(1 - t, 3); }
  function progAnimate(to, dur) {
    cancelAnimationFrame(prog.raf);
    var from = prog.pct, t0 = performance.now();
    (function step(now) {
      if (!prog.running) return;
      var t = Math.min((now - t0) / dur, 1);
      prog.pct = from + (to - from) * progEase(t);
      progRender();
      if (t < 1) prog.raf = requestAnimationFrame(step);
    })(t0);
  }
  function startProgress() {
    sending = true;
    var btn = $('cta');
    btn.disabled = true;
    btn.classList.add('progressing');
    btn.setAttribute('aria-label', T.saving);
    btn.innerHTML = '<span class="pb-track"><span class="pb-fill"></span></span><span class="pb-pct">0%</span>';
    prog.pct = 0; prog.running = true; progRender();
    // montée douce vers 90 % pendant l'envoi réel…
    progAnimate(90, 1900);
    return {
      // …100 % réservé au succès confirmé par le serveur
      complete: function () { progAnimate(100, 400); },
      reset: function () {
        prog.running = false; cancelAnimationFrame(prog.raf);
        sending = false;
        var btn = $('cta');
        btn.classList.remove('progressing'); btn.disabled = false;
        btn.innerHTML = '<span id="ctaLabel">' + T.cta + '</span>';
      }
    };
  }

  function showError(msg) {
    var el = $('err-global');
    if (!el) {
      el = document.createElement('p'); el.id = 'err-global';
      el.className = 'form-err'; el.style.textAlign = 'center';
      $('cta').after(el);
    }
    el.textContent = msg || '';
  }

  async function submitForm(ev) {
    ev.preventDefault();
    if (sending) return;
    if (!validateAll()) return;

    var payload = {
      name: $('name').value.trim(),
      email: $('email').value.trim(),
      whatsapp: $('whatsapp').value.trim(),   // indicatif +243 ajouté côté serveur si absent
      lang: lang,
      source: getSource(),
      device: deviceId(),
      website: $('form').querySelector('[name=website]').value, // honeypot
    };

    var progress = startProgress();
    $('slowNote').classList.remove('show');
    var slowTimer = setTimeout(function () { $('slowNote').textContent = T.errors.slow; $('slowNote').classList.add('show'); }, 4000);

    var delays = [800, 1600, 3200];
    for (var attempt = 0; attempt <= 3; attempt++) {
      try {
        if (!navigator.onLine) throw { offline: true };
        var r = await fetch('/api/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        clearTimeout(slowTimer);
        $('slowNote').classList.remove('show');
        var data = {};
        try { data = await r.json(); } catch (e) {}
        if (r.status === 200 && data.ok) { finishProgress(progress); return; }
        if (r.status === 429) { progress.reset(); showError(T.errors.tooFast); return; }
        if (data && data.error) {
          var map = { nameRequired: 'err-name', emailInvalid: 'err-email', phoneInvalid: 'err-whatsapp' };
          var key = data.error;
          progress.reset();
          if (map[key]) setErr(map[key], T.errors[key]);
          else showError(T.errors[key] || T.errors.failed);
          return;
        }
        throw new Error('http ' + r.status);
      } catch (e) {
        if (e && e.offline) { $('slowNote').textContent = T.errors.offline; $('slowNote').classList.add('show'); }
        if (attempt === 3) break;
        await new Promise(function (res) { setTimeout(res, delays[attempt] || 3200); });
      }
    }
    clearTimeout(slowTimer);
    $('slowNote').classList.remove('show');
    // échec définitif : la barre redescend, les données saisies RESTENT dans le formulaire
    progress.reset();
    showError(T.errors.failed);
  }

  // la barre finit de se remplir (100 %), PUIS le message personnalisé arrive
  function finishProgress(progress) {
    progress.complete();
    setTimeout(showThanks, 560);
  }

  // ——— Remerciement personnalisé ———
  function showThanks() {
    var first = $('name').value.trim().split(/\s+/)[0] || '';
    $('thanksTitle').innerHTML = '';
    $('thanksTitle').append(T.thanks.titleBefore);
    var nm = document.createElement('span'); nm.className = 'name'; nm.textContent = first;
    $('thanksTitle').append(nm, T.thanks.titleAfter);
    $('thanksText').textContent = T.thanks.text;
    $('thanksLine2').textContent = T.thanks.line2;
    $('form').style.display = 'none';
    $('thanks').classList.add('show');
    try { sessionStorage.removeItem('cfwl_dev'); } catch (e) {}
  }

  $('form').addEventListener('submit', submitForm);

  // ——— Mesure d'audience sans cookies (visite / début / succès) ———
  function track(kind) {
    try {
      fetch('/api/analytics', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: kind, lang: lang }) }).catch(function () {});
    } catch (e) {}
  }
  // visite comptée une seule fois : les pages de présentation l'ont déjà
  // enregistrée quand le visiteur vient de faire le parcours d'accueil.
  var seenIntro = false;
  try { seenIntro = !!sessionStorage.getItem('cfwl_intro'); } catch (e) {}
  if (!seenIntro) track('visit');
  var trackedStart = false;
  $('form').addEventListener('input', function () {
    if (!trackedStart) { trackedStart = true; track('start'); }
  });

  // ——— Grille de points interactive (seule animation d'ambiance) ———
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

  addEventListener('offline', function () { $('slowNote').textContent = T.errors.offline; $('slowNote').classList.add('show'); });
  addEventListener('online', function () { $('slowNote').classList.remove('show'); });

  window.__cfwl = { submit: submitForm };
})();
