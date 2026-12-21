import assert from 'node:assert/strict';
import { test } from 'node:test';

import { anioCompleto, extraerAcuerdos, extraerDecretos, hablaDeReforma, textoPlano } from '../lib/decretos.mjs';

test('reconoce decretos del Congreso en sus formas habituales', () => {
  const t = 'El Decreto 33-2026 reforma el Decreto Número 132-96 y el Decreto No. 6-91; también cita el decreto 33-2026.';
  assert.deepEqual(
    extraerDecretos(t).map((d) => [d.clave, d.anio, d.gubernativo]),
    [
      ['33-2026', 2026, false],
      ['132-96', 1996, false],
      ['6-91', 1991, false],
    ],
  );
});

test('distingue los decretos gubernativos', () => {
  const [d] = extraerDecretos('prorrogada mediante el Decreto Gubernativo 9-2026');
  assert.equal(d.gubernativo, true);
  assert.equal(d.clave, '9-2026');
});

test('no confunde fechas ni números largos con decretos', () => {
  assert.deepEqual(extraerDecretos('el decreto entra en vigor el 15-12-2026'), []);
  assert.deepEqual(extraerDecretos('Decreto 33-20261'), []);
});

test('reconoce acuerdos gubernativos y ministeriales', () => {
  const t = 'Acuerdo Gubernativo número 243-2026, Acuerdo Ministerial Número 4051-2026 y ACUERDO DE DIRECTORIO NÚMERO 26-2026';
  assert.deepEqual(
    extraerAcuerdos(t).map((a) => [a.tipo, a.clave]),
    [
      ['gubernativo', '243-2026'],
      ['ministerial', '4051-2026'],
      ['de directorio', '26-2026'],
    ],
  );
});

test('años de dos cifras', () => {
  assert.equal(anioCompleto('96'), 1996);
  assert.equal(anioCompleto('05'), 2005);
  assert.equal(anioCompleto('2024'), 2024);
});

test('detecta lenguaje de reforma', () => {
  assert.ok(hablaDeReforma('Congreso aprueba reformas a la Ley de Tránsito'));
  assert.ok(hablaDeReforma('el decreto modifica el artículo 5'));
  assert.ok(!hablaDeReforma('Congreso ratifica ampliación del Estado de Sitio'));
});

test('texto plano sin HTML', () => {
  assert.equal(textoPlano('<p>Ley&nbsp;de <b>Tránsito</b> &#8211; reforma</p><script>x()</script>'), 'Ley de Tránsito – reforma');
});
