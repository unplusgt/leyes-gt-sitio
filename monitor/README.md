# Monitor de cambios en las leyes

Revisa todos los días (7:00, hora de Guatemala) si hay decretos nuevos o reformas y prepara las
novedades que la app muestra (`novedades/gt.json`, ver `docs/novedades.md` en leyes-gt). Corre
gratis con GitHub Actions (`.github/workflows/monitor-de-cambios.yml`) y no usa servidores propios.

**Nada llega a la app sin revisión humana.** El monitor solo propone borradores en un PR; una
persona los confirma en la fuente oficial, los redacta y fusiona. El texto de las leyes nunca
cambia aquí: la reforma se carga después en leyes-gt con el importador y pasa por revisión jurídica.

## Fuentes

| Fuente | Qué da | Estado |
|---|---|---|
| Diario de Centro América · edición legal del día (`legal.dca.gob.gt`) | La publicación oficial: el PDF del día con decretos del Congreso y acuerdos gubernativos, ministeriales y del Directorio de la SAT | Funciona. El PDF (`/Content/PDF/DocumentoDelDiaPdf.pdf`, unos 45 MB) solo se entrega con el Referer del sitio; se lee con `pdftotext` y se divide por encabezado ("DECRETO NÚMERO 33-2026"). Solo muestra la edición de hoy: si un día falla, las noticias sirven de respaldo |
| Congreso · decretos aprobados (`congreso.gob.gt`) | Índice de decretos con su PDF | Su cortafuegos (Incapsula) suele rechazar descargas automáticas: queda "bloqueado" sin detener lo demás |
| Diario de Centro América · noticias (`dca.gob.gt/wp-json`) | Noticias de decretos aprobados, vetados y publicados | Funciona; no es la publicación oficial, solo la señal |

## Cómo funciona

1. `monitor/revisar.mjs` consulta las fuentes y busca citas como "Decreto 33-2026",
   "Decreto Número 132-96", "Acuerdo Gubernativo 243-2026".
2. Ignora lo ya visto (`monitor/estado.json`, que el flujo guarda en `main`).
3. Por cada decreto del Congreso de este año o el anterior que no se había propuesto, agrega un
   borrador al inicio de `novedades/gt.json`:
   - Si el texto habla de reformas y cita una ley antigua (p. ej. Decreto 132-96), propone una
     `reforma` para esa ley (`normaId: gt-decreto-132-96`).
   - Si no, propone una `nueva` con el id del propio decreto.
   - `tipo`, `titulo` y `detalle` llevan la marca **BORRADOR**: con ese tipo la app ignora la
     entrada aunque se publicara por error, y la validación la rechaza.
4. El flujo abre un PR con los borradores y el informe (o los suma al PR del monitor que siga
   abierto). Si GitHub no deja que Actions abra PR, abre un issue con el enlace a la rama.
5. Los acuerdos y decretos del Ejecutivo solo aparecen en el informe (`monitor/informe.md`).

## Revisar un PR del monitor

1. Abrir cada enlace del informe y buscar el decreto en el Diario de Centro América.
2. En `novedades/gt.json`: corregir `normaId`, `fecha` (publicación en el Diario), `tipo`
   (`reforma`, `nueva` o `aviso`), reescribir `titulo` y `detalle`, y poner el enlace oficial en
   `fuente`. Borrar lo que no sea un cambio real (p. ej. un presupuesto vetado).
3. Al guardar, corre "Validar novedades"; fusionar cuando pase.
4. Si es una reforma de una ley que está en la app, abrir la tarea en leyes-gt para cargar el
   texto reformado (skill `nueva-norma`).

## Comandos

```bash
node --test monitor/pruebas/*.test.mjs   # pruebas (sin red)
node monitor/revisar.mjs                 # una revisión real (escribe estado, informe y novedades)
node monitor/validar.mjs                 # valida novedades/*.json como la app
```

Sin dependencias de npm: Node 22 y `pdftotext` (paquete `poppler-utils`, el flujo lo instala).
Detrás de un proxy, Node necesita `NODE_USE_ENV_PROXY=1` para usar `HTTPS_PROXY`.

## Ajustes de GitHub que necesita

- **Settings → Pages**: publicar desde `main` (la app descarga `novedades/gt.json` de ahí).
- **Settings → Actions → General → Workflow permissions**: "Read and write permissions" y
  "Allow GitHub Actions to create and approve pull requests".
- GitHub desactiva los flujos programados tras 60 días sin actividad en el repositorio; el commit
  diario del estado lo mantiene activo. Si aparece desactivado, se reactiva en la pestaña Actions.
- Los PR que abre el monitor no lanzan "Validar novedades" hasta que alguien les agrega un
  commit (límite de GitHub); al editar los borradores ya corre.
