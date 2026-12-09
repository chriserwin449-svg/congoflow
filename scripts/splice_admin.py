#!/usr/bin/env python3
"""Remplace le bloc <script>…</script> de la page admin par le nouveau JS."""
P = '/home/z/my-project/scripts/congoflow-waitlist/public/admin/index.html'
JS = '/home/z/my-project/scripts/admin-new.js'

html = open(P, encoding='utf-8').read()
js = open(JS, encoding='utf-8').read().strip()

assert html.count('<script>') == 1, f"attendu 1 bloc <script>, trouvé {html.count('<script>')}"
pre, rest = html.split('<script>', 1)
_, post = rest.split('</script>', 1)

open(P, 'w', encoding='utf-8').write(pre + '<script>\n' + js + '\n</script>' + post)
print('bloc <script> remplacé, page admin mise à jour')
