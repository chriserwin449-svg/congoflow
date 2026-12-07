#!/usr/bin/env python3
# Mise à jour tests + server + README : auth admin par code uniquement (X-Admin-Code)
import re
B = '/home/z/my-project/scripts/congoflow-waitlist'

# ---------- test/run_final.py ----------
p = f'{B}/test/run_final.py'
s = open(p, encoding='utf-8').read()
s = s.replace("# admin (code OK → session → liste → contacté → CSV), avec IP maîtrisées.",
              "# admin (code OK → header X-Admin-Code → liste → contacté → CSV), avec IP maîtrisées.")
s = s.replace("""def req(method, path, body=None, ip='10.1.1.1', cookie=None):
    h = {'Content-Type': 'application/json', 'X-Forwarded-For': ip}
    if cookie: h['Cookie'] = cookie""",
"""def req(method, path, body=None, ip='10.1.1.1', code=None):
    h = {'Content-Type': 'application/json', 'X-Forwarded-For': ip}
    if code: h['X-Admin-Code'] = code""")
s = s.replace("""def jpost(path, body, ip='10.1.1.1'):
    s, raw, h = req('POST', path, body, ip)""",
"""def jpost(path, body, ip='10.1.1.1', code=None):
    s, raw, h = req('POST', path, body, ip, code=code)""")
s = s.replace("""# ————— Admin : sécurité sans session —————
s, raw, h = req('GET', '/api/admin/signups')
check('Liste sans session → 401', s == 401, s)
s, raw, h = req('GET', '/api/admin/export')
check('Export sans session → 401', s == 401, s)""",
"""# ————— Admin : sans code → rien n'est accessible —————
s, raw, h = req('GET', '/api/admin/signups')
check('Liste sans code → 401', s == 401, s)
s, raw, h = req('GET', '/api/admin/export')
check('Export sans code → 401', s == 401, s)""")
s = s.replace("""# ————— Admin : login OK → session → liste → toggle → CSV —————
s, d, h = jpost('/api/admin/login', {'code':'TestCode2026'}, '10.6.0.1')
cookie = (h.get('Set-Cookie') or '').split(';')[0]
check('Bon code → 200 + cookie httpOnly', s == 200 and 'cfwl_admin=' in cookie and 'HttpOnly' in h.get('Set-Cookie',''), (s, cookie[:20]))""",
"""# ————— Admin : login OK → liste → toggle → CSV (header X-Admin-Code) —————
s, d, h = jpost('/api/admin/login', {'code':'TestCode2026'}, '10.6.0.1')
check('Bon code → 200 (pas de cookie)', s == 200 and d.get('ok'), (s, d))
code = 'TestCode2026'""")
s = s.replace("req('GET', '/api/admin/signups?page=1', cookie=cookie)", "req('GET', '/api/admin/signups?page=1', code=code)")
s = s.replace("""s, d2, h = jpost('/api/admin/signups', {'action':'toggle','id':rid}, '10.6.0.1')
# (le handler attend le cookie — jpost ne le passe pas) → on refait avec req
s, raw, h = req('POST', '/api/admin/signups', {'action':'toggle','id':rid}, cookie=cookie)""",
"""s, raw, h = req('POST', '/api/admin/signups', {'action':'toggle','id':rid}, code=code)""")
s = s.replace("req('GET', '/api/admin/signups?page=1', cookie=cookie)", "req('GET', '/api/admin/signups?page=1', code=code)")
s = s.replace("req('GET', '/api/admin/export', cookie=cookie)", "req('GET', '/api/admin/export', code=code)")
s = s.replace("""# ————— Session expirée : cookie falsifié refusé —————
s, raw, h = req('GET', '/api/admin/signups', cookie='cfwl_admin=99999999999.AAAA')
check('Cookie falsifié → 401', s == 401, s)""",
"""# ————— Mauvais code dans le header → refusé —————
s, raw, h = req('GET', '/api/admin/signups', code='CodeFaux999')
check('Mauvais code (header) → 401', s == 401, s)""")
assert 'cfwl_admin' not in s and 'cookie=' not in s, 'reste un cookie admin dans run_final.py'
open(p, 'w', encoding='utf-8').write(s)
print('run_final.py OK')

# ---------- test/server.js ----------
p = f'{B}/test/server.js'
s = open(p, encoding='utf-8').read()
s = s.replace("""process.env.SESSION_SECRET = process.env.SESSION_SECRET || 'secret-de-test-32-caracteres-minimum!!';\n""", "")
open(p, 'w', encoding='utf-8').write(s)
print('server.js OK (plus aucune variable requise)')

# ---------- README.md ----------
p = f'{B}/README.md'
s = open(p, encoding='utf-8').read()
s = s.replace("| `SESSION_SECRET` | ✅ | 32+ caractères aléatoires : `openssl rand -hex 32` |\n", "")
s = s.replace("| `COOKIE_DOMAIN` | ⬜ | Uniquement si domaine personnalisé (ex. `congoflow.cd`) |\n", "")
s = s.replace("5. Ajoute `COOKIE_DOMAIN=congoflow.cd` dans les variables d'environnement.\n", "")
s = s.replace("""**Le code par défaut est `1010`** — l'admin fonctionne avec 1010 même sans rien configurer.

**Option : changer le code (variables Vercel)** :
1. `ADMIN_ACCESS_CODE=TonCodePerso` (4 caractères minimum) — c'est LUI qui remplace 1010""",
"""**Le code par défaut est `1010`** — l'admin fonctionne avec 1010 même sans rien configurer (aucune variable d'environnement n'est nécessaire pour l'admin : ni session, ni cookie — la page envoie le code à chaque requête via le header `X-Admin-Code`).

**Option : changer le code (variables Vercel)** :
1. `ADMIN_ACCESS_CODE=TonCodePerso` (4 caractères minimum) — c'est LUI qui remplace 1010""")
open(p, 'w', encoding='utf-8').write(s)
import re as _re
left = _re.findall(r'SESSION_SECRET|COOKIE_DOMAIN|cfwl_admin', s)
print('README OK — restes:', left if left else 'aucun')

# ---------- .env.example ----------
p = f'{B}/.env.example'
s = open(p, encoding='utf-8').read()
s = _re.sub(r'.*SESSION_SECRET.*\n?', '', s)
s = _re.sub(r'.*COOKIE_DOMAIN.*\n?', '', s)
s = s.replace('# Code admin (ton choix actuel : 1010)', '# Code admin — optionnel : sans cette variable, le code est 1010')
open(p, 'w', encoding='utf-8').write(s)
print('.env.example OK')
print(open(p, encoding='utf-8').read())
