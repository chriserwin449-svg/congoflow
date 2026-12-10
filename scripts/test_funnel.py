#!/usr/bin/env python3
"""Test complet du parcours : accueil → découvrir → pour qui → formulaire → merci.
Vérifie : 3 langues, mobile 375px sans débordement, source conservée (instagram),
visite comptée une seule fois, lien retour, lien passer. + captures d'écran."""
import json, subprocess, time, urllib.request
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

BASE = 'http://localhost:8788'
ok = True
def check(label, cond):
    global ok
    print(('  ✓ ' if cond else '  ✗ ') + label)
    if not cond: ok = False

def start_server():
    p = subprocess.Popen(['setsid', 'node', 'test/server.js'],
                          cwd='/home/z/my-project/scripts/congoflow-waitlist',
                          stdout=open('/tmp/wl-fun.log', 'w'), stderr=subprocess.STDOUT,
                          start_new_session=True)
    time.sleep(2)
    return p

srv = start_server()

with sync_playwright() as p:
    b = p.chromium.launch()
    # ————— 1. PARCOURS COMPLET (desktop, navigateur en français) —————
    ctx = b.new_context(viewport={'width': 1280, 'height': 900}, locale='fr-FR')
    pg = ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:120]))
    analytics_calls = []
    pg.on('request', lambda r: analytics_calls.append(r.url) if '/api/analytics' in r.url else None)

    pg.goto(BASE + '/?utm_source=instagram', wait_until='load')
    check('P1 titre « Bienvenue sur CongoFlow. »', 'Bienvenue sur' in pg.inner_text('#title'))
    check('P1 CTA « Découvrir »', 'Découvrir' in pg.inner_text('#next'))
    check('P1 lien passer présent', 'inscription' in pg.inner_text('#skip').lower())
    check('P1 3 mini-cartes', pg.locator('.mini').count() == 3)

    pg.click('#nextLink')
    pg.wait_for_load_state('networkidle')
    check('P2 URL /decouvrir', '/decouvrir' in pg.url)
    check("P2 titre « C'est quoi CongoFlow ? »", 'CongoFlow' in pg.inner_text('#title') and 'quoi' in pg.inner_text('#title'))
    check('P2 4 cartes avantages', pg.locator('.fcard').count() == 4)
    check('P2 source conservée (utm)', 'utm_source=instagram' in pg.url)

    pg.click('#nextLink')
    pg.wait_for_load_state('networkidle')
    check('P3 URL /pour-qui', '/pour-qui' in pg.url)
    check("P3 titre « C'est pour toi. »", 'toi' in pg.inner_text('#title'))
    check('P3 deux publics (visiteurs + créateurs)', pg.locator('.aud').count() == 2)
    check('P3 bénéfices listés (6)', pg.locator('.aud li').count() == 6)
    check('P3 CTA inscription', 'inscris' in pg.inner_text('#next').lower())

    pg.click('#nextLink')
    pg.wait_for_load_state('networkidle')
    check('Formulaire /attente', '/attente' in pg.url)
    check('Form 3 champs + bouton', pg.locator('.form-card .field input').count() == 3 and pg.locator('#cta').count() == 1)
    check('Visite comptée 1 seule fois (pas de doublon)', len(analytics_calls) == 1)
    check("Source conservée jusqu'au formulaire", 'utm_source=instagram' in pg.url)

    # ————— 2. LANGUES : EN puis LN sur le formulaire —————
    pg.click('.langs button:has-text("EN")')
    pg.wait_for_timeout(300)
    check('Form en anglais', 'coming' in pg.inner_text('#title'))
    pg.click('.langs button:has-text("LN")')
    pg.wait_for_timeout(300)
    check('Form en lingala', 'euti' in pg.inner_text('#title'))
    pg.click('.langs button:has-text("FR")')
    pg.wait_for_timeout(300)

    # ————— 3. INSCRIPTION FINALE —————
    pg.fill('#name', 'Funnel Test')
    pg.fill('#email', 'funnel-test@exemple.cd')
    pg.fill('#whatsapp', '0955512345')
    pg.click('#cta')
    pg.wait_for_timeout(4500)  # barre 0→100 % puis message de remerciement
    thanks = pg.inner_text('#thanksTitle') if pg.locator('#thanks.show').count() else ''
    check('Inscription réussie → merci personnalisé', 'Funnel' in thanks)

    # ————— 4. Côté admin : la ligne est là, avec source + langue —————
    req = urllib.request.Request(BASE + '/api/signups?page=1&perPage=1000', headers={'X-Admin-Code': '1010'})
    d = json.loads(urllib.request.urlopen(req).read())
    row = next((r for r in d.get('rows', []) if r['email'] == 'funnel-test@exemple.cd'), None)
    check('Admin reçoit la ligne du parcours', row is not None)
    rid = row['id'] if row else None
    if row:
        check('Source instagram conservée à travers les 4 pages', row.get('source') == 'instagram')

    # ————— 5. Langues sur les pages de présentation + bouton retour —————
    pg2 = ctx.new_page()
    pg2.goto(BASE + '/decouvrir', wait_until='load')
    pg2.click('.langs button:has-text("EN")')
    pg2.wait_for_timeout(300)
    check('P2 en anglais', 'What is' in pg2.inner_text('#title'))
    pg2.click('.langs button:has-text("LN")')
    pg2.wait_for_timeout(300)
    check('P2 en lingala', 'nini' in pg2.inner_text('#title'))
    pg2.click('#back')
    pg2.wait_for_load_state('networkidle')
    check('P2 bouton retour → accueil', urlparse(pg2.url).path == '/')
    pg2.close()

    # ————— 6. Lien « passer » depuis l'accueil (nouveau contexte) —————
    pg3 = ctx.new_page()
    pg3.goto(BASE + '/', wait_until='load')
    pg3.click('#skip')
    pg3.wait_for_load_state('networkidle')
    check('Lien passer → /attente directement', '/attente' in pg3.url)
    pg3.close()
    ctx.close()

    # ————— 7. MOBILE 375px : pas de débordement horizontal + captures —————
    m = b.new_context(viewport={'width': 375, 'height': 720}, locale='fr-FR')
    mp = m.new_page()
    for url, name in [('/', 'p1'), ('/decouvrir', 'p2'), ('/pour-qui', 'p3'), ('/attente', 'p4')]:
        mp.goto(BASE + url, wait_until='load')
        mp.wait_for_timeout(400)
        sw = mp.evaluate('document.documentElement.scrollWidth')
        cw = mp.evaluate('document.documentElement.clientWidth')
        check(f'{name} mobile 375px : aucun débordement ({sw}px/{cw}px)', sw <= cw)
        mp.screenshot(path=f'/tmp/funnel-{name}.png', full_page=True)
    m.close()

    check('aucune erreur JavaScript', not errs)
    if errs: print('   erreurs :', errs)
    b.close()

# nettoyage : retirer la ligne de test
if rid:
    req = urllib.request.Request(BASE + '/api/signups', method='POST',
        data=json.dumps({'action': 'delete', 'id': rid, 'name': 'Funnel Test'}).encode(),
        headers={'Content-Type': 'application/json', 'X-Admin-Code': '1010'})
    print('nettoyage :', json.loads(urllib.request.urlopen(req).read()))

srv.terminate(); srv.wait()
print('\n=== ' + ('PARCOURS COMPLET : TOUT PASSE' if ok else 'ÉCHEC — CORRIGER') + ' ===')
raise SystemExit(0 if ok else 1)
