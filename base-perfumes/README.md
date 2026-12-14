# Base de perfumes · Método Emotional Reminder

Base curada para todas las aplicaciones. Las apps buscan acá; no se copian datos dentro de cada app.

| Archivo | Qué tiene |
|---|---|
| `perfumes.json` | 24.065 perfumes de Fragrantica: `[nombre, marca, [salida], [corazón], [fondo]]`. Sin año, perfumista ni familias. |
| `materias.json` | Nuestras materias primas: nombre, etapa (s/c/f), notas de Fragrantica con las que coinciden y, si es conversión, el perfume de referencia. Incluye los kits (`paraguay`). |
| `match.js` | Motor: buscar perfumes, perfil de la clienta y fórmula. |
| `probar.html` | Página para probar el motor. |

**Las referencias reales de las conversiones no se muestran nunca a las participantes.**

## Cómo lo usa una app

```html
<script src="../base-perfumes/match.js"></script>
<script>
  const ER = await BasePerfumes.cargar('../base-perfumes/');
  const usa = [ER.buscar('sauvage')[0], ER.buscar('libre ysl')[0]];
  const pf  = ER.perfil(usa, 'paraguay');                       // % por materia y por etapa
  const f   = ER.formula(pf, {cuero:'encanta', menta:'no'}, {kit:'paraguay'});
  ER.cantidades(f, 60);                                         // ml para 60 ml de concentrado
</script>
```

- **Perfume Bar:** ¿qué usás? → ¿qué te gustó? → fórmula.
- **Cata, modo perfumista:** la fórmula sugerida. **Modo libre:** la clienta agrega, saca o mueve notas sobre esa fórmula.

## Cómo calcula

- Cada nota del perfume que usa la clienta se reparte entre las materias primas que coinciden.
- Si usa justo el perfume que convertimos (Spicebomb → Especias, Asad Zanzibar → Aromático, Light Blue Summer Vibes → Base Musky, Tobacco Absolute → Tabaco pimienta), esa materia se lleva la mitad de ese perfume.
- Votos de la cata: *encanta* suma fuerte, *poquito* suma algo, *no* la saca. Mitad perfil, mitad votos.
- Salida / corazón / fondo salen de su perfil, dentro de 15–40 / 20–45 / 30–55 %. Hasta 3 materias por etapa.
- **La fórmula siempre queda completa químicamente:**
  - Si no eligió salida o fondo, entra la materia de esa etapa que más se parece a lo que usa.
  - Si no eligió corazón, entra una base que ya es perfume terminado (Especias, Aromático, Base Musky o Tabaco pimienta: la que más le va y no votó "no"), que trae su propio corazón. Se marca `cubreCorazon` y sale un aviso en `avisos`.

## Agregados a mano (no estaban en el CSV)

- Oud Wood (Tom Ford) y Santal 33 (Le Labo).
