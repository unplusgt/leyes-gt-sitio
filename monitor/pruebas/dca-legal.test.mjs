import assert from 'node:assert/strict';
import { test } from 'node:test';

import { fechaDeEdicion, senalesDeEdicion } from '../fuentes/dca-legal.mjs';
import { analizar, ESTADO_INICIAL, entradasDe } from '../lib/propuesta.mjs';

// Forma del texto que da pdftotext con la edición real (21 dic 2026), con un decreto inventado
// para la prueba.
const EDICION = `LUNES 21 de DICIEMBRE de 2026 No. 19 Tomo CCCXXXI

EN ESTA EDICIÓN ENCONTRARÁ:
ORGANISMO LEGISLATIVO
DECRETO NÚMERO 40-2026
Página 1
ORGANISMO EJECUTIVO
ACUERDO GUBERNATIVO NÚMERO 243-2026
Página 2
ACUERDO MINISTERIAL No. 679-2026
Página 3

CONGRESO DE LA REPÚBLICA DE GUATEMALA
DECRETO NÚMERO 40-2026
EL CONGRESO DE LA REPÚBLICA DE GUATEMALA
CONSIDERANDO: que es necesario actualizar las sanciones del Decreto Número 132-96, Ley de Tránsito,
y que el Decreto 15-2026 ...
DECRETA: Las siguientes REFORMAS AL DECRETO NÚMERO 132-96 DEL CONGRESO DE LA REPÚBLICA
Artículo 1. Se reforma el artículo 5 ...
ACUERDO GUBERNATIVO NÚMERO 243-2026
Guatemala, 16 de diciembre de 2026
EL PRESIDENTE DE LA REPÚBLICA ...
ACUERDO MINISTERIAL No. 679-2026
Guatemala, 10 de diciembre de 2026 ...
`;

test('fecha de la edición desde su encabezado', () => {
  assert.equal(fechaDeEdicion(EDICION), '2026-12-21');
  assert.equal(fechaDeEdicion('sin fecha'), undefined);
});

test('una señal por publicación, con el texto completo y no el del índice', () => {
  const s = senalesDeEdicion(EDICION, { fecha: '2026-12-21' });
  assert.deepEqual(
    s.map((x) => [x.titulo, x.decreto]),
    [
      ['Decreto número 40-2026', '40-2026'],
      ['Acuerdo gubernativo número 243-2026', undefined],
      ['Acuerdo ministerial número 679-2026', undefined],
    ],
  );
  assert.match(s[0].texto, /REFORMAS AL DECRETO NÚMERO 132-96/);
  assert.equal(s[0].id, 'dca-legal:2026-12-21:DECRETO NÚMERO 40-2026');
});

test('el decreto de la edición oficial propone la reforma y no los decretos que solo cita', () => {
  const senales = senalesDeEdicion(EDICION, { fecha: '2026-12-21' });
  const a = analizar(senales, ESTADO_INICIAL, new Date('2026-12-21T19:00:00Z'));
  assert.deepEqual(a.decretos.map((d) => d.clave), ['40-2026']);
  const [e] = entradasDe(a.decretos[0]);
  assert.equal(e.normaId, 'gt-decreto-132-96');
  assert.equal(e.fecha, '2026-12-21');
  assert.equal(e.fuente, 'https://legal.dca.gob.gt/');
  assert.deepEqual(a.acuerdos.map((x) => x.nombre).sort(), ['Acuerdo Gubernativo 243-2026', 'Acuerdo Ministerial 679-2026']);
});

// Forma del texto por OCR de una edición escaneada (22 dic 2026): letras sueltas antes del encabezado.
const EDICION_OCR = `ario De Centro América
MARTES 22 de DICIEMBRE de 2026 No. 20 Tomo CCCXXXI Director General
EN ESTA EDICIÓN ENCONTRARÁ: O
po DECRETO NÚMERO 33-2026
Pre ANISMOJEJECUNIVO EL CONGRESO DE LA REPÚBLICA DE GUATEMALA
CONSIDERANDO: Que el Estado ...
ACUERDO GUBERNATIVO NÚMERO 244-2026
Página 2
`;

test('OCR: reconoce encabezados con letras sueltas delante y la fecha de la portada', () => {
  assert.equal(fechaDeEdicion(EDICION_OCR), '2026-12-22');
  const s = senalesDeEdicion(EDICION_OCR, { fecha: '2026-12-22' });
  assert.deepEqual(
    s.map((x) => [x.titulo, x.decreto]),
    [
      ['Decreto número 33-2026', '33-2026'],
      ['Acuerdo gubernativo número 244-2026', undefined],
    ],
  );
});

test('un decreto ya propuesto que sale en la edición oficial se informa como publicado', () => {
  const senales = senalesDeEdicion(EDICION_OCR, { fecha: '2026-12-22' });
  const estado = { ...ESTADO_INICIAL, decretos: ['33-2026'] };
  const a = analizar(senales, estado, new Date('2026-12-22T19:00:00Z'));
  assert.deepEqual(a.decretos, []);
  assert.deepEqual(a.publicados.map((p) => [p.clave, p.evidencia.fecha]), [['33-2026', '2026-12-22']]);
});
