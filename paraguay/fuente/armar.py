# Arma paraguay/index.html (visitas), paraguay/cata/index.html (catas en evento) y paraguay/grupo/index.html (cata en grupo, tablet).
# Uso: cd paraguay/fuente && python3 -I armar.py [URL_DEL_SCRIPT]
import os, io, sys, json, base64
from PIL import Image
AQUI = os.path.dirname(os.path.abspath(__file__)); R = os.path.join(AQUI, '..', '..')
BP = os.path.join(R, 'base-perfumes')
kit = json.load(open(os.path.join(AQUI, 'kit.json')))
img = json.load(open(os.path.join(AQUI, 'kit_imgs.json')))
IM = {}
for k, uri in img.items():
    im = Image.open(io.BytesIO(base64.b64decode(uri.split(',', 1)[1]))).convert('RGBA'); im.thumbnail((420, 420))
    b = io.BytesIO(); im.save(b, 'WEBP', quality=76); IM[k] = 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()
LG = {}
for k, f in [('completo','logo_completo'),('circular','logo_circular'),('er','logo_er'),('er_claro','logo_er_claro')]:
    LG[k] = 'data:image/png;base64,' + base64.b64encode(open(os.path.join(AQUI, 'logos', f + '.png'), 'rb').read()).decode()
url = sys.argv[1] if len(sys.argv) > 1 else open(os.path.join(AQUI, 'script_url.txt')).read().strip() if os.path.exists(os.path.join(AQUI, 'script_url.txt')) else ''
MQ = {}
for k in ['windsor','edimburgo','cardiff','balmoral']:
    MQ[k] = 'data:image/webp;base64,' + base64.b64encode(open(os.path.join(AQUI, 'maquinas', k + '.webp'), 'rb').read()).decode()

# ---- motor de fórmulas y base curada ----
MOTOR = open(os.path.join(BP, 'match.js')).read().replace('</script', '<\\/script')
AUTOR = open(os.path.join(BP, 'autor.js')).read().replace('</script', '<\\/script')
MAT = json.load(open(os.path.join(BP, 'materias.json')))
BASE = json.load(open(os.path.join(BP, 'perfumes.json')))
POR = {(p[0], p[1]): p for p in BASE}
# los 23 perfumes de tapa rosa → su ficha en la base curada
TAPA = {1:('Scandal','Jean Paul Gaultier'), 2:('Libre','Yves Saint Laurent'), 3:('212 Sexy','Carolina Herrera'), 4:('Tobacco Absolute','Molton Brown'),
  5:('Oud Wood','Tom Ford'), 6:('Sauvage','Dior'), 7:('Alien','Mugler'), 8:('Invictus Intense','Paco Rabanne'), 9:('Bleu de Chanel Eau de Parfum','Chanel'),
  10:('Invictus','Paco Rabanne'), 11:('Tobacco Vanille','Tom Ford'), 12:('Scandal pour Homme','Jean Paul Gaultier'), 13:('Fame','Paco Rabanne'), 14:('Santal 33','Le Labo'),
  15:('Erba Pura','Xerjoff'), 16:('Black Orchid','Tom Ford'), 17:('Tuscan Leather','Tom Ford'), 18:('La Vie Est Belle','Lancôme'), 19:('Mandarino di Amalfi','Tom Ford'),
  20:('Rose Prick','Tom Ford'), 21:('Y Eau de Parfum','Yves Saint Laurent'), 22:('Arabians Tonka','Montale'), 23:('Lost Cherry','Tom Ford')}
mini, idx = [], {}
def sumar(k):
    if k not in idx: idx[k] = len(mini); mini.append(POR[k])
    return idx[k]
tapa = {n: sumar(k) for n, k in TAPA.items()}
for m in MAT['materias'].values():
    if m.get('referencia'): sumar(tuple(m['referencia'].split(' · ')))
MINI = {'perfumes': mini, 'tapa': tapa}

panel = open(os.path.join(AQUI, 'panel.js')).read().replace('__MAQUINAS__', json.dumps(MQ))
comun = lambda h: (h.replace('__IMGS__', json.dumps(IM)).replace('__LOGOS__', json.dumps(LG)).replace('__KIT__', json.dumps(kit, ensure_ascii=False))
  .replace('/*__MOTOR__*/', MOTOR).replace('/*__AUTOR__*/', AUTOR).replace('__MAT__', json.dumps(MAT, ensure_ascii=False)).replace('__MINI__', json.dumps(MINI, ensure_ascii=False))
  .replace('__SCRIPT_URL__', url))
html = comun(open(os.path.join(AQUI, 'app.html')).read().replace('/*__PANEL__*/', panel)
  .replace('__PERFUMES__', open(os.path.join(AQUI, 'perfumes.json')).read()).replace('__FRA__', open(os.path.join(R, 'caro-cuomo', 'fuente', 'fra_full.json')).read().strip()))
open(os.path.join(AQUI, '..', 'index.html'), 'w').write(html)
print('visitas ok', round(len(html)/1024), 'KB', '· script:', url or '(sin configurar)')
if os.path.exists(os.path.join(AQUI, 'cata.html')):
    os.makedirs(os.path.join(AQUI, '..', 'cata'), exist_ok=True)
    import re
    css = re.search(r'<style>(.*?)</style>', open(os.path.join(AQUI, 'app.html')).read(), re.S).group(1)
    h2 = comun(open(os.path.join(AQUI, 'cata.html')).read().replace('/*__CSS__*/', css))
    open(os.path.join(AQUI, '..', 'cata', 'index.html'), 'w').write(h2)
    print('cata ok', round(len(h2)/1024), 'KB')
if os.path.exists(os.path.join(AQUI, 'grupo.html')):
    os.makedirs(os.path.join(AQUI, '..', 'grupo'), exist_ok=True)
    import re
    css = re.search(r'<style>(.*?)</style>', open(os.path.join(AQUI, 'app.html')).read(), re.S).group(1)
    h3 = comun(open(os.path.join(AQUI, 'grupo.html')).read().replace('/*__CSS__*/', css).replace('__PERFUMES__', open(os.path.join(AQUI, 'perfumes.json')).read()))
    open(os.path.join(AQUI, '..', 'grupo', 'index.html'), 'w').write(h3)
    print('grupo ok', round(len(h3)/1024), 'KB')
if os.path.exists(os.path.join(AQUI, 'marketplace.html')):
    import re
    os.makedirs(os.path.join(AQUI, '..', 'marketplace'), exist_ok=True)
    css = re.search(r'<style>(.*?)</style>', open(os.path.join(AQUI, 'app.html')).read(), re.S).group(1)
    f = os.path.join(AQUI, 'marketplace_url.txt'); murl = open(f).read().strip() if os.path.exists(f) else ''
    h4 = comun(open(os.path.join(AQUI, 'marketplace.html')).read().replace('/*__CSS__*/', css)).replace('__MKT_URL__', murl)
    open(os.path.join(AQUI, '..', 'marketplace', 'index.html'), 'w').write(h4)
    print('marketplace ok', round(len(h4)/1024), 'KB', '· planilla:', murl or '(sin configurar)')
