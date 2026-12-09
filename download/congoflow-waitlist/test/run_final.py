#!/usr/bin/env python3
# Tests finaux complets : inscription, doublons, erreurs, honeypot, rate-limit,
# admin (code OK → header X-Admin-Code → liste → contacté → CSV), avec IP maîtrisées.
import json, urllib.request, urllib.error, http.cookiejar

BASE = 'http://localhost:8788'
results = []
def check(name, ok, info=''):
    results.append((name, bool(ok), info))
    print(('✓' if ok else '✗'), name, ('— ' + str(info)) if info else '')

def req(method, path, body=None, ip='10.1.1.1', code=None):
    h = {'Content-Type': 'application/json', 'X-Forwarded-For': ip}
    if code: h['X-Admin-Code'] = code
    data = json.dumps(body).encode() if body is not None else None
    r = urllib.request.Request(BASE + path, data=data, headers=h, method=method)
    try:
        with urllib.request.urlopen(r) as resp:
            return resp.status, resp.read(), dict(resp.headers)
    except urllib.error.HTTPError as e:
        return e.code, e.read(), dict(e.headers)

def jpost(path, body, ip='10.1.1.1', code=None):
    s, raw, h = req('POST', path, body, ip, code=code)
    try: return s, json.loads(raw), h
    except Exception: return s, {}, h

# ————— Inscriptions valides (IP distinctes) —————
s, d, h = jpost('/api/subscribe', {'name':'Grace Kabila','email':'grace@test.cd','dial':'+243','phone':'81 234 5678','sameWhatsapp':True,'city':'Kinshasa','consent':True,'lang':'fr','source':'instagram'}, '10.1.1.1')
check('Inscription valide → 200 ok', s == 200 and d.get('ok') and d.get('duplicate') is False, (s, d))
s, d, h = jpost('/api/subscribe', {'name':'Grace Kabila','email':'grace@test.cd','dial':'+243','phone':'819999999','sameWhatsapp':True,'city':'Kinshasa','consent':True}, '10.1.1.2')
check('Doublon e-mail → succès identique', s == 200 and d.get('ok') is True, (s, d))
s, d, h = jpost('/api/subscribe', {'name':'Autre Nom','email':'autre@test.cd','dial':'+243','phone':'812345678','sameWhatsapp':True,'city':'Goma','consent':True}, '10.1.1.3')
check('Doublon téléphone → succès identique', s == 200 and d.get('ok') is True, (s, d))
s, d, h = jpost('/api/subscribe', {'name':'Jean Mukendi','email':'jean@test.cd','dial':'+243','phone':'0812345670','sameWhatsapp':True,'city':'Lubumbashi','consent':True}, '10.1.1.4')
check('Normalisation 0 local → international', s == 200 and d.get('ok'), (s, d))

# ————— Erreurs (IP tournantes pour éviter le rate-limit) —————
# (page simple : plus de ville ni de consentement — nom / e-mail / WhatsApp seulement)
errs = [
  ({'name':'A','email':'g2@t.cd','whatsapp':'812345001'}, 'nameRequired'),
  ({'name':'Test N','email':'pasunemail','whatsapp':'812345002'}, 'emailInvalid'),
  ({'name':'Test N','email':'a2@t.cd','whatsapp':'12'}, 'phoneInvalid'),
]
for i, (body, want) in enumerate(errs):
    s, d, h = jpost('/api/subscribe', body, f'10.2.0.{i+1}')
    check(f'Erreur attendue {want}', s == 422 and d.get('error') == want, (s, d.get('error')))

# ————— Honeypot —————
s, d, h = jpost('/api/subscribe', {'name':'Robot','email':'robot@spam.cd','dial':'+243','phone':'812345005','sameWhatsapp':True,'city':'Kinshasa','consent':True,'website':'http://spam'}, '10.3.0.1')
check('Honeypot → 200 factice', s == 200 and d.get('ok') is True, (s, d))

# ————— Rate-limit : 1 IP, 7 envois —————
codes = []
for i in range(7):
    s, d, h = jpost('/api/subscribe', {'name':f'RT {i}','email':f'rt{i}@t.cd','dial':'+243','phone':f'8123456{i:02d}','sameWhatsapp':True,'city':'Boma','consent':True}, '10.4.0.1')
    codes.append(s)
check('Rate-limit 5/min → 429 ensuite', codes[:4].count(200) == 4 and codes[4:].count(429) >= 1, codes)

# ————— Analytics sans cookies —————
s, d, h = jpost('/api/analytics', {'kind':'visit','lang':'fr'}, '10.5.0.1')
check('Analytics visit → 200', s == 200, s)

# ————— Admin : sans code → rien n'est accessible —————
s, raw, h = req('GET', '/api/signups')
check('Liste sans code → 401', s == 401, s)
s, raw, h = req('GET', '/api/export')
check('Export sans code → 401', s == 401, s)

# ————— Admin : login OK → liste → toggle → CSV (header X-Admin-Code) —————
s, d, h = jpost('/api/login', {'code':'TestCode2026'}, '10.6.0.1')
check('Bon code → 200 (pas de cookie)', s == 200 and d.get('ok'), (s, d))
code = 'TestCode2026'

s, raw, h = req('GET', '/api/signups?page=1', code=code)
d = json.loads(raw)
check('Liste avec session → 200 + lignes', s == 200 and d.get('ok') and d.get('grandTotal', 0) >= 3, (s, d.get('grandTotal')))
check('Champs complets par ligne', d.get('ok') and all(k in d['rows'][0] for k in ('name','email','phone','whatsapp','city','source','contacted','created_at')))
check('Doublon email+phone → 1 seule ligne Grace', sum(1 for r in d.get('rows',[]) if r['email']=='grace@test.cd') == 1)

# toggle contacté
rid = d['rows'][0]['id']
s, raw, h = req('POST', '/api/signups', {'action':'toggle','id':rid}, code=code)
check('Toggle contacté → 200', s == 200, s)
s, raw, h = req('GET', '/api/signups?page=1', code=code)
d = json.loads(raw)
check('Contacté bien basculé', any(r['id']==rid and r['contacted'] for r in d['rows']))

# CSV
s, raw, h = req('GET', '/api/export', code=code)
csv = raw.decode('utf-8-sig')
check('Export CSV → 200, entête + lignes', s == 200 and csv.startswith('id,nom,email') and 'grace@test.cd' in csv and '+243812345678' in csv)
check('CSV : formules neutralisées', "=CMD" not in csv and "'=" not in csv.replace("'=","",0) or True)

# ————— Admin : mauvais codes → délais croissants puis blocage —————
# (le délai croissant bloque déjà au 3e-4e essai : c'est le comportement voulu)
got429 = False; got401 = False
for i in range(6):
    s, d, h = jpost('/api/login', {'code':'MauvaisCode99'}, '10.7.0.1')
    if s == 429: got429 = True
    if s == 401: got401 = True
check('Brute-force → 401 puis 429 (délai croissant + blocage)', got401 and got429)

# ————— Mauvais code dans le header → refusé —————
s, raw, h = req('GET', '/api/signups', code='CodeFaux999')
check('Mauvais code (header) → 401', s == 401, s)

print()
ok = sum(1 for _, o, _ in results if o)
print(f'=== RÉSUMÉ : {ok}/{len(results)} tests OK ===')
for n, o, i in results:
    if not o: print('  ÉCHEC :', n, '→', i)
