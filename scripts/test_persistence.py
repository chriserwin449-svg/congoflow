#!/usr/bin/env python3
"""Test décisif : inscription → visible admin → REDÉMARRAGE serveur → toujours visible."""
import json, subprocess, time, urllib.request
from playwright.sync_api import sync_playwright

BASE = 'http://localhost:8788'

def subscribe(nom, email, wa, ip):
    req = urllib.request.Request(BASE + '/api/subscribe',
        data=json.dumps({'name': nom, 'email': email, 'whatsapp': wa, 'lang': 'fr', 'source': 'instagram'}).encode(),
        headers={'Content-Type': 'application/json', 'X-Forwarded-For': ip})
    return json.loads(urllib.request.urlopen(req).read())

def start_server():
    p = subprocess.Popen(['setsid', 'node', 'test/server.js'], cwd='/home/z/my-project/scripts/congoflow-waitlist',
                          stdout=open('/tmp/wl-t5.log', 'w'), stderr=subprocess.STDOUT,
                          start_new_session=True)
    time.sleep(2)
    return p

ok = True
def check(label, cond):
    global ok
    print(('  ✓ ' if cond else '  ✗ ') + label)
    if not cond: ok = False

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 1280, 'height': 900})
    pg = ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:100]))

    srv = start_server()

    # 1) l'admin ouvre sa page et se connecte (code par défaut 1010)
    pg.goto(BASE + '/admin/', wait_until='load')
    pg.fill('#code', '1010'); pg.click('#loginBtn'); pg.wait_for_timeout(1200)
    check('connexion admin', pg.evaluate("document.getElementById('dash').classList.contains('show')"))

    # 2) trois visiteurs s'inscrivent
    subscribe('Marie Tshibangu', 'marie.t@gmail.com', '0811111111', '10.1.1.1')
    subscribe('Joseph Ilunga', 'joseph.i@gmail.com', '0822222222', '10.1.1.2')
    subscribe('Grace Kabila', 'grace.k@outlook.com', '0833333333', '10.1.1.3')

    # 3) auto-refresh (15 s) : les 3 apparaissent SEULS dans la page admin
    pg.wait_for_timeout(17000)
    noms = pg.evaluate("[...document.querySelectorAll('#tbody tr td:first-child')].map(td => td.textContent)")
    total = pg.evaluate("document.getElementById('grandTotal').textContent")
    check(f'3 inscriptions visibles sans recharger ({total}) : {noms}',
          sorted(noms) == sorted(['Marie Tshibangu', 'Joseph Ilunga', 'Grace Kabila']))

    # 4) marquer contacté → reflété immédiatement + compteur
    pg.evaluate("document.querySelector('[data-toggle]').click()")
    pg.wait_for_timeout(500)
    stContacted = pg.evaluate("document.getElementById('stContacted').textContent")
    check('marquer contacté (compteur = ' + stContacted + ')', stContacted == '1')

    # 5) le CSV contient les 3 personnes
    with pg.expect_download() as dl:
        pg.click('#exportCsv')
    import io, csv as csvmod
    content = dl.value.path()
    body = open(content, encoding='utf-8-sig').read()
    check('CSV exporté avec les 3 inscrits', all(n in body for n in ['Marie Tshibangu', 'Joseph Ilunga', 'Grace Kabila']))

    # 6) ★ REDÉMARRAGE DU SERVEUR (comme quand Vercel s'endort) ★
    srv.terminate(); srv.wait(); time.sleep(1)
    srv = start_server()
    pg.reload(wait_until='load'); pg.wait_for_timeout(2500)  # auto-login via sessionStorage + load()

    noms2 = pg.evaluate("[...document.querySelectorAll('#tbody tr td:first-child')].map(td => td.textContent)")
    note = pg.evaluate("document.getElementById('grandTotal').textContent")
    check(f'★ APRÈS REDÉMARRAGE : les 3 TOUJOURS visibles ({note})', sorted(noms2) == sorted(noms))

    # 7) un NOUVEAU visiteur s'inscrit après le redémarrage → il s'ajoute (pas de confusion d'identifiants)
    subscribe('Sarah Mwamba', 'sarah.m@gmail.com', '0844444444', '10.1.1.4')
    pg.wait_for_timeout(17000)
    noms3 = pg.evaluate("[...document.querySelectorAll('#tbody tr td:first-child')].map(td => td.textContent)")
    check(f'nouvelle inscription après redémarrage → 4 visibles : {noms3}',
          sorted(noms3) == sorted(['Marie Tshibangu', 'Joseph Ilunga', 'Grace Kabila', 'Sarah Mwamba']))

    # 8) recherche instantanée (côté navigateur)
    pg.fill('#fq', 'sarah'); pg.wait_for_timeout(500)
    noms4 = pg.evaluate("[...document.querySelectorAll('#tbody tr td:first-child')].map(td => td.textContent)")
    check('recherche « sarah » → 1 résultat', noms4 == ['Sarah Mwamba'])
    pg.fill('#fq', '')

    # 9) suppression avec confirmation par le nom
    pg.wait_for_timeout(400)
    pg.evaluate("document.querySelector('[data-del]').click()")
    pg.wait_for_timeout(300)
    pg.fill('#delInput', pg.evaluate("document.getElementById('delName').textContent"))
    pg.click('#delConfirm'); pg.wait_for_timeout(800)
    noms5 = pg.evaluate("[...document.querySelectorAll('#tbody tr td:first-child')].map(td => td.textContent)")
    check(f'suppression confirmée → {len(noms5)} restants', len(noms5) == 3)

    check('aucune erreur JavaScript', not errs)
    if errs: print('   erreurs :', errs)
    b.close()

srv.terminate(); srv.wait()
print('\n=== ' + ('TOUS LES TESTS PASSENT' if ok else 'ÉCHEC — CORRIGER AVANT DE POUSSER') + ' ===')
raise SystemExit(0 if ok else 1)
