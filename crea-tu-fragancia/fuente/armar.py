"""Arma crea-tu-fragancia/index.html (app de celular, 25 ml en gramos) y el QR.
   Uso:  cd crea-tu-fragancia/fuente && python3 -I armar.py
   Estilos base: los de la Paleta aromática (fuente/base.css). Fotos: app de las nenas (index.html de la raíz),
   Store de Perfume, Caro Cuomo, Perfume Bar y AlixPartners. Si en fuente/imgs hay un archivo con el nombre
   de la clave (ej. orquidea.png), se usa ese."""
import os, io, json, base64
from PIL import Image
import segno
AQUI = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(AQUI, '..', '..')
URL = 'https://emotionalreminder.github.io/Catateens/crea-tu-fragancia/'
STORE = os.path.join(R, 'store-perfume', 'fuente', 'imgs'); CARO = os.path.join(R, 'caro-cuomo', 'fuente', 'imgs')
PB = os.path.join(R, 'perfume-bar', 'fuente', 'imgs'); ALIX = os.path.join(R, 'alixpartners', 'fuente', 'imgs'); PROPIAS = os.path.join(AQUI, 'imgs')
lin = [l for l in open(os.path.join(R, 'index.html'), encoding='utf-8').read().split('\n') if l.startswith('const IMGS =')][0]
NENAS = json.loads(lin[len('const IMGS ='):].strip().rstrip(';'))
N = lambda k: ('nenas', k)
M = {'bergamota':N('bergamota'), 'pera':N('pera'), 'cereza':N('cereza'), 'grosellas':N('grosellas'), 'grass':(STORE,'grass'),
     'bruma':N('bruma'), 'especias':(STORE,'especias'), 'pimienta':(ALIX,'especias'),
     'peonia':N('peonia'), 'rosas':N('rosas'), 'jazmin':N('jazmin'), 'nardo':N('nardo'), 'azahar':N('azahar'), 'muguet':(PROPIAS,'muguet'),
     'higo':N('higo'), 'aromatico':(STORE,'aromatico_az'), 'salvia':(ALIX,'salvia'),
     'sandalo':(STORE,'sandalo_kit'), 'cedro':N('cedro'), 'vetiver':N('vetiver'), 'tonka':N('tonka'), 'ambar':N('ambar'), 'cuero':N('cuero'),
     'cueroaz':N('oriental'), 'tabpim':(PB,'e_tabaco_pimienta'), 'tabaco':N('tabaco'), 'vainilla':(PB,'e_vainilla_praline'), 'vcrema':(STORE,'vainilla_kit'),
     'chipre':(CARO,'caro_gourmand'), 'gourmand':(CARO,'x_gourmand_caro'), 'orquidea':N('violeta'), 'gourorq':(PB,'p_violeta'),
     'hedione':(PB,'e_hedione'), 'isoe':(PB,'e_iso_e_super'), 'galaxolide':(PB,'e_galaxolide')}

def abrir(k, v):
    for ext in ('webp', 'png', 'jpg', 'jpeg'):
        p = os.path.join(PROPIAS, f'{k}.{ext}')
        if os.path.exists(p): return Image.open(p)
    d, n = v
    if d == 'nenas': return Image.open(io.BytesIO(base64.b64decode(NENAS[n].split(',', 1)[1])))
    for ext in ('webp', 'png'):
        p = os.path.join(d, f'{n}.{ext}')
        if os.path.exists(p): return Image.open(p)
    raise FileNotFoundError(n)

def enc(im):
    im = im.convert('RGBA'); bb = im.getchannel('A').point(lambda v: 255 if v > 12 else 0).getbbox()
    if bb: im = im.crop(bb)
    im.thumbnail((520, 520), Image.LANCZOS); b = io.BytesIO(); im.save(b, 'WEBP', quality=80, method=4)
    return 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()

IM = {k: enc(abrir(k, v)) for k, v in M.items()}
css = open(os.path.join(AQUI, 'base.css'), encoding='utf-8').read().replace('<style>', '', 1)
fra = open(os.path.join(R, 'perfume-bar', 'fuente', 'fra_full.json'), encoding='utf-8').read().strip()
html = open(os.path.join(AQUI, 'app.html'), encoding='utf-8').read().replace('__CSS__', css).replace('__IMGS__', json.dumps(IM)).replace('__FRA__', fra)
open(os.path.join(AQUI, '..', 'index.html'), 'w', encoding='utf-8').write(html)
qr = segno.make(URL, error='m')
qr.save(os.path.join(AQUI, '..', 'qr-crea-tu-fragancia.png'), scale=16, border=2, dark='#2F4A40')
print('ok', round(len(html) / 1024), 'KB ·', URL)
