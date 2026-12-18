/* Motor de match · Método Emotional Reminder
 * Base curada de perfumes (Fragrantica) + nuestras materias primas.
 * Uso en el navegador:
 *   <script src="../base-perfumes/match.js"></script>
 *   const ER = await BasePerfumes.cargar('../base-perfumes/');
 *   ER.buscar('sauvage')                       -> [{nombre, marca, salida, corazon, fondo, i}]
 *   ER.perfil([p1, p2], 'paraguay')            -> {materias:{id:%}, etapas:{s,c,f}, cobertura:[...]}
 * Proceso:
 *   1) ER.perfil([p1, p2], 'paraguay')  análisis de los perfumes que usa
 *   2) votos de la cata: {peonia:'encanta', cuero:'no', higo:{voto:'poquito', recuerdo:'la casa de mi abuela'}}
 *   3) ER.sugerida(perfil, votos, {unidad:'cata_paraguay'})  -> fórmula (modo sugerido)
 *      ER.perfumista(votos, {unidad:'cata_paraguay'})        -> notas y cantidades para explorar (modo ser perfumista)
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

    const tipo = k => M[k].tipo || (M[k].referencia ? 'base' : 'nota');
    const votoDe = (votos, k) => { const v = votos[k]; return typeof v === 'string' ? v : (v && v.voto) || null; };
    const recuerdoDe = (votos, k) => { const v = votos[k]; return v && typeof v === 'object' ? (v.recuerdo || v.emocion || null) : null; };
    const unidad = u => (conf.unidades || {})[u] || {};

    /* Vector de un perfume sobre nuestras materias (notas y bases; las moléculas van aparte) */
    function vector(p, kit, conRef = true) {
      const ks0 = kit.filter(k => tipo(k) !== 'molecula');
      const notas = [...p.salida, ...p.corazon, ...p.fondo];
      let acc = {}, hit = 0;
      for (const nota of notas) {
        const ks = materiasDeNota(nota, ks0);
        if (ks.length) hit++;
        for (const k of ks) acc[k] = (acc[k] || 0) + 1 / ks.length;
      }
      let cub = hit / Math.max(1, notas.length);
      const s = Object.values(acc).reduce((a, b) => a + b, 0) || 1;
      for (const k in acc) acc[k] /= s;
      const refs = conRef ? ks0.filter(k => esRef(p, k)) : [];
      if (refs.length) { // usa justo el perfume que convertimos
        for (const k in acc) acc[k] *= (1 - PESO_REF);
        for (const k of refs) acc[k] = (acc[k] || 0) + PESO_REF / refs.length;
        cub = 1;
      }
      // afinidad con las moléculas (para decidir fijadores)
      const mol = {};
      for (const k of kit.filter(k => tipo(k) === 'molecula'))
        mol[k] = notas.filter(n => RX[k].some(r => r.test(n.toLowerCase()))).length / Math.max(1, notas.length);
      return { acc, cub, mol };
    }

    /* PASO 1 · Análisis de los perfumes que usa */
    /* lista: perfumes, o {p, peso} para pesar cada uno (ej. tapa rosa: encanta 1 · gusta 0.6 · poquito 0.3) */
    function perfil(lista, kit) {
      kit = kitDe(kit);
      const tot = {}, et = { s: 0, c: 0, f: 0 }, cobertura = [], mol = {};
      const items = lista.map(x => x && x.p ? x : { p: x, peso: 1 }).filter(x => x.p && x.peso > 0);
      const n = items.reduce((a, x) => a + x.peso, 0) || 1;
      for (const { p, peso } of items) {
        const v = vector(p, kit);
        cobertura.push(v.cub);
        for (const k in v.acc) tot[k] = (tot[k] || 0) + v.acc[k] * peso / n;
        for (const k in v.mol) mol[k] = (mol[k] || 0) + v.mol[k] * peso / n;
      }
      lista = items.map(x => x.p);
      for (const k in tot) et[M[k].etapa] += tot[k];
      const materias = Object.fromEntries(Object.entries(tot).sort((a, b) => b[1] - a[1]));
      return { materias, etapas: et, cobertura, moleculas: mol, perfumes: lista.map(p => p.nombre + ' · ' + p.marca) };
    }

    /* Cada base (conversión) como perfume completo: qué notas trae y cómo reparte salida/corazón/fondo */
    const BASES = {};
    for (const k in M) if (M[k].referencia) {
      const p = P.find(p => p.nombre + ' · ' + p.marca === M[k].referencia);
      if (!p) continue;
      const n = p.salida.length + p.corazon.length + p.fondo.length || 1;
      BASES[k] = { perfume: p, etapas: { s: p.salida.length / n, c: p.corazon.length / n, f: p.fondo.length / n } };
    }
    const coseno = (a, b) => {
      let ab = 0, aa = 0, bb = 0;
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const x = a[k] || 0, y = b[k] || 0; ab += x * y; aa += x * x; bb += y * y; }
      return aa && bb ? ab / Math.sqrt(aa * bb) : 0;
    };

    /* PASO 3 · Modo sugerido: la fórmula
     * pf = perfil(...) · votos = {id: 'encanta'|'poquito'|'no'} o {id: {voto, recuerdo}}
     * op: {kit | unidad, total, maxPorEtapa, pesoPerfil, topeNota, topeBase} */
    function sugerida(pf, votos = {}, op = {}) {
      const U = unidad(op.unidad);
      const kit = kitDe(op.kit || U.kit), maxE = op.maxPorEtapa || 3, wP = op.pesoPerfil ?? 0.5;
      const TOPE = { nota: op.topeNota ?? 0.25, base: op.topeBase ?? 0.5, molecula: 0.12 };
      const LIM = op.limites || { s: [0.15, 0.40], c: [0.20, 0.45], f: [0.30, 0.55] };
      const BONO = { encanta: 1, gusta: 0.7, poquito: 0.4 };
      const vt = k => votoDe(votos, k);
      const hayVotos = kit.some(k => vt(k));
      const avisos = [];

      // 3a · Personalidad: notas agrupadas de sus perfumes que matchean con lo nuestro + votos de la cata
      const maxM = Math.max(1e-4, ...kit.map(k => pf.materias[k] || 0));
      const T = {};
      for (const k of kit) {
        if (tipo(k) === 'molecula' || vt(k) === 'no') continue;
        const m = (pf.materias[k] || 0) / maxM, b = BONO[vt(k)] || 0;
        const t = hayVotos ? wP * m + (1 - wP) * b : m;
        if (t > 0.05) T[k] = t;
      }
      const sumT = Object.values(T).reduce((a, b) => a + b, 0) || 1;
      const Tn = Object.fromEntries(Object.entries(T).map(([k, v]) => [k, v / sumT]));

      // etapas objetivo según su personalidad, dentro de rangos de perfumería
      let et = { s: 0, c: 0, f: 0 };
      for (const k in Tn) et[M[k].etapa] += Tn[k];
      if (!(et.s + et.c + et.f)) et = { s: .3, c: .35, f: .35 };
      for (const e in et) et[e] = Math.min(LIM[e][1], Math.max(LIM[e][0], et[e]));
      { const s = et.s + et.c + et.f; for (const e in et) et[e] /= s; }

      // ¿la selección de notas sueltas ya es completa y equilibrada?
      const notasSueltas = Object.keys(T).filter(k => tipo(k) === 'nota');
      const peso = e => notasSueltas.filter(k => M[k].etapa === e).reduce((a, k) => a + Tn[k], 0);
      const pesoTot = peso('s') + peso('c') + peso('f') || 1;
      const completa = ['s', 'c', 'f'].every(e => notasSueltas.some(k => M[k].etapa === e && T[k] >= 0.2));
      const equilibrada = completa && ['s', 'c', 'f'].every(e => { const x = peso(e) / pesoTot; return x >= 0.12 && x <= 0.6; });

      // 3b · Compatibilidad de cada base con su personalidad
      const compat = {};
      for (const b in BASES) {
        if (!kit.includes(b) || vt(b) === 'no') continue;
        const vb = vector(BASES[b].perfume, kit, false).acc;
        let c = coseno(T, vb);
        for (const k in vb) if (vt(k) === 'no') c -= vb[k];           // trae algo que dijo que no
        c += vt(b) === 'encanta' ? 0.25 : vt(b) === 'gusta' ? 0.17 : vt(b) === 'poquito' ? 0.1 : 0;
        c += (pf.materias[b] || 0) * 0.5;                              // usa ese perfume o se le parece mucho
        compat[b] = { c, vb };
      }
      let elegidas = Object.keys(compat).filter(b => compat[b].c >= 0.3 || vt(b) === 'encanta').sort((a, b) => compat[b].c - compat[a].c);
      elegidas = elegidas.filter((b, i) => i === 0 || (i === 1 && compat[b].c >= 0.45));
      const faltaCorazon = !notasSueltas.some(k => M[k].etapa === 'c' && T[k] >= 0.2);
      if (!elegidas.length && faltaCorazon) { // regla: sin corazón, entra una base que ya es perfume terminado
        const b = Object.keys(compat).sort((a, b) => compat[b].c - compat[a].c)[0];
        if (b) elegidas = [b];
      }
      let rol = equilibrada ? 'acorde' : 'base', partBases = 0;
      if (elegidas.length) {
        const cMax = Math.max(0, Math.min(1, compat[elegidas[0]].c));
        partBases = rol === 'acorde' ? 0.10 + 0.10 * cMax : 0.30 + 0.30 * cMax;
        if (faltaCorazon) partBases = Math.max(partBases, 0.35);
      }
      const sumC = elegidas.reduce((a, b) => a + Math.max(0.05, compat[b].c), 0) || 1;
      const partDe = {}; for (const b of elegidas) partDe[b] = partBases * Math.max(0.05, compat[b].c) / sumC;

      // lo que ya aportan las bases (sus notas y su salida/corazón/fondo)
      const aporte = {}, etBase = { s: 0, c: 0, f: 0 };
      for (const b of elegidas) {
        for (const k in compat[b].vb) aporte[k] = (aporte[k] || 0) + partDe[b] * compat[b].vb[k];
        for (const e in etBase) etBase[e] += partDe[b] * BASES[b].etapas[e];
      }

      // 3c · Notas sueltas: corrigen el perfil de la base hacia su personalidad
      const R = {};
      for (const k of notasSueltas) {
        let r = Math.max(0, Tn[k] - (aporte[k] || 0));
        if (vt(k) === 'encanta') r = Math.max(r, 0.5 * Tn[k]);
        if (vt(k) === 'gusta') r = Math.max(r, 0.35 * Tn[k]);
        if (vt(k) === 'poquito') r = Math.max(r, 0.25 * Tn[k]);
        if (r > 0.005) R[k] = r;
      }
      const elegNotas = {};
      for (const e of ['s', 'c', 'f'])
        elegNotas[e] = notasSueltas.filter(k => R[k] && M[k].etapa === e).sort((a, b) => R[b] - R[a]).slice(0, maxE);
      // si a una etapa no le llega nada (ni nota ni base), entra la materia que más se le parece
      for (const e of ['s', 'c', 'f']) if (!elegNotas[e].length && etBase[e] < 0.03) {
        const k = kit.filter(k => tipo(k) === 'nota' && M[k].etapa === e && vt(k) !== 'no')
          .sort((a, b) => (pf.materias[b] || 0) - (pf.materias[a] || 0))[0];
        if (k) { elegNotas[e] = [k]; R[k] = R[k] || 0.01; avisos.push('Faltaba ' + { s: 'salida', c: 'corazón', f: 'fondo' }[e] + ': se agregó ' + M[k].nombre + '.'); }
      }

      // fijadores: muchas notas sueltas y pocas bases → Iso E Super y/o Galaxolide
      const nNotas = elegNotas.s.length + elegNotas.c.length + elegNotas.f.length;
      const fijadores = {};
      const mols = kit.filter(k => tipo(k) === 'molecula' && vt(k) !== 'no');
      if (mols.length && partBases < 0.2 && nNotas >= 5) {
        const af = k => (pf.moleculas[k] || 0) + (k === 'galaxolide' ? (Tn.musk || 0) + peso('c') * 0.3 : (Tn.cedro || 0) + (Tn.sandalo || 0) + (Tn.vetiver || 0));
        const orden = mols.sort((a, b) => af(b) - af(a));
        if (nNotas >= 7 && orden.length > 1) { fijadores[orden[0]] = 0.06; fijadores[orden[1]] = 0.04; }
        else fijadores[orden[0]] = 0.06;
      }
      const partFij = Object.values(fijadores).reduce((a, b) => a + b, 0);

      // reparto de lo que queda para las notas, por etapa
      const partNotas = Math.max(0, 1 - partBases - partFij);
      const nec = {};
      for (const e of ['s', 'c', 'f']) nec[e] = elegNotas[e].length ? Math.max(0, et[e] - etBase[e] - (e === 'f' ? partFij : 0)) : 0;
      { const s = nec.s + nec.c + nec.f; for (const e in nec) nec[e] = s ? nec[e] / s * partNotas : 0; }
      if (!(nec.s + nec.c + nec.f) && partNotas > 0 && elegidas.length) // todo lo cubren las bases
        for (const b of elegidas) partDe[b] += partNotas * partDe[b] / partBases;

      const items = [];
      for (const b of elegidas) items.push({ id: b, rol, pct: partDe[b] });
      for (const e of ['s', 'c', 'f']) {
        const tot = elegNotas[e].reduce((a, k) => a + R[k], 0) || 1;
        for (const k of elegNotas[e]) items.push({ id: k, rol: 'nota', pct: nec[e] * R[k] / tot });
      }
      for (const k in fijadores) items.push({ id: k, rol: 'fijador', pct: fijadores[k] });

      // topes por materia: lo que sobra se reparte entre las demás de su mismo tipo de rol
      for (let it = 0; it < 6; it++) {
        let sobra = 0;
        for (const x of items) { const t = TOPE[tipo(x.id)] || 0.25; if (x.pct > t) { sobra += x.pct - t; x.pct = t; } }
        if (sobra < 1e-6) break;
        const libres = items.filter(x => x.pct < (TOPE[tipo(x.id)] || 0.25) - 1e-6 && x.rol !== 'fijador');
        const s = libres.reduce((a, x) => a + x.pct, 0);
        if (!s) break;
        for (const x of libres) x.pct += sobra * x.pct / s;
      }

      // si los topes dejan la fórmula corta, se completa con las notas más afines a ella y a su base
      let falta = 1 - items.reduce((a, x) => a + x.pct, 0);
      if (falta > 0.005) {
        const cand = kit.filter(k => tipo(k) === 'nota' && vt(k) !== 'no')
          .map(k => [k, (Tn[k] || 0) + (aporte[k] || 0) + (pf.materias[k] || 0) * 0.5]).filter(x => x[1] > 0)
          .sort((a, b) => b[1] - a[1]).slice(0, 4);
        for (let it = 0; it < 4 && falta > 0.005 && cand.length; it++) {
          const s = cand.reduce((a, x) => a + x[1], 0);
          for (const [k, w] of cand) {
            let x = items.find(i => i.id === k);
            if (!x) { x = { id: k, rol: 'nota', pct: 0 }; items.push(x); }
            const add = Math.min(TOPE.nota - x.pct, falta * w / s);
            if (add > 0) x.pct += add;
          }
          falta = 1 - items.reduce((a, x) => a + x.pct, 0);
        }
      }

      // salida/corazón/fondo reales de la fórmula (las bases reparten según su perfume)
      const etReal = { s: 0, c: 0, f: 0 };
      for (const x of items) {
        if (tipo(x.id) === 'base') for (const e in etReal) etReal[e] += x.pct * BASES[x.id].etapas[e];
        else etReal[M[x.id].etapa] += x.pct;
      }
      if (elegidas.length) avisos.push((rol === 'acorde' ? 'Selección completa: ' : 'Base principal: ') +
        elegidas.map(b => M[b].nombre).join(' + ') + (rol === 'acorde' ? ' entra como acorde.' : ' (perfume terminado), corregida con notas sueltas hacia su personalidad.'));
      if (partFij) avisos.push('Muchas notas sueltas: se sumó ' + Object.keys(fijadores).map(k => M[k].nombre).join(' y ') + ' para unir y fijar.');

      const ord = x => ({ base: 0, nota: 1, molecula: 2 })[tipo(x.id)] * 10 + { s: 0, c: 1, f: 2 }[M[x.id].etapa];
      const notas = items.filter(x => x.pct > 0.004).sort((a, b) => ord(a) - ord(b)).map(x => ({
        id: x.id, nombre: M[x.id].nombre, etapa: M[x.id].etapa, rol: x.rol, pct: x.pct,
        match: pf.materias[x.id] || 0, voto: vt(x.id), recuerdo: recuerdoDe(votos, x.id),
        ...(tipo(x.id) === 'base' ? { etapasBase: BASES[x.id].etapas } : {}) }));
      return { modo: 'sugerido', etapas: etReal, notas, avisos, completa, equilibrada,
        total: op.total ?? (U.sugerido || {}).total, unidad: (U.sugerido || {}).unidad };
    }

    /* Modo ser perfumista: solo lo que le encantó y le gustó, con un punto de partida para explorar */
    function perfumista(votos = {}, op = {}) {
      const U = unidad(op.unidad), cfg = U.perfumista || {};
      const kit = kitDe(op.kit || U.kit), total = op.total ?? cfg.total ?? 60, un = op.unidadMedida || cfg.unidad || 'ml';
      const W = { encanta: 2, gusta: 1 };   // ser perfumista: solo lo que le encantó y le gustó
      const et0 = { s: 0.3, c: 0.35, f: 0.35 };
      const lista = kit.filter(k => W[votoDe(votos, k)]);
      const porEtapa = { s: [], c: [], f: [] };
      for (const k of lista) porEtapa[M[k].etapa].push(k);
      const conAlgo = Object.keys(et0).filter(e => porEtapa[e].length);
      const sumE = conAlgo.reduce((a, e) => a + et0[e], 0) || 1;
      const notas = [];
      for (const e of ['s', 'c', 'f']) {
        const w = porEtapa[e].reduce((a, k) => a + W[votoDe(votos, k)], 0) || 1;
        for (const k of porEtapa[e]) {
          const pct = et0[e] / sumE * W[votoDe(votos, k)] / w;
          let cant = pct * total;
          cant = un === 'gotas' ? Math.max(1, Math.round(cant)) : Math.round(cant * 10) / 10;
          notas.push({ id: k, nombre: M[k].nombre, etapa: e, rol: tipo(k) === 'base' ? 'base' : 'nota', voto: votoDe(votos, k),
            recuerdo: recuerdoDe(votos, k), pct, sugerido: cant });
        }
      }
      const consejos = [];
      if (!porEtapa.c.length && !lista.some(k => tipo(k) === 'base'))
        consejos.push('No elegiste ninguna nota de corazón: sumá una flor o una base que ya es perfume terminado.');
      if (!porEtapa.s.length) consejos.push('Sin notas de salida: el perfume va a arrancar apagado.');
      if (!porEtapa.f.length) consejos.push('Sin notas de fondo: va a durar poco en la piel.');
      if (lista.filter(k => tipo(k) === 'nota').length >= 6 && !lista.some(k => tipo(k) === 'base'))
        consejos.push('Muchas notas sueltas: unas gotas de Iso E Super o Galaxolide ayudan a unirlas.');
      return { modo: 'perfumista', total, unidad: un, notas, consejos };
    }

    /* Pasar % a ml, gramos o gotas para un total */
    const cantidades = (f, total, un) => f.notas.map(n => {
      const c = n.pct * (total ?? f.total ?? 60);
      return { ...n, cantidad: (un || f.unidad) === 'gotas' ? Math.max(1, Math.round(c)) : Math.round(c * 10) / 10 };
    });

    /* Pasar a gramos (o gotas) redondeando a 'paso' y que la suma dé justo el total. Ej: 60 ml × 0,8 = 48 g */
    function gramos(f, total, paso = 0.5) {
      const ns = f.notas.map(n => ({ ...n, exacto: n.pct * total }));
      ns.forEach(n => n.cantidad = Math.max(paso, Math.round(n.exacto / paso) * paso));
      let dif = Math.round((total - ns.reduce((a, n) => a + n.cantidad, 0)) / paso);
      const orden = [...ns].sort((a, b) => b.exacto - a.exacto);
      for (let i = 0; dif !== 0 && i < 200; i++) {
        const n = orden[i % orden.length];
        if (dif > 0) { n.cantidad += paso; dif--; } else if (n.cantidad > paso) { n.cantidad -= paso; dif++; }
      }
      ns.forEach(n => { n.cantidad = Math.round(n.cantidad * 100) / 100; delete n.exacto; });
      return ns;
    }

    return { perfumes: P, gramos, materias: M, kits: KITS, unidades: conf.unidades || {}, buscar, perfil, sugerida,
      formula: sugerida, perfumista, cantidades,
      // para el motor de autor (autor.js): vector de un perfume, bases (perfumes convertidos) y tipo de cada materia
      vector, bases: BASES, tipo, kitDe };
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
