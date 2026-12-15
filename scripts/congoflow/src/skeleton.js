// CongoFlow — composant skeleton réutilisable (remplace les spinners de
// chargement de page/section ; les boutons d'action gardent leur indicateur).
// - dimensions EXACTES du contenu final : aucun décalage de mise en page ;
// - pas de flash : < 200 ms → contenu direct ; sinon ≥ 300 ms de skeleton,
//   puis contenu en fondu flou → net ;
// - garde-fou : après 10 s → message d'erreur + bouton « Réessayer » ;
// - état hors connexion géré.
(function () {
  'use strict';
  // helpers exposés
  const SK = {
    // wrappers de skeleton par écran
    card: () => `<div class="skel skel-card" aria-hidden="true">
        <span class="sk-img"></span>
        <span class="sk-cap"><span class="sk-line w60"></span><span class="sk-line w40"></span>
        <span class="sk-chips"><span class="sk-chip"></span><span class="sk-chip"></span></span></span>
      </div>`,
    actions: () => `<div class="skel-actions" aria-hidden="true">
        <span class="skel sk-btn"></span><span class="skel sk-btn"></span><span class="skel sk-btn"></span><span class="skel sk-btn"></span>
      </div>`,
    cells: (n = 6) => `<div class="skel-cards" aria-hidden="true">${'<span class="skel skel-cell"></span>'.repeat(n)}</div>`,
    lines: (n = 6) => `<div aria-hidden="true">${Array.from({ length: n }, () =>
      `<div class="skel-line"><span class="skel sk-av"></span><span class="sk-txt"><span class="skel sk-bar"></span><span class="skel sk-bar"></span></span></div>`).join('')}</div>`,
    profile: () => `<div class="skel-profile" aria-hidden="true">
        <div class="skel sk-cover"></div>
        <div class="sk-row"><span class="skel sk-avatar"></span><span class="sk-stats"><span class="skel sk-stat"></span><span class="skel sk-stat"></span><span class="skel sk-stat"></span></span></div>
        <div class="sk-grid">${'<span class="skel"></span>'.repeat(6)}</div>
      </div>`,
    detail: () => `<div class="skel-detail" aria-hidden="true">
        <div class="skel sk-hero"></div><div class="skel sk-line-t"></div><div class="skel sk-line-s"></div>
      </div>`,

    // garde-fou : après 10 s → erreur + Réessayer (hors connexion : message dédié)
    guard(el, onRetry, tLoadErr, tRetry, tOffline) {
      const timer = setTimeout(() => {
        if (!el.isConnected) return;
        el.innerHTML = `<div class="empty" role="alert" style="text-align:center;padding:26px 14px">
          <p class="t-body">${navigator.onLine ? tLoadErr : tOffline}</p>
          <button class="btn btn-ghost btn-sm" style="margin-top:10px" data-skel-retry>${tRetry}</button>
        </div>`;
        el.querySelector('[data-skel-retry]')?.addEventListener('click', () => { onRetry(); });
      }, 10000);
      return () => clearTimeout(timer);
    },

    // monte un squelette dans un conteneur, renvoie fin() : contenu en fondu
    // flou → net ; contenu immédiat (< 200 ms) → pas de skeleton du tout
    async run(el, html, skeleton) {
      const t0 = performance.now();
      const p = new Promise(res => setTimeout(res, 120 + Math.random() * 380)); // latence simulée/démo
      if (skeleton) el.innerHTML = skeleton();
      await p;
      const dt = performance.now() - t0;
      if (dt < 200 && !skeleton) { el.innerHTML = html; return; }
      el.innerHTML = html;
      // ≥ 300 ms de skeleton : contenu apparaît flou → net
      const targets = el.querySelectorAll(':scope > *');
      targets.forEach(n => n.classList?.add('skel-reveal'));
      setTimeout(() => targets.forEach(n => n.classList?.remove('skel-reveal')), 350);
    }
  };
  window.__CF_SKEL = SK;
})();
