#!/usr/bin/env python3
# Convertit les vraies photos validées en w-poster-*.webp (pipeline CongoFlow).
# Recadrage 4:5 (focus centre) + 900px de large, qualité 82.
from PIL import Image
import json, os

assign = json.load(open('scripts/imgsearch/assign.json'))
DEST = 'scripts/congoflow/images'
os.makedirs(DEST, exist_ok=True)

# mapping thème -> nom de poster existant à REMPLACER (les noms ne changent pas :
# demo.js garde img: 'rumba' etc. → w-poster-rumba.webp est simplement remplacé)
THEME_TO_POSTER = {
  'rumba': 'rumba', 'club': 'club', 'conf': 'conf', 'foot': 'foot', 'wax': 'wax',
  'gospel': 'gospel', 'gastro': 'gastro', 'roof': 'roof', 'matadi': 'matadi',
  'lubi': 'lubi', 'goma': 'goma', 'kivu': 'kivu', 'boma': 'boma', 'kisan': 'kisan',
  'jazz': 'club2',     # Live Jazz au Sous-Sol : nouvelle image dédiée
  'contes': 'club3',  # Soirée Contes & Poésie : nouvelle image dédiée
  'photo': 'conf2',   # Atelier Photographie : nouvelle image dédiée
  'defile': 'wax2',   # Salon du Pagne Mbuji : 2e image wax
}
# événements partageant une image (e9 jazz, e10 photo, e11 contes, e20 defile)
EXTRA_IMG = {}        # sera rempli par le script demo patch

W, H = 900, 1125      # 4:5
for theme, files in assign.items():
    for i, src in enumerate(files[:2]):   # max 2 par thème (variantes)
        poster = THEME_TO_POSTER[theme] if i == 0 else None
        if poster is None:
            continue
        im = Image.open(src).convert('RGB')
        w, h = im.size
        # recadrage centre 4:5
        if w / h > 4 / 5:
            nw = int(h * 4 / 5); x = (w - nw) // 2; im = im.crop((x, 0, x + nw, h))
        else:
            nh = int(w * 5 / 4); y = (h - nh) // 2; im = im.crop((0, y, w, y + nh))
        im = im.resize((W, H), Image.LANCZOS)
        dest = f'{DEST}/w-poster-{poster}.webp'
        im.save(dest, 'WEBP', quality=82, method=6)
        print(f'{poster} <- {os.path.basename(src)} ({w}x{h} → {W}x{H}) {os.path.getsize(dest)//1024} Ko')
