# Base de perfumes · Método Emotional Reminder

Base curada para todas las aplicaciones. Las apps buscan acá; no se copian datos dentro de cada app.

| Archivo | Qué tiene |
|---|---|
| `perfumes.json` | 24.065 perfumes de Fragrantica: `[nombre, marca, [salida], [corazón], [fondo]]`. Sin año, perfumista ni familias. |
| `materias.json` | Nuestras materias primas: nombre, etapa (s/c/f), notas de Fragrantica con las que coinciden y, si es conversión, el perfume de referencia. Incluye los kits (`paraguay`). |
| `match.js` | Motor: buscar perfumes, perfil de la clienta y fórmula. |
| `probar.html` | Página para probar el motor. |

**Las referencias reales de las conversiones no se muestran nunca a las participantes.**

## El proceso

1. **Análisis de los perfumes que usa** → `ER.perfil([p1, p2], kit)`
2. **Votos de la cata** (cambian según la unidad de negocio, ver `unidades` en `materias.json`):
   `{peonia: 'encanta', cuero: 'no', higo: {voto: 'poquito', recuerdo: 'la casa de mi abuela'}}`
3. **Fórmula**, en dos modos:
   - **Sugerido** → `ER.sugerida(perfil, votos, {unidad: 'cata_paraguay'})`
   - **Ser perfumista** → `ER.perfumista(votos, {unidad: 'cata_paraguay'})`: solo las notas que le encantaron y le gustaron (las de *poquito* no entran), con un punto de partida en ml, gramos o gotas según el evento. Desde ahí exploran.

Al final, la app pide la devolución: cómo quedó el perfume y qué le hace sentir. Junto con el recuerdo de cada nota, así medimos cómo impactan emocionalmente los aromas.

## Cómo formula el modo sugerido

- **Personalidad:** las notas de sus perfumes agrupadas en nuestras materias primas (mitad) + sus votos (mitad). *Encanta* suma fuerte, *gusta* suma bastante, *poquito* suma algo, *no* la saca.
- **Bases primero, si son más compatibles que las notas sueltas.** Cada base (Especias, Aromático, Base Musky, Tabaco pimienta) se compara con su personalidad usando todas las notas del perfume que convertimos.
  - Si la selección de notas sueltas **no** es completa y equilibrada: la base es la estructura (30–60 %, hasta 2 bases).
  - Si la selección **ya es** completa y equilibrada: la base entra como **acorde** (10–20 %).
  - Si no hay corazón: entra sí o sí una base, que ya es perfume terminado.
- **Si usa una base:** se tiene en cuenta su salida, corazón y fondo, y las notas sueltas (sobre todo las que le encantan y le gustan) corrigen ese perfil hacia su personalidad.
- **Fijadores:** con muchas notas sueltas y pocas bases (5 notas o más, menos de 20 % de base) entra Iso E Super o Galaxolide; con 7 notas o más, los dos.
- **Siempre completa:** salida, corazón y fondo, entre 15–40 / 20–45 / 30–55 %. Hasta 3 notas por etapa.
- **Topes:** nota suelta hasta 25 %, base hasta 50 %, molécula hasta 12 %.

## En una app

```html
<script src="../base-perfumes/match.js"></script>
<script>
  const ER = await BasePerfumes.cargar('../base-perfumes/');
  const usa = [ER.buscar('sauvage')[0], ER.buscar('libre ysl')[0]];
  const f = ER.sugerida(ER.perfil(usa, 'paraguay'), {cuero: 'encanta', menta: 'no'}, {unidad: 'cata_paraguay'});
  ER.cantidades(f);   // [{nombre, etapa, rol, pct, cantidad, voto, recuerdo}]
</script>
```

## Agregados a mano (no estaban en el CSV)

- Oud Wood (Tom Ford) y Santal 33 (Le Labo).
