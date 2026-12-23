# Monitor de cambios en las leyes · 2026-12-23

## Fuentes revisadas

| Fuente | Estado | Detalle |
|---|---|---|
| Diario de Centro América · edición legal del día | ✅ ok | Edición del 2026-12-23: 7 publicaciones (0 decretos del Congreso). Edición escaneada, leída con OCR: revisar los números con cuidado. |
| Congreso · decretos aprobados | ⛔ bloqueado | El cortafuegos del Congreso (Incapsula) rechazó la descarga automática. |
| Diario de Centro América · noticias | ✅ ok | 30 noticias de los últimos 10 días citan decretos o acuerdos. |

## Decretos del Congreso nuevos (7)

### Decreto 2-2026: posible reforma de Decreto 101-97

- [Diputados aprobaron 11 leyes económicas en 2026](https://dca.gob.gt/noticias-guatemala-diario-centro-america/diputados-aprobaron-11-leyes-economicas-en-2026/) (Diario de Centro América · noticias, 2026-12-23)

### Decreto 3-2026: posible reforma de Decreto 101-97

- [Diputados aprobaron 11 leyes económicas en 2026](https://dca.gob.gt/noticias-guatemala-diario-centro-america/diputados-aprobaron-11-leyes-economicas-en-2026/) (Diario de Centro América · noticias, 2026-12-23)

### Decreto 6-2026: posible reforma de Decreto 101-97

- [Diputados aprobaron 11 leyes económicas en 2026](https://dca.gob.gt/noticias-guatemala-diario-centro-america/diputados-aprobaron-11-leyes-economicas-en-2026/) (Diario de Centro América · noticias, 2026-12-23)

### Decreto 11-2026: posible reforma de Decreto 101-97

- [Diputados aprobaron 11 leyes económicas en 2026](https://dca.gob.gt/noticias-guatemala-diario-centro-america/diputados-aprobaron-11-leyes-economicas-en-2026/) (Diario de Centro América · noticias, 2026-12-23)

### Decreto 16-2026: posible reforma de Decreto 101-97

- [Diputados aprobaron 11 leyes económicas en 2026](https://dca.gob.gt/noticias-guatemala-diario-centro-america/diputados-aprobaron-11-leyes-economicas-en-2026/) (Diario de Centro América · noticias, 2026-12-23)

### Decreto 22-2026: posible reforma de Decreto 101-97

- [Diputados aprobaron 11 leyes económicas en 2026](https://dca.gob.gt/noticias-guatemala-diario-centro-america/diputados-aprobaron-11-leyes-economicas-en-2026/) (Diario de Centro América · noticias, 2026-12-23)

### Decreto 25-2026: posible reforma de Decreto 101-97

- [Diputados aprobaron 11 leyes económicas en 2026](https://dca.gob.gt/noticias-guatemala-diario-centro-america/diputados-aprobaron-11-leyes-economicas-en-2026/) (Diario de Centro América · noticias, 2026-12-23)

## Acuerdos y decretos del Ejecutivo (9, solo informativo)

- **Acuerdo Gubernativo 204-2026**: [Acuerdo gubernativo número 204-2026](https://legal.dca.gob.gt/) (Diario de Centro América · edición legal del día, 2026-12-23)
- **Acuerdo Gubernativo 212-2026**: [Acuerdo gubernativo número 212-2026](https://legal.dca.gob.gt/) (Diario de Centro América · edición legal del día, 2026-12-23)
- **Acuerdo Ministerial 1884-2026**: [Acuerdo gubernativo número 212-2026](https://legal.dca.gob.gt/) (Diario de Centro América · edición legal del día, 2026-12-23)
- **Acuerdo Ministerial 5352-2026**: [Acuerdo gubernativo número 212-2026](https://legal.dca.gob.gt/) (Diario de Centro América · edición legal del día, 2026-12-23)
- **Acuerdo Ministerial 5353-2026**: [Acuerdo ministerial número 5353-2026](https://legal.dca.gob.gt/) (Diario de Centro América · edición legal del día, 2026-12-23)
- **Acuerdo Ministerial 3871-2026**: [Acuerdo ministerial número 5353-2026](https://legal.dca.gob.gt/) (Diario de Centro América · edición legal del día, 2026-12-23)
- **Acuerdo Gubernativo 246-2026**: [Acuerdo gubernativo número 246-2026](https://legal.dca.gob.gt/) (Diario de Centro América · edición legal del día, 2026-12-23)
- **Acuerdo Ministerial 245-2026**: [Acuerdo ministerial número 245-2026](https://legal.dca.gob.gt/) (Diario de Centro América · edición legal del día, 2026-12-23)
- **Acuerdo Ministerial 668-2026**: [Acuerdo ministerial número 668-2026](https://legal.dca.gob.gt/) (Diario de Centro América · edición legal del día, 2026-12-23)

## Revisión humana antes de fusionar

El monitor tiene 7 borrador(es) por entregar al inicio de `novedades/gt.json` (los de días anteriores que no llegaron a un PR se reintentan). La validación falla mientras quede la palabra BORRADOR. Para cada uno:

- [ ] Confirmar el decreto en el Diario de Centro América (publicación oficial) y su fecha de publicación.
- [ ] Corregir `normaId` (la ley afectada, con el id de la app), `tipo` y `fecha`.
- [ ] Reescribir `titulo` y `detalle` en lenguaje claro y poner en `fuente` el enlace oficial.
- [ ] Borrar las entradas que no correspondan (noticias que no son reformas reales). No cambiar el `id`: el monitor lo usa para no repetir.

Fusionar este PR solo avisa a la app. El texto de la ley no cambia: la reforma se carga con el importador de leyes-gt (skill `nueva-norma`) y pasa por revisión jurídica.

