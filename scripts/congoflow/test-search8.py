# P1-1.3 — TEST RÉEL des 8 requêtes de l'utilisateur dans l'application
# (via la vraie page de recherche de l'app, pas seulement des tests unitaires).
import json, sys
from playwright.sync_api import sync_playwright

QUERIES = [
    'événements gratuits',
    'événements gratuits autour de moi',
    'avec des amis',
    'en famille gratuit',
    'concert ce soir',
    'soirée à Lubumbashi ce week-end',
    'conferance',            # faute de frappe volontaire
    'bonne ambiance',
]

state = {'lang': 'fr', 'user': {'id': 'u1', 'name': 'A B', 'email': 'a@b.cd', 'city': 'Kinshasa',
         'username': 'a.k', 'since': 1, 'color': '#9B1C28'}, 'users': [], 'events': []}

with sync_playwright() as p:
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True)
    # position de l'utilisateur à Kinshasa (pour « autour de moi »)
    ctx.grant_permissions(['geolocation'])
    ctx.set_geolocation({'latitude': -4.4419, 'longitude': 15.2664})
    ctx.add_init_script("localStorage.setItem('congoflow_v1', " + json.dumps(json.dumps(state)) + ");")
    page = ctx.new_page()
    errs = []
    page.on('pageerror', lambda e: errs.append(str(e)[:150]))

    page.goto('file:///home/z/my-project/download/congoflow.html#/app/search', wait_until='load')
    page.wait_for_timeout(2500)

    for q in QUERIES:
        # taper la requête dans la barre de recherche réelle
        inp = page.locator('input[type=search], input#q, .search-bar input').first
        try:
            inp.fill(q)
            page.keyboard.press('Enter')
        except Exception as e:
            print(f'! pas de champ recherche : {str(e)[:60]}')
            break
        page.wait_for_timeout(1400)
        m = page.evaluate("""() => {
          const cards = [...document.querySelectorAll('[class*=result] a, .search-card, .ev-chip, [class*=card]')];
          const titles = [...document.querySelectorAll('a[href*="#/ev/"], .sr-title, h3')].slice(0, 3)
            .map(x => (x.textContent || '').trim().slice(0, 42));
          const chips = [...document.querySelectorAll('.filtre, [class*=filter], .sr-note')].slice(0, 2).map(x => (x.textContent||'').trim().slice(0, 30));
          return { n: cards.length, titles, chips, body: (document.body.innerText || '').slice(0, 90).replace(/\\n/g, ' ') };
        }""")
        print(f'« {q } » → {m["n"]} résultats | {m["titles"][:2]} | {m["chips"][:1]}')
    print('ERREURS JS :', errs[:2] if errs else 'aucune')
    b.close()
