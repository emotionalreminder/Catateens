/* Motor de autor · Emotional Reminder
 * Arma una fórmula de perfume de autor con lo que pasó en la cata: votos, recuerdos, emociones y perfumes que usa.
 * Sirve para cualquier cata: los datos del kit (fuerza, familia, compañeros, emociones) se pasan al llamarlo.
 *
 *   const f = Autor.formular(ER, {
 *     kit: 'paraguay',                       // o lista de ids
 *     votos: {id: {voto, recuerdo, emociones:[...]}},   // voto: encanta | gusta | poquito | no
 *     usa: [perfumes de ER.buscar],          // perfumes que usa
 *     fuerza: {id: 1..10}, familia: {id: 'floral'|...}, emociones: {Emoción: [ids]}, companeros: {id: [ids]},
 *     total: 48, paso: 0.1, nombre: id => texto
 *   })
 *   → {notas:[{id, rol, voto, cantidad, pct}], porque:[texto], emociones:[top], familias:[top]}
 *
 * El razonamiento, paso por paso, está en los comentarios de formular().
 */
(function (raiz) {
  const REGLAS = {
    voto: { encanta: 1, gusta: 0.5, poquito: 0.12 },  // encanta pesa el doble que gusta; poquito casi nada
    recuerdo: 0.3,            // una nota con recuerdo pesa más: tiene impacto emocional
    emocion: 0.35,            // cuánto empujan sus emociones a las materias que las transmiten
    perfumes: 0.35,           // lo que se repite en los perfumes que usa
    familia: 0.15,            // las familias que más usa
    maxPorEtapa: 3,           // notas sueltas por etapa
    maxComponentes: 12,       // contando bases y moléculas: menos es más
    minG: 1,                  // por debajo de 1 g no se pesa
    columna: [0.30, 0.45],    // base que le ENCANTÓ y es la más compatible: es la columna del perfume
    acorde: [0.08, 0.15],     // otra base que le encantó o le gustó: entra chica, como acorde
    compatMin: 0.25,          // compatibilidad mínima para ser columna
    compatAcorde: 0.15,       // compatibilidad mínima para entrar chica, como acorde
    etapas: { s: [0.15, 0.35], c: [0.25, 0.45], f: [0.30, 0.50] },
    tope: f => 0.22 - 0.013 * f,        // tope de cada materia según su fuerza: cereza (9) ≈ 5 g de 48; peonía (3) ≈ 8,7 g
    peso: f => Math.pow(5 / f, 0.7),    // a igual gusto, una materia fuerte recibe menos gramos
    mol: { isoe: 0.15, galaxolide: 0.125 }  // máximo de cada molécula (7 g y 6 g en 48 g)
  };

  function formular(ER, o) {
    const R = Object.assign({}, REGLAS, o.reglas || {});
    const M = ER.materias, tipo = ER.tipo, kit = ER.kitDe(o.kit);
    const total = o.total || 48, paso = o.paso || 0.1, NOM = o.nombre || (k => M[k].nombre);
    const F = o.fuerza || {}, FAM = o.familia || {}, EMO = o.emociones || {}, COMP = o.companeros || {};
    const fz = k => F[k] || 5, et = k => M[k].etapa;
    const votos = o.votos || {}, vt = k => (votos[k] || {}).voto || null;
    const gusto = k => vt(k) === 'encanta' || vt(k) === 'gusta';
    const sirve = k => vt(k) !== 'no';
    const porque = [];

    /* 1 · PERSONALIDAD. Cada materia junta puntos por:
     *   su voto (encanta 1 · gusta 0,5 · poquito 0,12), si le trajo un recuerdo,
     *   las emociones que eligió (cada emoción empuja a las materias que la transmiten),
     *   y lo que se repite en los perfumes que usa (materias y familias aromáticas). */
    const pf = ER.perfil(o.usa || [], kit);
    const maxPf = Math.max(1e-6, ...kit.map(k => pf.materias[k] || 0));
    const fams = {};
    for (const k of kit) if (FAM[k]) fams[FAM[k]] = (fams[FAM[k]] || 0) + (pf.materias[k] || 0);
    const topFam = Object.entries(fams).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[0]);
    const E = {};
    for (const k of kit) if (gusto(k)) for (const e of (votos[k].emociones || [])) E[e] = (E[e] || 0) + (vt(k) === 'encanta' ? 1 : 0.6);
    const sumE = Object.values(E).reduce((a, b) => a + b, 0);
    const topEmo = Object.entries(E).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]);
    const A = {};
    for (const k of kit) {
      if (!sirve(k) || tipo(k) === 'molecula') continue;
      let a = R.voto[vt(k)] || 0;
      if (gusto(k) && (votos[k].recuerdo || '').trim()) a += R.recuerdo;
      if (sumE) a += R.emocion * Object.entries(E).reduce((s, [e, n]) => s + ((EMO[e] || []).includes(k) ? n : 0), 0) / sumE;
      a += R.perfumes * (pf.materias[k] || 0) / maxPf;
      if (topFam.includes(FAM[k])) a += R.familia;
      if (a > 0.05) A[k] = a;
    }
    if (topFam.length && (o.usa || []).length) porque.push('Sus perfumes van a lo ' + topFam.join(' y lo ') + '.');
    if (topEmo.length) porque.push('Emociones que más eligió: ' + topEmo.join(', ') + '.');
    const loQueGusta = kit.filter(k => gusto(k));
    if (!loQueGusta.length && !(o.usa || []).length) return { notas: [], porque: ['Votá al menos una nota con Me encanta o Me gusta.'], emociones: topEmo, familias: topFam };

    /* 2 · BASES (perfumes terminados del kit).
     *   Compatibilidad = cuánto se parece la base a su personalidad, menos lo que trae que dijo que no.
     *   Columna (30–45 %): SOLO la base que le encantó y es la más compatible de las que le encantaron.
     *   Acorde (8–15 %): otra base que le encantó o le gustó, si es compatible. Como mucho 2 bases. */
    const coseno = (a, b) => { let ab = 0, aa = 0, bb = 0;
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const x = a[k] || 0, y = b[k] || 0; ab += x * y; aa += x * x; bb += y * y; }
      return aa && bb ? ab / Math.sqrt(aa * bb) : 0; };
    const comp = {};
    for (const b of kit) {
      if (tipo(b) !== 'base' || !sirve(b) || !ER.bases[b]) continue;
      const v = ER.vector(ER.bases[b].perfume, kit, true);   // la base cuenta con su propio carácter (Base Musky = almizcle) más sus notas
      let c = coseno(A, v.acc);
      for (const k in v.acc) if (vt(k) === 'no') c -= v.acc[k];
      c += (pf.materias[b] || 0) * 0.5;
      comp[b] = { c, acc: v.acc, mol: v.mol, etapas: ER.bases[b].etapas };
    }
    const enc = Object.keys(comp).filter(b => vt(b) === 'encanta').sort((a, b) => comp[b].c - comp[a].c);
    const bases = [];
    if (enc.length && comp[enc[0]].c >= R.compatMin) {
      const b = enc[0], c = Math.min(1, comp[b].c);
      bases.push({ id: b, rol: 'columna', pct: R.columna[0] + (R.columna[1] - R.columna[0]) * c });
      porque.push(NOM(b) + ' es la columna: le encantó y es la base más compatible con ella (' + Math.round(comp[b].c * 100) + ' %).');
    }
    const otras = Object.keys(comp).filter(b => gusto(b) && !bases.some(x => x.id === b) && comp[b].c >= R.compatAcorde)
      .sort((a, b) => (R.voto[vt(b)] + comp[b].c) - (R.voto[vt(a)] + comp[a].c));
    for (const b of otras) {
      if (bases.length >= 2) break;
      const c = Math.min(1, comp[b].c);
      bases.push({ id: b, rol: 'acorde', pct: R.acorde[0] + (R.acorde[1] - R.acorde[0]) * c });
      porque.push(NOM(b) + ' entra chica, como acorde (le ' + (vt(b) === 'encanta' ? 'encantó' : 'gustó') + ').');
    }
    for (const b of Object.keys(comp)) if (gusto(b) && !bases.some(x => x.id === b))
      porque.push(NOM(b) + ' no entra: ' + (comp[b].c < R.compatAcorde ? 'no es compatible con el resto de lo que eligió.' : 'ya hay dos bases.'));
    const partBase = bases.reduce((a, x) => a + x.pct, 0);
    const etBase = { s: 0, c: 0, f: 0 };
    for (const x of bases) for (const e in etBase) etBase[e] += x.pct * comp[x.id].etapas[e];

    /* 3 · NOTAS SUELTAS: hasta 3 por etapa, las de más puntos entre las que le encantaron o le gustaron.
     *   Si una etapa queda vacía (y la base no la cubre), entra la mejor de "un poquito" o la que mejor teje con sus emociones. */
    const notas = {};
    for (const e of ['s', 'c', 'f']) {
      notas[e] = kit.filter(k => tipo(k) === 'nota' && et(k) === e && gusto(k) && A[k]).sort((a, b) => A[b] - A[a]).slice(0, R.maxPorEtapa);
      if (!notas[e].length && etBase[e] < 0.08) {
        const k = kit.filter(k => tipo(k) === 'nota' && et(k) === e && sirve(k) && A[k]).sort((a, b) => A[b] - A[a])[0];
        if (k) { notas[e] = [k]; porque.push('Faltaba ' + { s: 'salida', c: 'corazón', f: 'fondo' }[e] + ': entra ' + NOM(k) + ' (la que mejor teje con lo que eligió).'); }
      }
    }

    /* 4 · MOLÉCULAS: Iso E Super y Galaxolide unen las notas sueltas.
     *   Cuanta más base (que muchas veces ya las trae), menos hacen falta; con muchas notas sueltas, más. */
    const nSueltas = notas.s.length + notas.c.length + notas.f.length;
    const yaTrae = bases.reduce((a, x) => a + x.pct * ((comp[x.id].mol.isoe || 0) + (comp[x.id].mol.galaxolide || 0)), 0);
    let partMol = Math.max(0, Math.min(0.25, 0.05 + 0.018 * nSueltas - 0.3 * partBase - yaTrae));
    const mols = kit.filter(k => tipo(k) === 'molecula' && sirve(k));
    const afMol = k => (pf.moleculas[k] || 0) + 0.1 + Object.keys(A).filter(x => (k === 'isoe' ? ['amaderado', 'cuero', 'oriental', 'especiado', 'aromatico'] : ['floral', 'frutal', 'citrica', 'ozonica', 'musky', 'gourmand']).includes(FAM[x])).reduce((a, x) => a + A[x], 0);
    const molPct = {};
    if (partMol * total >= 2 && mols.length) {
      const ord = [...mols].sort((a, b) => afMol(b) - afMol(a)), s = ord.reduce((a, k) => a + afMol(k), 0);
      for (const k of ord) molPct[k] = Math.min(R.mol[k] || 0.12, partMol * afMol(k) / s);
      for (const k of ord) if (molPct[k] * total < 1.5) { delete molPct[k]; }  // si a una le toca muy poco, va solo la otra
      if (!Object.keys(molPct).length) molPct[ord[0]] = Math.min(R.mol[ord[0]] || 0.12, partMol);
      partMol = Object.values(molPct).reduce((a, b) => a + b, 0);
    } else partMol = 0;

    /* 5 · PROPORCIONES por etapa según lo que eligió (salida 15–35 %, corazón 25–45 %, fondo 30–50 %),
     *   menos lo que ya ponen la base y las moléculas (van al fondo). */
    let obj = { s: 0, c: 0, f: 0 };
    for (const k in A) if (tipo(k) === 'nota') obj[et(k)] += A[k];
    if (!(obj.s + obj.c + obj.f)) obj = { s: .3, c: .35, f: .35 };
    { const s = obj.s + obj.c + obj.f; for (const e in obj) obj[e] = Math.min(R.etapas[e][1], Math.max(R.etapas[e][0], obj[e] / s)); }
    { const s = obj.s + obj.c + obj.f; for (const e in obj) obj[e] /= s; }
    const libre = 1 - partBase - partMol, nec = {};
    for (const e of ['s', 'c', 'f']) nec[e] = notas[e].length ? Math.max(0.02, obj[e] - etBase[e] - (e === 'f' ? partMol : 0)) : 0;
    { const s = nec.s + nec.c + nec.f; for (const e in nec) nec[e] = s ? nec[e] / s * libre : 0; }

    /* 6 · GRAMOS POR FUERZA: dentro de cada etapa, más puntos = más gramos, pero una materia fuerte recibe menos.
     *   Cada materia tiene un tope según su fuerza (cereza ≈ 5 g). Lo que no entra por el tope va a sus compañeros:
     *   materias que la realzan sin empalagar (cereza → grosellas, bergamota, rosas…), mejor si le gustaron. */
    const items = bases.map(x => ({ id: x.id, rol: x.rol === 'columna' ? 'base' : 'acorde', pct: x.pct }));
    const tope = k => tipo(k) === 'base' ? 1 : Math.max(0.04, R.tope(fz(k)));
    const add = (k, p, rol) => { let x = items.find(i => i.id === k); if (!x) { x = { id: k, rol, pct: 0 }; items.push(x); } x.pct += p; return x; };
    let sobra = 0;
    for (const e of ['s', 'c', 'f']) {
      const w = k => A[k] * R.peso(fz(k)), sw = notas[e].reduce((a, k) => a + w(k), 0) || 1;
      for (const k of notas[e]) {
        let p = nec[e] * w(k) / sw;
        if (p > tope(k)) {
          let ex = p - tope(k); p = tope(k);
          const cs = (COMP[k] || []).filter(c => kit.includes(c) && sirve(c) && tipo(c) !== 'molecula' && vt(c) !== 'poquito').sort((a, b) => (A[b] || 0) - (A[a] || 0)).slice(0, 2);
          const usados = [];
          for (const c of cs) {
            const ya = (items.find(i => i.id === c) || { pct: 0 }).pct;
            const lugar = Math.max(0, tope(c) - ya), dar = Math.min(lugar, ex / (cs.length - usados.length));
            if (dar * total >= 1.5) { add(c, dar, 'nota'); ex -= dar; usados.push(c); }
          }
          if (usados.length) porque.push(NOM(k) + (fz(k) >= 7 ? ' es fuerte: se queda en ' : ' llega a su máximo, ') + fmt(tope(k) * total) + ' g, y la realza' + (usados.length > 1 ? 'n ' : ' ') + usados.map(NOM).join(' y ') + '.');
          sobra += ex;
        }
        add(k, p, 'nota');
      }
    }
    for (const k in molPct) add(k, molPct[k], 'fijador');
    for (const x of items) if (x.pct > tope(x.id)) x.pct = tope(x.id);   // un compañero que además era nota suya no pasa su tope

    /* 7 · LO QUE SOBRA (por topes) va a las moléculas hasta su máximo y después a las bases y notas con lugar. */
    const sinMol = [];   // moléculas que salieron por quedar muy chicas: no vuelven
    const llenar = () => {
      let falta = 1 - items.reduce((a, x) => a + x.pct, 0);
      for (const k of mols) { if (falta <= 1e-6) break; const x = items.find(i => i.id === k) || (!sinMol.includes(k) && partBase < 0.3 && !items.some(i => tipo(i.id) === 'molecula') ? add(k, 0, 'fijador') : null); if (!x) continue;
        const d = Math.min(falta, (R.mol[k] || 0.12) - x.pct); if (d > 0) { x.pct += d; falta -= d; } }
      for (let it = 0; it < 5 && falta > 1e-6; it++) {
        const lib = items.filter(x => tipo(x.id) !== 'molecula' && x.pct < tope(x.id) - 1e-6), s = lib.reduce((a, x) => a + x.pct, 0);
        if (!s) break;
        for (const x of lib) { const d = Math.min(tope(x.id) - x.pct, falta * x.pct / s); x.pct += d; }
        falta = 1 - items.reduce((a, x) => a + x.pct, 0);
      }
      if (falta > 1e-6) { const s = items.reduce((a, x) => a + x.pct, 0); for (const x of items) x.pct += falta * x.pct / s; }
    };
    llenar();

    /* 8 · MENOS ES MÁS: como mucho 12 componentes; las más chicas salen y su lugar se reparte. */
    while (items.length > R.maxComponentes) {
      const x = items.filter(i => i.rol === 'nota').sort((a, b) => a.pct - b.pct)[0]; if (!x) break;
      items.splice(items.indexOf(x), 1); llenar();
    }

    /* una molécula con menos de 1,5 g no aporta: sale y su lugar se reparte */
    for (const x of items.filter(i => tipo(i.id) === 'molecula' && i.pct * total < 1.5)) { sinMol.push(x.id); items.splice(items.indexOf(x), 1); llenar(); }

    /* 9 · GRAMOS de a 0,1 g, ninguno por debajo de 1 g, y la suma da justo el total. */
    const S = Math.round(1 / paso), T = Math.round(total * S), MIN = R.minG * S;
    items.forEach(x => { x.ex = x.pct * T; x.u = Math.max(MIN, Math.floor(x.ex)); });
    let dif = T - items.reduce((a, x) => a + x.u, 0);
    for (let i = 0; dif !== 0 && i < 10000; i++) {
      if (dif > 0) { items.sort((a, b) => (b.ex - b.u) - (a.ex - a.u))[0].u++; dif--; }
      else { const x = items.filter(i => i.u > MIN).sort((a, b) => (a.ex - a.u) - (b.ex - b.u))[0]; if (!x) break; x.u--; dif++; }
    }
    const ms = items.filter(x => tipo(x.id) === 'molecula');
    porque.push(ms.length ? 'Moléculas: ' + ms.map(x => NOM(x.id) + ' ' + fmt(x.u / S) + ' g').join(' y ') + (partBase >= 0.3 ? ' (poco: la base ya une).' : ' para unir las notas sueltas y llenar lo que no entra por los topes.')
      : 'Sin moléculas: la base ya une la fórmula.');
    const ord = x => ({ base: 0, acorde: 1, nota: 2, fijador: 3 })[x.rol] * 10 + { s: 0, c: 1, f: 2 }[et(x.id)];
    return {
      notas: items.sort((a, b) => ord(a) - ord(b)).map(x => ({ id: x.id, rol: x.rol, voto: vt(x.id) || '', pct: x.u / T, cantidad: x.u / S })),
      porque, emociones: topEmo, familias: topFam
    };
  }
  const fmt = x => String(Math.round(x * 10) / 10).replace('.', ',');

  const Autor = { formular, REGLAS };
  if (typeof module !== 'undefined' && module.exports) module.exports = Autor; else raiz.Autor = Autor;
})(typeof window !== 'undefined' ? window : globalThis);
