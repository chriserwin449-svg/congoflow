#!/usr/bin/env python3
# P1-2 — collecte de VRAIES photos (Wikimedia Commons, licences CC/PD),
# téléchargement, conversion WebP 4:5 (affiches) et 3:2 (fonds), CREDITS.md.
# Wikimedia autorise le téléchargement direct (attribution requise pour CC BY).
import json, subprocess, time, os, re, sys

UA = 'CongoFlowBot/1.0 (https://congoflow.example; dev@example.com)'
API = 'https://commons.wikimedia.org/w/api.php'
OUT = '/home/z/my-project/scripts/congoflow/images'
CRED = '/home/z/my-project/scripts/congoflow/CREDITS.md'

def api(params):
    for attempt in range(4):
        r = subprocess.run(['curl', '-sL', '--max-time', '40', '-A', UA, API + '?' + params],
                          capture_output=True, text=True).stdout
        try:
            d = json.loads(r)
            if 'error' not in d:
                return d
            err = d['error'].get('code', '')
            if 'too busy' in str(err) or 'ratelimit' in str(err):
                time.sleep(20 * (attempt + 1)); continue
        except Exception:
            time.sleep(10)
    return None

# ——— 1. recherche par thème (thèmes du prompt maître, en fr + en) ———
THEMES = [
    # (clé interne, requête commons)
    ('concert',   'African music festival crowd stage'),
    ('rumba',     'Congolese rumba concert'),
    ('nightlife', 'nightclub party dance Africa'),
    ('gospel',   'gospel choir singing church'),
    ('football',  'football fans stadium Africa'),
    ('fashion',   'African fashion wax fabric model'),
    ('food',      'African street food market'),
    ('conference','conference audience seminar Africa'),
    ('kinshasa',  'Kinshasa street city'),
    ('lubumbashi','Lubumbashi'),
    ('goma',      'Goma Kivu lake'),
    ('culture',   'African culture dance traditional festival'),
]

results = {}
for key, q in THEMES:
    d = api(f'action=query&generator=search&gsrsearch={subprocess.list2cmdline([q]).strip(chr(39))}&gsrnamespace=6&gsrlimit=8&prop=imageinfo&iiprop=url|extmetadata|size&format=json')
    if not d: print(f'! {key}: API occupée, on passe'); continue
    pages = d.get('query', {}).get('pages', {})
    cands = []
    for p in pages.values():
        ii = (p.get('imageinfo') or [{}])[0]
        w, h = ii.get('width', 0), ii.get('height', 0)
        if w < 1200 and h < 1200: continue            # grand côté ≥ 1200 px demandé (1600 si dispo)
        md = ii.get('extmetadata', {})
        lic = md.get('LicenseShortName', {}).get('value', '')
        # licences compatibles usage commercial : CC BY, CC BY-SA, CC0, Public domain
        if not re.search(r'CC (BY|BY-SA|0)|Public domain|CC0', lic, re.I): continue
        if re.search(r'ND|NC', lic, re.I): continue   # pas de NC/ND
        artist = re.sub(r'<[^>]+>', '', md.get('Artist', {}).get('value', '?')).strip()[:50] or '?'
        url = ii.get('url', '')
        pageurl = ii.get('descriptionurl', '')
        cands.append({'title': p['title'], 'url': url, 'page': pageurl, 'lic': lic, 'artist': artist, 'w': w, 'h': h})
    results[key] = cands
    print(f'{key}: {len(cands)} candidates utilisables')
    time.sleep(3)

json.dump(results, open('/tmp/commons-candidates.json', 'w'), ensure_ascii=False, indent=1)
print('→ /tmp/commons-candidates.json')
