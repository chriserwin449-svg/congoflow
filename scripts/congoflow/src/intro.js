// CongoFlow — intro « le tourbillon qui s'ouvre » (~1,8 s max).
// Ne retarde JAMAIS la page : le contenu charge en dessous, l'intro se retire
// dès que l'animation ET le chargement sont finis (max 6 s, respiration du logo
// si la connexion est lente). Une seule fois par session, ignorable au clic/Échap.
(function () {
  'use strict';
  try {
    if (sessionStorage.getItem('cfwl_intro_v13') && !/[?&]intro=/.test(location.hash)) return;
    if (/[?&]intro=b/.test(location.hash)) sessionStorage.removeItem('cfwl_intro_v13');
    var again = /[?&]intro=/.test(location.hash);
    var variantB = /[?&]intro=b/.test(location.hash);
    var MAX = 6000;

    var layer = document.createElement('div');
    layer.id = 'cf-intro';
    if (variantB) layer.className = 'b';
    layer.setAttribute('aria-hidden', 'true'); // masqué aux lecteurs d'écran
    layer.innerHTML =
      '<span class="cfi-logo">' +
        '<span class="cfi-arcs"></span>' +   // anneaux révélés par masque tournant
        '<span class="cfi-dot"></span>' +   // point central (goutte rebond)
        '<span class="cfi-wave"></span>' +  // onde rouge
      '</span>' +
      '<span class="cfi-word">CongoFlow</span>';
    document.documentElement.style.overflow = 'hidden'; // défilement verrouillé

    var done = false;
    function finish() {
      if (done) return;
      done = true;
      layer.classList.add('open');
      document.documentElement.style.overflow = '';
      setTimeout(function () { layer.remove(); }, 700);
      try { sessionStorage.setItem('cfwl_intro_v13', '1'); } catch (e) {}
    }
    // ignorable : clic, toucher, Échap
    layer.addEventListener('click', finish);
    addEventListener('keydown', function (e) { if (e.key === 'Escape') finish(); });
    // fin normale : animation + chargement de la page
    var animEnd = new Promise(function (res) { setTimeout(res, 1850); });   // durée séquence
    var loadEnd = new Promise(function (res) {
      if (document.readyState === 'complete') res();
      else addEventListener('load', res, { once: true });
      setTimeout(res, MAX); // garde-fou : au plus tard 6 s
    });
    Promise.all([animEnd, loadEnd]).then(finish);
    // garde-fou absolu
    setTimeout(finish, MAX + 300);

    // respiration si la connexion est lente (logo qui respire en attendant)
    var breathe = setTimeout(function () {
      layer.querySelector('.cfi-logo').animate(
        [{ transform: 'scale(1)' }, { transform: 'scale(1.045)' }, { transform: 'scale(1)' }],
        { duration: 1600, iterations: Infinity, easing: 'ease-in-out' });
    }, 2100);
    finish2 = function () { clearTimeout(breathe); };
    var finish2;
    var _finish = finish;
    finish = function () { _finish(); try { clearTimeout(breathe); } catch (e) {} };

    document.body ? document.body.prepend(layer) :
      document.addEventListener('DOMContentLoaded', function () { document.body.prepend(layer); });
  } catch (e) {}
})();
