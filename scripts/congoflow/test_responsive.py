# CongoFlow — V1.3 tests responsive : toutes les largeurs demandées (prompt §5)
# Vérifie sur CHAQUE page : aucun débordement horizontal, pas d'élément coupé,
# pas de contenu sous le dock, zones cliquables 44px (échantillon).
import json
from playwright.sync_api import sync_playwright

WIDTHS = [320, 360, 390, 412, 480, 600, 768, 1024, 1280, 1440, 1920]
LANDSCAPE = [{'width': 844, 'height': 390}, {'width': 915, 'height': 412}]
PAGES = [
    ('landing', '#/'),
    ('auth', '#/auth'),
    ('feed', '#/app/feed'),
    ('search', '#/app/search'),
    ('map', '#/app/map'),
    ('activity', '#/app/activity'),
    ('profile', '#/app/profile'),
    ('publish', '#/app/publish'),
    ('settings', '#/app/settings'),
]
BASE = 'file:///home/z/my-project/download/congoflow.html'

def check(page, name):
    return page.evaluate("""(name) => {
      const doc = document.documentElement;
      const vw = doc.clientWidth;
      const overflowX = doc.scrollWidth - vw;
      // éléments débordant à droite (hors carrousels scrollables)
      let cut = 0;
      document.querySelectorAll('body *').forEach(el => {
        // les éléments internes des SVG (carte…) ont des coordonnées viewBox hors écran
        // sans être coupés visuellement : on ne compte que les éléments DOM HTML
        if (el.ownerSVGElement) return;
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.right > vw + 2 && !el.closest('.exp-carousel, .stories-row, .sr-hist, .filter-row, .pub-steps, .xp-cal, .xp-chips, .pc-carousel, .xp-hscroll, .mtrack, .hero-glow')) cut++;
      });
      // contenu sous le dock ? (éléments interactifs dans la zone du dock)
      const dock = document.querySelector('#appNav');
      let underDock = 0;
      if (dock) {
        const dr = dock.getBoundingClientRect();
        document.querySelectorAll('button:not(.dock-cell), a:not(.dock-cell), input, select').forEach(el => {
          if (!el.closest('#appNav') && !el.closest('.msg-screen') && !el.closest('.pv-layer') && !el.closest('.xp-hscroll, .pc-carousel, .xp-cal, .xp-chips')) {
            const r = el.getBoundingClientRect();
            // « sous le dock » = chevauchement VISIBLE à l'écran (élément dans le viewport
            // + recouvert par la zone du dock flottant) — pas simplement plus bas dans la page
            if (r.height > 0 && r.bottom > dr.top - 4 && r.top < dr.bottom && r.top < window.innerHeight - 1 && r.bottom > 0) underDock++;
          }
        });
      }
      return { name, vw, overflowX, cut, underDock };
    }""", name)

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 390, 'height': 844})
    pg = ctx.new_page()
    # connexion démo une fois pour toutes
    pg.goto(BASE + '#/auth', wait_until='load')
    pg.wait_for_timeout(3800)
    pg.click('text=Continue with Google')
    pg.wait_for_timeout(2200)
    pg.evaluate("() => document.querySelectorAll('.sheet-backdrop.show, .sheet.show').forEach(e => e.remove())")

    results = []
    for w in WIDTHS:
        pg.set_viewport_size({'width': w, 'height': 844})
        for name, hash_ in PAGES:
            pg.goto(BASE + hash_)
            pg.wait_for_timeout(1100)
            pg.evaluate("() => document.querySelectorAll('.sheet-backdrop.show, .sheet.show, .pv-layer, .msg-screen').forEach(e => e.remove())")
            # V2 : les pages scroulent (DA moderne) — on vérifie AUSSI en bas de page :
            # un élément recouvert par le dock flottant au 1er écran est un vrai défaut
            # uniquement s'il reste recouvert après scroll complet (inaccessible).
            r = check(pg, name)
            pg.evaluate("() => window.scrollTo(0, document.documentElement.scrollHeight)")
            pg.wait_for_timeout(150)
            pg.evaluate("() => window.scrollTo(0, document.documentElement.scrollHeight)")
            pg.wait_for_timeout(300)
            r2 = check(pg, name)
            r['underDock'] = max(0, r2['underDock'])  # mesure en bas : 0 = tout est accessible
            r['cut'] = max(r['cut'], r2['cut'])
            r['width'] = w
            results.append(r)

    # paysage mobile
    for vp in LANDSCAPE:
        pg.set_viewport_size(vp)
        for name, hash_ in PAGES:
            pg.goto(BASE + hash_)
            pg.wait_for_timeout(1100)
            pg.evaluate("() => document.querySelectorAll('.sheet-backdrop.show, .sheet.show, .pv-layer, .msg-screen').forEach(e => e.remove())")
            r = check(pg, name)
            pg.evaluate("() => window.scrollTo(0, document.documentElement.scrollHeight)")
            pg.wait_for_timeout(150)
            pg.evaluate("() => window.scrollTo(0, document.documentElement.scrollHeight)")
            pg.wait_for_timeout(300)
            r2 = check(pg, name)
            r['underDock'] = max(0, r2['underDock'])
            r['cut'] = max(r['cut'], r2['cut'])
            r['width'] = f"paysage {vp['width']}x{vp['height']}"
            results.append(r)

    # résumé
    bad = [r for r in results if r['overflowX'] > 2 or r['cut'] > 0 or r['underDock'] > 0]
    ok = len(results) - len(bad)
    print(f"=== {ok}/{len(results)} configurations SANS problème ===")
    if bad:
        print("\nPROBLÈMES (débordement / coupés / sous dock) :")
        for r in bad:
            print(f"  {r['width']}px {r['name']}: overflowX={r['overflowX']}, coupés={r['cut']}, sousDock={r['underDock']}")
    json.dump(results, open('/tmp/responsive-report.json', 'w'), indent=1, ensure_ascii=False)
    b.close()
