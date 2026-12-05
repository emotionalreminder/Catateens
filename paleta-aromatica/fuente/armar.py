"""Arma paleta-aromatica/index.html (app de celular en ruso, kazajo y español) y el QR.
   Uso:  cd paleta-aromatica/fuente && python3 -I armar.py
   Fotos: las de los 27 aromas salen de la app de las nenas (index.html de la raíz), las del kit de la
   Store de Perfume / Caro Cuomo / Perfume Bar. Si en fuente/imgs hay un archivo con el nombre de la clave
   (ej. muguet.webp o cereza.png), se usa ese."""
import os, io, json, base64
from PIL import Image
import segno
AQUI = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(AQUI, '..', '..')
URL = 'https://emotionalreminder.github.io/Catateens/paleta-aromatica/'
STORE = os.path.join(R, 'store-perfume', 'fuente', 'imgs'); CARO = os.path.join(R, 'caro-cuomo', 'fuente', 'imgs')
PB = os.path.join(R, 'perfume-bar', 'fuente', 'imgs'); PROPIAS = os.path.join(AQUI, 'imgs')

# fotos de la app de las nenas (27 aromas), incrustadas en el index.html de la raíz
lin = [l for l in open(os.path.join(R, 'index.html'), encoding='utf-8').read().split('\n') if l.startswith('const IMGS =')][0]
NENAS = json.loads(lin[len('const IMGS ='):].strip().rstrip(';'))

# clave en la app -> ('nenas', clave) o (carpeta, archivo)
M = {'bergamota':('nenas','bergamota'), 'pera':('nenas','pera'), 'cereza':('nenas','cereza'), 'grosellas':('nenas','grosellas'),
     'especias':(STORE,'especias'), 'bruma':('nenas','bruma'), 'grass':(STORE,'grass'), 'nardo':('nenas','nardo'),
     'aromatico':(STORE,'aromatico_az'), 'muguet':(PROPIAS,'muguet'), 'peonia':('nenas','peonia'), 'rosas':('nenas','rosas'),
     'higo':('nenas','higo'), 'jazmin':('nenas','jazmin'), 'azahar':('nenas','azahar'), 'sandalo':(STORE,'sandalo_kit'),
     'cedro':('nenas','cedro'), 'musky':(CARO,'caro_musky'), 'tonka':('nenas','tonka'), 'vainilla':(STORE,'vainilla_kit'),
     'oriental':('nenas','oriental'), 'galaxolide':(PB,'e_galaxolide'), 'isoe':(PB,'e_iso_e_super'), 'hedione':(PB,'e_hedione')}

def abrir(k, v):
    for ext in ('webp', 'png', 'jpg', 'jpeg'):
        p = os.path.join(PROPIAS, f'{k}.{ext}')
        if os.path.exists(p): return Image.open(p)
    d, n = v
    if d == 'nenas':
        return Image.open(io.BytesIO(base64.b64decode(NENAS[n].split(',', 1)[1])))
    return Image.open(os.path.join(d, n + '.webp'))

def enc(im):
    im = im.convert('RGBA'); bb = im.getchannel('A').point(lambda v: 255 if v > 12 else 0).getbbox()
    if bb: im = im.crop(bb)
    im.thumbnail((520, 520), Image.LANCZOS); b = io.BytesIO(); im.save(b, 'WEBP', quality=80, method=4)
    return 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()

IM = {k: enc(abrir(k, v)) for k, v in M.items()}
fra = open(os.path.join(R, 'perfume-bar', 'fuente', 'fra_full.json'), encoding='utf-8').read().strip()
html = open(os.path.join(AQUI, 'app.html'), encoding='utf-8').read().replace('__IMGS__', json.dumps(IM)).replace('__FRA__', fra)
open(os.path.join(AQUI, '..', 'index.html'), 'w', encoding='utf-8').write(html)

qr = segno.make(URL, error='m')
qr.save(os.path.join(AQUI, '..', 'qr-paleta-aromatica.png'), scale=16, border=2, dark='#2F4A40')
qr.save(os.path.join(AQUI, '..', 'qr-paleta-aromatica.svg'), scale=10, border=2, dark='#2F4A40')
print('ok', round(len(html) / 1024), 'KB ·', URL)
