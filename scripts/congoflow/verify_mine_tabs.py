#!/usr/bin/env python3
# Vérifie la pastille blanche (tab-ink) de la page Mes événements : Aimés ↔ Publiés
from playwright.sync_api import sync_playwright
URL = 'file:///home/z/my-project/download/congoflow.html'

INK_JS = """(() => {
  const ink = document.getElementById('mineInk');
  const on = document.querySelector('#mineTabs button.on');
  if (!ink || !on) return {erreur: 'mine non rendue', hash: location.hash};
  const inkR = ink.getBoundingClientRect(), onR = on.getBoundingClientRect();
  return {ongletActif: on.dataset.tab,
          pastilleCentreeSurActif: Math.abs((inkR.left + inkR.width/2) - (onR.left + onR.width/2)) < 3,
          transform: getComputedStyle(ink).transform};
})()"""

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 390, 'height': 844})
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:90]))

    # — inscription démo (comme audit_flow) —
    pg.goto(URL, wait_until='networkidle')
    pg.evaluate('localStorage.clear()')
    pg.goto(URL, wait_until='networkidle')
    pg.wait_for_timeout(800)
    pg.goto(URL + '#/auth', wait_until='networkidle')
    pg.click('[data-mode="signup"]')
    pg.wait_for_timeout(400)
    pg.fill('#f-name', 'Grace Kabila')
    pg.fill('#f-email', 'grace.test@congoflow.cd')
    pg.fill('#f-pwd', 'motdepasse123')
    pg.fill('#f-pwd2', 'motdepasse123')
    pg.click('[data-city="Kinshasa"]')
    pg.click('#authGo')
    pg.wait_for_timeout(2400)
    if pg.evaluate("location.hash === '#/onboarding'"):
        pg.click('#obSkip')  # passer l'onboarding (inutile pour ce test)
        pg.wait_for_timeout(900)
    try:
        if pg.evaluate("document.body.textContent.includes('Kinshasa')"):
            pg.click('#ccYes', timeout=2500); pg.wait_for_timeout(800)
    except Exception: pass
    # tutoriel éventuel : fermer via le bouton passer
    try:
        pg.evaluate("document.getElementById('tutSkip')?.click(); document.getElementById('tutClose')?.click()")
    except Exception: pass

    # — page Mes événements —
    pg.goto(URL + '#/app/mine', wait_until='networkidle')
    pg.wait_for_timeout(1200)
    st0 = pg.evaluate(INK_JS)
    print('ARRIVÉE  :', st0)
    pg.click('#mineTabs button[data-tab="published"]')
    pg.wait_for_timeout(500)
    st1 = pg.evaluate(INK_JS)
    print('PUBLIÉS :', st1)
    pg.click('#mineTabs button[data-tab="liked"]')
    pg.wait_for_timeout(500)
    st2 = pg.evaluate(INK_JS)
    print('RETOUR  :', st2)
    print('erreurs JS :', errs if errs else 'aucune')

    ok = (st0.get('ongletActif') == 'liked' and st0.get('pastilleCentreeSurActif')
          and st1.get('ongletActif') == 'published' and st1.get('pastilleCentreeSurActif')
          and st2.get('ongletActif') == 'liked' and st2.get('pastilleCentreeSurActif'))
    print('=== PASTILLE', 'OK ✓✓✓' if ok else 'ÉCHEC ✗')
    pg.screenshot(path='/tmp/render/mine-tabs.png')
    b.close()
