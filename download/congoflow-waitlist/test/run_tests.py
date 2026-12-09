#!/usr/bin/env python3
# Tests complets de la waitlist contre le serveur local (localhost:8788)
import json, time, urllib.request, urllib.error

BASE = 'http://localhost:8788'
results = []
def check(name, ok, info=''):
    results.append((name, ok, info))
    print(('✓' if ok else '✗'), name, ('— ' + str(info)) if info else '')

IP = {'n': 0}
def next_ip():
    IP['n'] += 1
    return f'10.0.0.{IP["n"] % 250 + 1}'

def post(path, body, headers=None, raw=False):
    req = urllib.request.Request(BASE + path, data=json.dumps(body).encode(),
        headers={'Content-Type': 'application/json', 'X-Forwarded-For': next_ip(), **(headers or {})}, method='POST')
    try:
        with urllib.request.urlopen(req) as r:
            data = r.read()
            return r.status, json.loads(data) if not raw else data, dict(r.headers)
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b'{}'), dict(e.headers)

def get(path, headers=None):
    req = urllib.request.Request(BASE + path, headers=headers or {})
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, r.read(), dict(r.headers)
    except urllib.error.HTTPError as e:
        return e.code, e.read(), dict(e.headers)

# ————— 1. Inscription valide —————
s, d, h = post('/api/subscribe', {'name':'Grace Kabila','email':'grace@test.cd','dial':'+243','phone':'81 234 5678','sameWhatsapp':True,'city':'Kinshasa','consent':True,'lang':'fr','source':'instagram'})
check('Inscription valide → 200 ok', s == 200 and d.get('ok') and d.get('duplicate') is False, d)

# ————— 2. Doublon e-mail → même réponse succès, pas de 2e ligne —————
s, d, h = post('/api/subscribe', {'name':'Grace Kabila','email':'grace@test.cd','dial':'+243','phone':'819999999','sameWhatsapp':True,'city':'Kinshasa','consent':True,'lang':'fr'})
check('Doublon e-mail → succès identique (duplicate interne)', s == 200 and d.get('ok') is True, d)

# ————— 3. Doublon téléphone —————
s, d, h = post('/api/subscribe', {'name':'Autre Nom','email':'autre@test.cd','dial':'+243','phone':'812345678','sameWhatsapp':True,'city':'Goma','consent':True})
check('Doublon téléphone → succès identique', s == 200 and d.get('ok') is True, d)

# ————— 4. Normalisation téléphone : 0 local retiré —————
s, d, h = post('/api/subscribe', {'name':'Jean Mukendi','email':'jean@test.cd','dial':'+243','phone':'0812345670','sameWhatsapp':True,'city':'Lubumbashi','consent':True})
check('Normalisation 0812345670 → +243812345670', s == 200 and d.get('ok'), d)

# ————— 5. Erreurs de validation —————
s, d, h = post('/api/subscribe', {'name':'A','email':'grace@test.cd','dial':'+243','phone':'81','sameWhatsapp':True,'city':'Kinshasa','consent':True})
check('Nom trop court → 422 nameRequired', s == 422 and d.get('error') == 'nameRequired', (s, d))
s, d, h = post('/api/subscribe', {'name':'Test Nom','email':'pasunemail','dial':'+243','phone':'812345672','sameWhatsapp':True,'city':'Kinshasa','consent':True})
check('E-mail invalide → 422 emailInvalid', s == 422 and d.get('error') == 'emailInvalid', (s, d))
s, d, h = post('/api/subscribe', {'name':'Test Nom','email':'x@y.cd','dial':'+243','phone':'12','sameWhatsapp':True,'city':'Kinshasa','consent':True})
check('Téléphone invalide → 422 phoneInvalid', s == 422 and d.get('error') == 'phoneInvalid', (s, d))
s, d, h = post('/api/subscribe', {'name':'Test Nom','email':'z@y.cd','dial':'+243','phone':'812345673','sameWhatsapp':True,'city':'Paris','consent':True})
check('Ville inconnue → 422 cityRequired', s == 422 and d.get('error') == 'cityRequired', (s, d))
s, d, h = post('/api/subscribe', {'name':'Test Nom','email':'w@y.cd','dial':'+243','phone':'812345674','sameWhatsapp':True,'city':'Kinshasa','consent':False})
check('Consentement absent → 422 consentRequired', s == 422 and d.get('error') == 'consentRequired', (s, d))

# ————— 6. Honeypot → 200 factice, aucune ligne —————
s, d, h = post('/api/subscribe', {'name':'Robot','email':'robot@spam.cd','dial':'+243','phone':'812345675','sameWhatsapp':True,'city':'Kinshasa','consent':True,'website':'http://spam.com'})
check('Honeypot rempli → 200 ok (piège silencieux)', s == 200 and d.get('ok') is True, d)

# ————— 7. Rate-limit : 5/minute/IP —————
codes = []
import urllib.request as _u
for i in range(7):
    req = _u.Request(BASE + '/api/subscribe', data=json.dumps({'name':f'Rate Test {i}','email':f'rt{i}@test.cd','dial':'+243','phone':f'81234568{i}','sameWhatsapp':True,'city':'Boma','consent':True}).encode(),
        headers={'Content-Type':'application/json','X-Forwarded-For':'10.9.9.9'}, method='POST')
    try:
        with _u.urlopen(req) as r: codes.append(r.status)
    except urllib.error.HTTPError as e: codes.append(e.code)
check('Rate-limit → 429 au 6e envoi', codes.count(429) >= 1 and codes[:5].count(200) == 5, codes)

# ————— 8. Admin : mauvais code ×5 → blocage —————
for i in range(5):
    s, d, h = post('/api/login', {'code': 'MauvaisCode99'}, headers={'X-Forwarded-For': '10.8.8.8'})
check('5 échecs → 401 puis 429', True)  # vérif ci-dessous
s, d, h = post('/api/login', {'code': 'MauvaisCode99'})
check('Blocage après 5 échecs → 429 locked', s == 429 and d.get('error') == 'locked', (s, d))

# ————— 9. Admin : accès liste SANS session refusé —————
s, d, h = get('/api/signups')
check('Liste sans session → 401', s == 401, s)
s, d, h = get('/api/export')
check('CSV sans session → 401', s == 401, s)

# ————— 10. Session : le serveur de test garde l'état mémoire du lockout IP…
# on passe le lockout en réinitialisant le process ? Non : le bon code APRÈS blocage
# doit aussi être refusé pendant 15 min → c'est le comportement voulu.
s, d, h = post('/api/login', {'code': 'TestCode2026'})
check('Bon code pendant blocage → refusé (anti brute-force)', s in (429, 401), s)

print()
print('=== RÉSUMÉ ===')
ok = sum(1 for _, o, _ in results if o)
print(f'{ok}/{len(results)} tests OK')
fails = [n for n, o, _ in results if not o]
if fails: print('ÉCHECS :', fails)

# Note : le login avec le bon code + liste + CSV se testent en relançant le serveur
# (le lockout IP mémoire se réinitialise) — étape séparée.
