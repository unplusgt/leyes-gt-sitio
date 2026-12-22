import assert from 'node:assert/strict';
import { test } from 'node:test';

import { analizar, combinarArchivo, ESTADO_INICIAL, entradasDe, estadoDespues, MARCA_BORRADOR } from '../lib/propuesta.mjs';
import { erroresArchivo } from '../lib/validar.mjs';

const HOY = new Date('2026-12-21T19:00:00Z');
const noticia = (id, titulo, texto = '', fecha = '2026-12-18') => ({
  id: `dca-noticias:${id}`,
  fuente: 'dca-noticias',
  fecha,
  titulo,
  texto,
  enlace: `https://dca.gob.gt/noticias/${id}/`,
});

test('propone una reforma para la ley antigua citada junto al decreto nuevo', () => {
  const a = analizar([noticia(1, 'Congreso aprueba reformas a la Ley de Tránsito', 'El Decreto 40-2026 reforma el Decreto 132-96.')], ESTADO_INICIAL, HOY);
  assert.equal(a.decretos.length, 1);
  const [e] = entradasDe(a.decretos[0]);
  assert.equal(e.normaId, 'gt-decreto-132-96');
  assert.equal(e.tipo, 'BORRADOR (reforma)');
  assert.equal(e.id, '2026-12-18-gt-decreto-132-96-reforma-40-2026');
  assert.equal(e.decreto, 'Decreto 40-2026');
  assert.ok(e.titulo.startsWith(MARCA_BORRADOR));
});

test('un decreto nuevo sin reforma se propone como norma nueva', () => {
  const a = analizar([noticia(2, 'Congreso ratifica ampliación del Estado de Sitio', 'aprobó el Decreto 33-2026')], ESTADO_INICIAL, HOY);
  const [e] = entradasDe(a.decretos[0]);
  assert.equal(e.tipo, 'BORRADOR (nueva)');
  assert.equal(e.normaId, 'gt-decreto-33-2026');
});

test('ignora decretos antiguos sin decreto nuevo, gubernativos y lo ya visto o propuesto', () => {
  const senales = [
    noticia(3, 'Historia de la Ley de Tránsito', 'El Decreto 132-96 cumple 30 años.'),
    noticia(4, 'Estado de sitio', 'Decreto Gubernativo 9-2026'),
    noticia(5, 'Ya visto', 'Decreto 1-2026'),
    noticia(6, 'Ya propuesto', 'Decreto 2-2026'),
  ];
  const estado = { ...ESTADO_INICIAL, vistas: ['dca-noticias:5'], decretos: ['2-2026'] };
  const a = analizar(senales, estado, HOY);
  assert.deepEqual(a.decretos, []);
  assert.deepEqual(a.acuerdos.map((x) => x.nombre), ['Decreto Gubernativo 9-2026']);
  assert.deepEqual(a.nuevas.map((s) => s.id), ['dca-noticias:3', 'dca-noticias:4', 'dca-noticias:6']);
});

test('la publicación oficial va primero como fuente', () => {
  const oficial = { id: 'dca-legal:x', fuente: 'dca-legal', fecha: '2026-12-20', titulo: 'DECRETO NÚMERO 40-2026', texto: '', enlace: 'https://legal.dca.gob.gt/x' };
  const a = analizar([noticia(7, 'Aprueban Decreto 40-2026', '', '2026-12-17'), oficial], ESTADO_INICIAL, HOY);
  const [e] = entradasDe(a.decretos[0]);
  assert.equal(e.fuente, 'https://legal.dca.gob.gt/x');
  assert.equal(e.fecha, '2026-12-20');
});

test('combina sin repetir ids y crea el archivo si falta', () => {
  const entrada = { id: 'a', normaId: 'gt-x', fecha: '2026-12-21', tipo: 'aviso', titulo: 't', detalle: 'd' };
  const r1 = combinarArchivo(undefined, [entrada], '2026-12-21');
  assert.equal(r1.agregadas, 1);
  assert.deepEqual(r1.archivo.novedades, [entrada]);
  const r2 = combinarArchivo(r1.archivo, [entrada], '2026-12-22');
  assert.equal(r2.agregadas, 0);
  assert.equal(r2.archivo.actualizado, '2026-12-21');
});

test('el estado recuerda señales y decretos propuestos', () => {
  const a = analizar([noticia(8, 'Aprueban Decreto 41-2026')], ESTADO_INICIAL, HOY);
  const e = estadoDespues(ESTADO_INICIAL, a, { x: { estado: 'ok' } }, HOY);
  assert.deepEqual(e.vistas, ['dca-noticias:8']);
  assert.deepEqual(e.decretos, ['41-2026']);
  assert.equal(analizar([noticia(9, 'Otra vez Decreto 41-2026')], e, HOY).decretos.length, 0);
});

test('la validación rechaza borradores del monitor y acepta la entrada ya redactada', () => {
  const a = analizar([noticia(10, 'Aprueban reformas', 'Decreto 40-2026 reforma el Decreto 132-96')], ESTADO_INICIAL, HOY);
  const { archivo } = combinarArchivo(undefined, entradasDe(a.decretos[0]), '2026-12-21');
  assert.match(erroresArchivo(archivo).join('\n'), /BORRADOR/);
  const [n] = archivo.novedades;
  const redactada = { ...n, tipo: 'reforma', titulo: 'Reforma a la Ley de Tránsito', detalle: 'Cambia las multas del artículo 5.' };
  assert.deepEqual(erroresArchivo({ ...archivo, novedades: [redactada] }), []);
});

test('la validación aplica las reglas de la app', () => {
  const errores = erroresArchivo({
    version: 1,
    pais: 'gt',
    actualizado: '2026-12-21',
    novedades: [{ id: 'a', normaId: 'x', fecha: '21/12/2026', tipo: 'otro', titulo: '', detalle: 'd', fuente: 'http://inseguro' }],
  });
  assert.equal(errores.length, 4);
  assert.deepEqual(erroresArchivo({ version: 2, pais: 'gt', actualizado: '2026-12-21', novedades: [] }).length, 1);
});
