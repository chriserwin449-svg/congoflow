#!/usr/bin/env python3
# QC visuel par lot : pour chaque lot, on garde les images sans filigrane/logo/texte.
import subprocess, os, json

LOTS = ['rumba', 'club', 'conf', 'foot', 'wax', 'gospel', 'gastro', 'roof', 'matadi', 'lubi', 'goma', 'kivu', 'boma', 'kisan', 'jazz', 'contes', 'photo', 'defile']
RAW = 'scripts/imgsearch/raw'
verdicts = {}
for lot in LOTS:
    files = [f'{RAW}/{lot}-{i}.jpg' for i in range(4) if os.path.exists(f'{RAW}/{lot}-{i}.jpg')]
    if not files: continue
    out = f'scripts/imgsearch/qc-{lot}.json'
    cmd = ['z-ai', 'vision', '-p',
           'Pour chaque image numérotée img1..imgN (dans l ordre), réponds en une ligne par image: '
           'OK si utilisable comme photo d evenement (nette, SANC filigrane, sans grand texte/logo incrusté, ambiance authentique, pas de plan bizarre), '
           'sinon KO + raison très courte. Format strict: "img1: OK", "img2: KO raison"...']
    cmd += ['-i'] + files
    cmd += ['-o', out]
    r = subprocess.run(cmd, capture_output=True, text=True, timeout=300)
    files_map = {i + 1: f for i, f in enumerate(files)}   # imgN -> fichier (1-based)
    try:
        d = json.load(open(out))
        txt = d['choices'][0]['message']['content']
        keep = []
        for line in txt.splitlines():
            if ': OK' in line:
                try:
                    idx = int(line.split(':')[0].replace('img', '').replace('imgN', '').strip())
                    if idx in files_map: keep.append(files_map[idx])
                except ValueError: pass
        verdicts[lot] = keep
        print(lot, '-> garde', keep)
    except Exception as e:
        print(lot, 'ERREUR QC:', e)
json.dump(verdicts, open('scripts/imgsearch/verdicts.json', 'w'))
print('TOTAL', sum(len(v) for v in verdicts.values()))
