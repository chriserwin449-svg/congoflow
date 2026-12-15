# CongoFlow — Icônes PWA (logo vectorisé, PNG 192/512, fond blanc cassé)
import io
import cairosvg
from PIL import Image

def make(size, path):
    png = cairosvg.svg2png(url='/home/z/my-project/scripts/congoflow/logo/logo-ink.svg',
                           output_width=size, output_height=size,
                           background_color='#F7F4EF')
    im = Image.open(io.BytesIO(png)).convert('RGBA')
    im.save(path, 'PNG')
    print('OK', path, im.size)

make(192, '/home/z/my-project/scripts/congoflow/images/icon-192.png')
make(512, '/home/z/my-project/scripts/congoflow/images/icon-512.png')
