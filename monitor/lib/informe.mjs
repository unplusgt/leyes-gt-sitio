// Texto del informe de cada revisión (también es el cuerpo del PR que abre el monitor).

const NOMBRES = { 'dca-legal': 'Diario de Centro América · edición legal del día', congreso: 'Congreso · decretos aprobados', 'dca-noticias': 'Diario de Centro América · noticias' };
const ICONO = { ok: '✅', bloqueado: '⛔', error: '⚠️' };

const enlace = (s) => `[${s.titulo.replace(/[[\]]/g, '')}](${s.enlace}) (${NOMBRES[s.fuente] ?? s.fuente}, ${s.fecha})`;

export function informe({ hoyISO, fuentes, analisis, pendientes }) {
  const l = [`# Monitor de cambios en las leyes · ${hoyISO}`, ''];
  l.push('## Fuentes revisadas', '', '| Fuente | Estado | Detalle |', '|---|---|---|');
  for (const [nombre, f] of Object.entries(fuentes)) l.push(`| ${NOMBRES[nombre] ?? nombre} | ${ICONO[f.estado] ?? ''} ${f.estado} | ${f.detalle.replace(/\|/g, '/')} |`);
  l.push('');
  l.push(`## Decretos del Congreso nuevos (${analisis.decretos.length})`, '');
  if (analisis.decretos.length === 0) l.push('Ninguno nuevo desde la revisión anterior.', '');
  for (const d of analisis.decretos) {
    const que = d.reformaA.length ? `posible reforma de ${d.reformaA.map((a) => `Decreto ${a}`).join(', ')}` : d.reforma ? 'menciona reformas (sin ley identificada)' : 'posible ley nueva';
    l.push(`### Decreto ${d.clave}: ${que}`, '');
    d.evidencias.slice(0, 5).forEach((s) => l.push(`- ${enlace(s)}`));
    l.push('');
  }
  if (analisis.publicados?.length) {
    l.push(`## Publicados hoy en el Diario oficial (ya propuestos antes)`, '');
    for (const p of analisis.publicados)
      l.push(`- **Decreto ${p.clave}**: ${enlace(p.evidencia)}. Usar esta fecha de publicación y este enlace en su novedad.`);
    l.push('');
  }
  l.push(`## Acuerdos y decretos del Ejecutivo (${analisis.acuerdos.length}, solo informativo)`, '');
  if (analisis.acuerdos.length === 0) l.push('Ninguno nuevo.', '');
  for (const a of analisis.acuerdos) l.push(`- **${a.nombre}**: ${enlace(a.evidencias[0])}`);
  if (analisis.acuerdos.length) l.push('');
  if (pendientes > 0) {
    l.push(
      '## Revisión humana antes de fusionar',
      '',
      `El monitor tiene ${pendientes} borrador(es) por entregar al inicio de \`novedades/gt.json\` (los de días anteriores que no llegaron a un PR se reintentan). La validación falla mientras quede la palabra BORRADOR. Para cada uno:`,
      '',
      '- [ ] Confirmar el decreto en el Diario de Centro América (publicación oficial) y su fecha de publicación.',
      '- [ ] Corregir `normaId` (la ley afectada, con el id de la app), `tipo` y `fecha`.',
      '- [ ] Reescribir `titulo` y `detalle` en lenguaje claro y poner en `fuente` el enlace oficial.',
      '- [ ] Borrar las entradas que no correspondan (noticias que no son reformas reales). No cambiar el `id`: el monitor lo usa para no repetir.',
      '',
      'Fusionar este PR solo avisa a la app. El texto de la ley no cambia: la reforma se carga con el importador de leyes-gt (skill `nueva-norma`) y pasa por revisión jurídica.',
      '',
    );
  }
  return l.join('\n');
}
