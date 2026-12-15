#!/usr/bin/env python3
# Télécharge la 2e vague + QC de ces nouveaux lots.
import json, os, urllib.request, ssl, subprocess

OUT = 'scripts/imgsearch/raw'
ctx = ssl.create_default_context()
lots = ['rumba2', 'conf2', 'wax2', 'gospel2', 'gastro2', 'matadi2', 'lubi2', 'contes2', 'photo2']
for lot in lots:
    data = json.load(open(f'scripts/imgsearch/{lot}.json'))
    urls = [r['original_url'] for r in data.get('results', []) if r.get('original_url')]
    for i, url in enumerate(urls[:4]):
        ext = os.path.splitext(url)[1] or '.jpg'
        dest = f'{OUT}/{lot}-{i}{ext}'
        if os.path.exists(dest): continue
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(req, timeout=30, context=ctx) as r, open(dest, 'wb') as w:
                w.write(r.read())
            if os.path.getsize(dest) < 8000: os.remove(dest)
        except Exception: pass

# QC de la 2e vague
verdicts = json.load(open('scripts/imgsearch/verdicts.json'))
for lot in lots:
    files = [f'{OUT}/{lot}-{i}.jpg' for i in range(4) if os.path.exists(f'{OUT}/{lot}-{i}.jpg')]
    if not files: continue
    out = f'scripts/imgsearch/qc-{lot}.json'
    cmd = ['z-ai', 'vision', '-p',
           'Pour chaque image numérotée img1..imgN (dans l ordre), réponds en une ligne par image: '
           'OK si utilisable comme photo d evenement (nette, SANS filigrane, sans grand texte/logo incrusté, ambiance authentique), '
           'sinon KO + raison très courte. Format strict: "img1: OK", "img2: KO raison"...']
    cmd += ['-i'] + files + ['-o', out]
    subprocess.run(cmd, capture_output=True, text=True, timeout=300)
    files_map = {i + 1: f for i, f in enumerate(files)}
    try:
        txt = json.load(open(out))['choices'][0]['message']['content']
        keep = []
        for line in txt.splitlines():
            if ': OK' in line:
                try:
                    idx = int(line.split(':')[0].replace('img', '').replace('imgN', '').strip())
                    if idx in files_map: keep.append(files_map[idx])
                except ValueError: pass
        verdicts[lot] = keep
        print(lot, '-> garde', [os.path.basename(k) for k in keep])
    except Exception as e:
        print(lot, 'ERREUR:', e)
json.dump(verdicts, open('scripts/imgsearch/verdicts.json', 'w'))
print('TOTAL OK:', sum(len(v) for v in verdicts.values()))
