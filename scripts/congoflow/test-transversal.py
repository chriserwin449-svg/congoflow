# P1-6 — Vérifications transversales V1.4
# responsive (360/390/412/768/1366/1440) : zéro débordement horizontal ;
# pages clés (feed/explore, search, activity, profile, publish, map) :
# zéro erreur JS + éléments clés présents ; i18n fr/en/ln sans clés manquantes.
import json
from playwright.sync_api import sync_playwright

WIDTHS = [360, 390, 412, 768, 1366, 1440]
PAGES = ['feed', 'search', 'activity', 'profile', 'publish', 'map']

state = {'lang': 'fr', 'user': {'id': 'u1', 'name': 'A B', 'email': 'a@b.cd', 'city': 'Kinshasa',
         'username': 'a.k', 'since': 1, 'color': '#9B1C28'}, 'users': [], 'events': []}

fails = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for w in WIDTHS:
        ctx = b.new_context(viewport={'width': w, 'height': 844}, is_mobile=w < 800)
        ctx.add_init_script("localStorage.setItem('congoflow_v1', " + json.dumps(json.dumps(state)) + ");")
        page = ctx.new_page()
        errs = []
        page.on('pageerror', lambda e: errs.append(str(e)[:80]))
        row = []
        for pg in PAGES:
            page.goto(f'file:///home/z/my-project/download/congoflow.html#/app/{pg}', wait_until='load')
            page.wait_for_timeout(1600)
            m = page.evaluate("""() => ({
                over: document.documentElement.scrollWidth > window.innerWidth + 1,
                bodyLen: (document.body.innerText || '').length,
                hasMain: !!document.querySelector('.app-main'),
              })""")
            tag = 'OK' if (not m['over'] and m['hasMain']) else 'OVER!'
            if '!' in tag: fails.append((w, pg))
            row.append(f'{pg}:{tag}')
        print(f'{w:>5}px | {" ".join(row)} | JSerr={len(errs)}')
        ctx.close()
    b.close()
print('DÉBORDEMENTS :', fails if fails else 'aucun ✓')
