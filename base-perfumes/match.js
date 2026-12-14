/* Motor de match · Método Emotional Reminder
 * Base curada de perfumes (Fragrantica) + nuestras materias primas.
 * Uso en el navegador:
 *   <script src="../base-perfumes/match.js"></script>
 *   const ER = await BasePerfumes.cargar('../base-perfumes/');
 *   ER.buscar('sauvage')                       -> [{nombre, marca, salida, corazon, fondo, i}]
 *   ER.perfil([p1, p2], 'paraguay')            -> {materias:{id:%}, etapas:{s,c,f}, cobertura:[...]}
 *   ER.formula(perfil, {bergamota:'encanta', cuero:'no'}, {kit:'paraguay'})
 *        -> {etapas:{s,c,f}, notas:[{id,nombre,etapa,pct,match,voto}]}
 * Las referencias reales de las conversiones están en materias.json: NO se muestran a las participantes.
 */
(function (raiz) {
  const sinTilde = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  function crear(perfumes, conf) {
    const M = conf.materias, KITS = conf.kits, PESO_REF = conf.peso_referencia ?? 0.5;
    const RX = {};
    for (const k in M) RX[k] = M[k].notas.map(p => new RegExp(p.startsWith('^') ? p : esc(p)));
    const P = perfumes.map((p, i) => ({ nombre: p[0], marca: p[1], salida: p[2], corazon: p[3], fondo: p[4], i,
      _q: sinTilde(p[0] + ' ' + p[1]), _n: sinTilde(p[0]) }));
    const kitDe = kit => Array.isArray(kit) ? kit : (KITS[kit] || Object.keys(M));
    const materiasDeNota = (nota, kit) => { const n = nota.toLowerCase(); return kit.filter(k => RX[k].some(r => r.test(n))); };
    const esRef = (p, k) => M[k].referencia && M[k].referencia === p.nombre + ' · ' + p.marca;

    /* Búsqueda por texto libre: "sauvage", "la vie est belle lancome", "scandal jpg" */
    const ALIAS = { jpg: 'jean paul gaultier', ysl: 'yves saint laurent', 'd&g': 'dolce & gabbana', dyg: 'dolce & gabbana',
      ch: 'carolina herrera', ck: 'calvin klein', pr: 'paco rabanne', ad: 'adolfo dominguez', tf: 'tom ford', vr: 'viktor & rolf',
      lb: 'light blue', vs: "victoria's secret", 'victoria secret': "victoria's secret", cdg: 'comme des garcons', mfk: 'maison francis kurkdjian' };
    function buscar(q, max = 12) {
      let qq0 = ' ' + sinTilde(q).trim() + ' ';
      for (const a in ALIAS) qq0 = qq0.split(' ' + a + ' ').join(' ' + ALIAS[a] + ' ');
      const t = qq0.trim().split(/\s+/).filter(Boolean);
      if (!t.length) return [];
      const qq = t.join(' ');
      const res = [];
      for (const p of P) {
        if (!t.every(w => p._q.includes(w))) continue;
        let s = 0;
        if (p._n === qq || p._q === qq) s += 100;
        else if (p._n.startsWith(qq)) s += 50;
        else if (p._q.startsWith(qq)) s += 30;
        s -= p.nombre.length / 10;
        res.push([s, p]);
      }
      return res.sort((a, b) => b[0] - a[0]).slice(0, max).map(x => x[1]);
    }

    /* Perfil de la clienta a partir de los perfumes que usa */
    function perfil(lista, kit) {
      kit = kitDe(kit);
      const tot = {}, et = { s: 0, c: 0, f: 0 }, cobertura = [];
      const n = lista.length || 1;
      for (const p of lista) {
        const notas = [...p.salida, ...p.corazon, ...p.fondo];
        let acc = {}, hit = 0;
        for (const nota of notas) {
          const ks = materiasDeNota(nota, kit);
          if (ks.length) hit++;
          for (const k of ks) acc[k] = (acc[k] || 0) + 1 / ks.length;
        }
        let cub = hit / Math.max(1, notas.length);
        const s = Object.values(acc).reduce((a, b) => a + b, 0) || 1;
        for (const k in acc) acc[k] /= s;
        const refs = kit.filter(k => esRef(p, k));
        if (refs.length) { // usa justo el perfume que convertimos
          for (const k in acc) acc[k] *= (1 - PESO_REF);
          for (const k of refs) acc[k] = (acc[k] || 0) + PESO_REF / refs.length;
          cub = 1;
        }
        cobertura.push(cub);
        for (const k in acc) tot[k] = (tot[k] || 0) + acc[k] / n;
      }
      for (const k in tot) et[M[k].etapa] += tot[k];
      const materias = Object.fromEntries(Object.entries(tot).sort((a, b) => b[1] - a[1]));
      return { materias, etapas: et, cobertura };
    }

    /* Fórmula: perfil (lo que usa) + votos de la cata ('encanta' | 'poquito' | 'no').
     * opciones: kit, maxPorEtapa (3), pesoPerfil (0.5), limites de etapa. */
    function formula(pf, votos = {}, op = {}) {
      const kit = kitDe(op.kit), maxE = op.maxPorEtapa || 3, wP = op.pesoPerfil ?? 0.5;
      const LIM = op.limites || { s: [0.15, 0.40], c: [0.20, 0.45], f: [0.30, 0.55] };
      const BONO = { encanta: 1, poquito: 0.4, no: -99 };
      const hayVotos = Object.keys(votos).length > 0;
      // puntaje de cada materia
      const pts = {};
      const maxMatch = Math.max(0.0001, ...kit.map(k => pf.materias[k] || 0));
      for (const k of kit) {
        const m = (pf.materias[k] || 0) / maxMatch, v = votos[k];
        if (v === 'no') continue;
        const b = v ? BONO[v] : 0;
        const p = hayVotos ? wP * m + (1 - wP) * b : m;
        if (p > 0.05) pts[k] = p;
      }
      // reparto por etapa: según su perfil, dentro de rangos de perfumería.
      // La fórmula siempre queda completa: salida, corazón y fondo.
      let et = { ...pf.etapas };
      if (!(et.s + et.c + et.f)) et = { s: .3, c: .35, f: .35 };
      const sum0 = et.s + et.c + et.f;
      for (const e in et) et[e] = Math.min(LIM[e][1], Math.max(LIM[e][0], et[e] / sum0));
      const s1 = et.s + et.c + et.f;
      for (const e in et) et[e] = et[e] / s1;
      const elegibles = e => kit.filter(k => pts[k] && M[k].etapa === e).sort((a, b) => pts[b] - pts[a]).slice(0, maxE);
      const mejorDe = lista => lista.filter(k => votos[k] !== 'no')
        .sort((a, b) => (pts[b] || 0) - (pts[a] || 0) || (pf.materias[b] || 0) - (pf.materias[a] || 0))[0];
      const notas = [], avisos = [];
      const poner = (k, e, pct, extra = {}) => {
        const ya = notas.find(n => n.id === k);
        if (ya) { ya.pct += pct; Object.assign(ya, extra); return; }
        notas.push({ id: k, nombre: M[k].nombre, etapa: e, pct, match: pf.materias[k] || 0, voto: votos[k] || null, ...extra });
      };
      for (const e of ['s', 'f']) {
        let ks = elegibles(e);
        if (!ks.length) { // no eligió nada de esta etapa: va la que más se le parece
          const k = mejorDe(kit.filter(k => M[k].etapa === e));
          if (k) { ks = [k]; pts[k] = pts[k] || 1; avisos.push('Sin ' + (e === 's' ? 'salida' : 'fondo') + ' elegida: se agregó ' + M[k].nombre + '.'); }
        }
        const tot = ks.reduce((a, k) => a + pts[k], 0) || 1;
        for (const k of ks) poner(k, e, et[e] * pts[k] / tot);
      }
      const cor = elegibles('c');
      if (cor.length) {
        const tot = cor.reduce((a, k) => a + pts[k], 0) || 1;
        for (const k of cor) poner(k, 'c', et.c * pts[k] / tot);
      } else {
        // sin corazón: entra una base que ya es perfume terminado (conversión), que trae su propio corazón
        const conv = mejorDe(kit.filter(k => M[k].referencia));
        const k = conv || mejorDe(kit.filter(k => M[k].etapa === 'c'));
        if (k) {
          poner(k, M[k].etapa, et.c, { cubreCorazon: true });
          avisos.push('Sin corazón elegido: ' + M[k].nombre + (conv ? ' (perfume terminado) aporta el corazón.' : ' cubre el corazón.'));
        } else avisos.push('Fórmula incompleta: no hay corazón ni perfume terminado posible.');
      }
      // reordenar: salida, corazón, fondo
      const ord = n => n.cubreCorazon ? 1 : { s: 0, c: 1, f: 2 }[n.etapa];
      notas.sort((a, b) => ord(a) - ord(b));
      return { etapas: et, notas, avisos };
    }

    /* Pasar % a ml o gramos para un total (ej. 60 ml de concentrado) */
    const cantidades = (f, total) => f.notas.map(n => ({ ...n, cantidad: Math.round(n.pct * total * 10) / 10 }));

    return { perfumes: P, materias: M, kits: KITS, buscar, perfil, formula, cantidades };
  }

  async function cargar(ruta = '') {
    const [p, c] = await Promise.all([
      fetch(ruta + 'perfumes.json').then(r => r.json()),
      fetch(ruta + 'materias.json').then(r => r.json())]);
    return crear(p, c);
  }

  const api = { cargar, crear };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else raiz.BasePerfumes = api;
})(this);
