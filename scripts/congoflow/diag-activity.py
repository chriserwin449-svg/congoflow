# P1-1.1 — Reproduire le bug « page Activité vide »
# Capture : erreurs console, erreurs réseau, état du DOM, 3 onglets.
# Testé sur : build local (download/congoflow.html) + site en ligne, comptes neuf ET V1.x.
import json, sys
from playwright.sync_api import sync_playwright

TARGET = sys.argv[1] if len(sys.argv) > 1 else 'file:///home/z/my-project/download/congoflow.html'
LEGACY = '--legacy' in sys.argv

# Compte V1.x : user SANS username/since/color (champs V2) + notifs/convs vieux format
state_v1x = {
    'lang': 'fr', 'user': {'id': 'u1', 'name': 'Glodie Dity', 'email': 'g@d.cd', 'city': 'Kinshasa', 'seenIntro': True},
    'users': [], 'events': [], 'myLikes': [], 'myPasses': [], 'myBoosts': [], 'myComments': {},
    'follows': [], 'blocked': [], 'reports': [], 'modQueue': [], 'appeals': [], 'seenIntro': True,
    'onboarding': None, 'viewedTags': [], 'settings': {}, 'hypeLog': {}, 'deleteReasons': [],
    'notifs': [
        {'id': 'n1', 'type': 'like', 'user': 'u2', 'event': 'e5', 'ago': 2},
        {'id': 'n2', 'type': 'boost', 'user': 'u3', 'event': 'e5', 'ago': 3},
        {'id': 'n3', 'type': 'follow', 'user': 'u6', 'ago': 5},
    ],
    'convs': [{'id': 'c1', 'user': 'u3', 'messages': [
        {'id': 'm1', 'from': 'u3', 'text': {'fr': 'Bonjour !', 'en': 'Hello!', 'ln': 'Mbote !'}, 't': -3}]}],
}
# Compte neuf : localStorage vide → l'app crée tout elle-même
state_new = None

sniff = []
with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    if LEGACY:
        ctx.add_init_script(f"localStorage.setItem('congoflow_v1', {json.dumps(json.dumps(state_v1x))});")
    else:
        ctx.add_init_script("localStorage.removeItem('congoflow_v1');")
    page = ctx.new_page()

    console_msgs, net_fails = [], []
    page.on('console', lambda m: console_msgs.append(f"[{m.type}] {m.text[:220]}") if m.type in ('error', 'warning') else None)
    page.on('pageerror', lambda e: console_msgs.append(f"[pageerror] {str(e)[:220]}"))
    page.on('requestfailed', lambda r: net_fails.append(f"{r.method} {r.url[:100]} → {r.failure}"))

    # ——— parcours utilisateur : ouverture → Activité ———
    page.goto(TARGET + '#/auth', wait_until='load')
    page.wait_for_timeout(3000)
    # si écran auth avec bouton Google, entrer
    if page.locator('text=Continue with Google').count():
        try:
            page.click('text=Continue with Google', timeout=4000)
            page.wait_for_timeout(2500)
        except Exception:
            pass

    page.goto(TARGET + '#/app/activity', wait_until='load')
    page.wait_for_timeout(2500)

    print(f"=== CIBLE : {TARGET[:60]} | ÉTAT : {'V1.x legacy' if LEGACY else 'neuf'} ===")
    snap = page.evaluate("""() => ({
      actPage: !!document.querySelector('.act-page'),
      tabs: document.querySelectorAll('#actTabs button').length,
      actBodyLen: (document.querySelector('#actBody') || {innerHTML: 'ABSENT'}).innerHTML.length,
      notifItems: document.querySelectorAll('.notif-item').length,
      bubbles: document.querySelectorAll('.story-bubble').length,
      bodyLen: (document.body.innerText || '').length,
    })""")
    print('ACTIVITÉ :', snap)

    # onglets msg + mine
    try:
        page.click('#actTabs button[data-tab="msg"]', timeout=3000)
        page.wait_for_timeout(600)
        print('MSG tab :', page.evaluate("() => document.querySelectorAll('.conv-item, [class*=conv]').length"), 'convs')
        page.click('#actTabs button[data-tab="mine"]', timeout=3000)
        page.wait_for_timeout(800)
        print('MINE tab :', page.evaluate("() => (document.querySelector('#actBody')||{innerHTML:''}).innerHTML.length"), 'chars')
    except Exception as e:
        print('CLIC ONGLET ÉCHOUÉ :', str(e)[:120])

    print('CONSOLE :', console_msgs[:6] if console_msgs else 'propre')
    print('RÉSEAU  :', net_fails[:4] if net_fails else 'propre')
    b.close()
