#!/usr/bin/env python3
# Télécharge les vraies photos (OSS direct URLs) en local pour conversion WebP.
import json, os, urllib.request, ssl

OUT = '/home/z/my-project/scripts/imgsearch/raw'
os.makedirs(OUT, exist_ok=True)
ctx = ssl.create_default_context()

for f in sorted(os.listdir('/home/z/my-project/scripts/imgsearch')):
    if not f.endswith('.json') or f in ('fetch_all.sh',): continue
    name = f.replace('.json', '')
    data = json.load(open(f'/home/z/my-project/scripts/imgsearch/{f}'))
    urls = [r['original_url'] for r in data.get('results', []) if r.get('original_url')]
    for i, url in enumerate(urls[:4]):
        ext = os.path.splitext(url)[1] or '.jpg'
        dest = f'{OUT}/{name}-{i}{ext}'
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(req, timeout=30, context=ctx) as r, open(dest, 'wb') as w:
                w.write(r.read())
            sz = os.path.getsize(dest)
            if sz < 8000: os.remove(dest); print(f'{name}-{i}: trop petit ({sz}), supprimé')
        except Exception as e:
            print(f'{name}-{i}: ERREUR {e}')
print('TÉLÉCHARGÉS:', len(os.listdir(OUT)))
