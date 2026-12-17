#!/usr/bin/env python3
# P1-2 — sélection + téléchargement + conversion des VRAIES photos Commons.
# Choix : 1 photo par thème (la plus grande, la plus « événement »), crop 4:5
# (affiches, 1600 px) / 3:2 (fonds, 1680 px), WebP compressé, CREDITS.md.
import json, subprocess, os, re, time
from PIL import Image, ImageEnhance

CAND = json.load(open('/tmp/commons-candidates.json'))
OUT = '/home/z/my-project/scripts/congoflow/images'
os.makedirs(OUT, exist_ok=True)

# (clé, nom final affiche, usage)
POSTERS = [
    ('concert',   'r-poster-concert.webp', 'Affiche concerts (Rumba Nights, Live Jazz)'),
    ('rumba',     'r-poster-rumba.webp',   'Affiche rumba'),
    ('nightlife', 'r-poster-club.webp',    'Affiche soirées (Afro Vibes)'),
    ('gospel',    'r-poster-gospel.webp',  'Affiche gospel/église'),
    ('football',  'r-poster-foot.webp',    'Affiche football'),
    ('fashion',   'r-poster-wax.webp',    'Affiche mode/wax'),
    ('food',      'r-poster-food.webp',    'Affiche gastronomie'),
    ('conference','r-poster-conf.webp',   'Affiche conférences'),
    ('kinshasa',  'r-poster-kin.webp',    'Affiche Kinshasa'),
    ('lubumbashi','r-poster-lubi.webp',    'Affiche Lubumbashi'),
    ('goma',      'r-poster-goma.webp',    'Affiche Goma/Kivu'),
    ('culture',   'r-poster-culture.webp', 'Affiche culture/festival'),
]
# fonds paysage 3:2 (bandeaux landing + diaporama auth)
SCENES = [
    ('concert',  'r-scene-concert.webp', 'Fond bandeau « Pourquoi »'),
    ('culture',  'r-scene-culture.webp', 'Fond bandeau défilant'),
    ('nightlife','r-scene-night.webp',  'Fond bandeau défilant'),
    ('food',     'r-scene-food.webp',   'Fond bandeau défilant'),
]

credits = []
def process(key, fname, usage, ratio):   # ratio = '4:5' ou '3:2'
    cands = CAND.get(key) or []
    if not cands:
        print(f'! {key}: pas de candidate — placeholder requis')
        return None
    im = None; c = None
    for c in cands:          # essaie chaque candidate jusqu'à une image valide
        url = c['url'].split('?')[0]
        raw = os.path.join(OUT, '_raw_' + fname + '.img')
        subprocess.run(['curl', '-sL', '--max-time', '120', '-A', 'CongoFlowBot/1.0 (https://congoflow.example)', url, '-o', raw])
        time.sleep(45)
        try:
            if os.path.exists(raw) and os.path.getsize(raw) > 30_000:
                im = Image.open(raw).convert('RGB')
                break
        except Exception:
            pass
    if im is None:
        print(f'! {key}: aucune image valide téléchargée'); return None
    W, H = im.size
    # crop centré au ratio demandé
    if ratio == '4:5':
        tw = int(min(W, H * 4 / 5)); th = int(tw * 5 / 4)
    else:  # 3:2
        tw = int(min(W, H * 3 / 2)); th = int(tw * 2 / 3)
    x = (W - tw) // 2; y = (H - th) // 2
    im = im.crop((x, y, x + tw, y + th))
    # étalonnage léger uniforme : chaleur + contraste doux (autorisé, pas de retouche lourde)
    im = ImageEnhance.Color(im).enhance(1.06)
    im = ImageEnhance.Contrast(im).enhance(1.04)
    # limite de taille : affiches 1600 px grand côté, fonds 1680
    maxside = 1600 if ratio == '4:5' else 1680
    if max(im.size) > maxside:
        s = maxside / max(im.size)
        im = im.resize((int(im.width * s), int(im.height * s)), Image.LANCZOS)
    out = os.path.join(OUT, fname)
    im.save(out, 'WEBP', quality=82, method=6)
    os.remove(raw)
    credits.append((fname, im.size, usage, c['page'], c['artist'], c['lic']))
    print(f'✓ {fname} {im.size} ← {c["title"][:60]} ({c["lic"]})')
    return out

for key, fname, usage in POSTERS:  process(key, fname, usage, '4:5')
for key, fname, usage in SCENES:   process(key, fname, usage, '3:2')

# CREDITS.md
lines = ['# CREDITS.md — Images CongoFlow (V1.4)', '',
         'Toutes les images ci-dessous sont des **photographies réelles** (aucune image générée par IA),',
         'issues de Wikimedia Commons sous licences permettant l’usage commercial (CC BY / CC BY-SA / CC0 / domaine public).',
         'Chaque photo est créditée : pour CC BY / CC BY-SA, l’attribution est requise (nom de l’auteur, lien, licence).',
         '', '| Fichier | Dimensions | Usage | Page source | Photographe | Licence |', '|---|---|---|---|---|---|']
for fname, size, usage, page, artist, lic in credits:
    lines.append(f'| {fname} | {size[0]}×{size[1]} | {usage} | {page} | {artist} | {lic} |')
lines.append('')
lines.append('Étalonnage : léger traitement uniforme (chaleur +5 %, contraste +4 %) appliqué à toutes les photos pour l’harmonie visuelle — aucune retouche lourde.')
open('/home/z/my-project/scripts/congoflow/CREDITS.md', 'w', encoding='utf-8').write('\n'.join(lines))
print(f'\n{len(credits)} photos réelles traitées + CREDITS.md ✓')
