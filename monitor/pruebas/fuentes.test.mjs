import assert from 'node:assert/strict';
import { test } from 'node:test';

import { senalesDeNoticias, urlBusqueda } from '../fuentes/dca-noticias.mjs';
import { senalesDeIndice } from '../fuentes/indice.mjs';
import { esDesafio } from '../lib/red.mjs';

test('noticias: solo las que citan decretos o acuerdos, con fecha del día', () => {
  const senales = senalesDeNoticias([
    { id: 1, date: '2026-12-18T00:58:00', link: 'https://dca.gob.gt/n/1/', title: { rendered: 'Congreso ratifica ampliaci&#243;n' }, content: { rendered: '<p>aprobó el Decreto 33-2026</p>' } },
    { id: 2, date: '2026-12-18T00:10:00', link: 'https://dca.gob.gt/n/2/', title: { rendered: 'Tumbas' }, content: { rendered: '<p>historia</p>' } },
  ]);
  assert.deepEqual(senales.map((s) => [s.id, s.fecha, s.titulo]), [['dca-noticias:1', '2026-12-18', 'Congreso ratifica ampliación']]);
});

test('noticias: la búsqueda pide solo los últimos días', () => {
  const u = new URL(urlBusqueda('decreto', new Date('2026-12-21T00:00:00Z')));
  assert.equal(u.searchParams.get('after'), '2026-12-11T00:00:00');
  assert.equal(u.searchParams.get('search'), 'decreto');
});

test('índice: enlaces que citan decretos por texto o por nombre de archivo', () => {
  const html = `
    <ul>
      <li><a href="/assets/uploads/info_legislativo/decretos/2026/d82be-40-2026.pdf">Descargar</a> Reformas a la Ley de Tránsito, Decreto 132-96</li>
      <li><a href="https://legal.dca.gob.gt/pub/123">DECRETO NÚMERO 41-2026</a></li>
      <li><a href="/contacto">Contacto</a></li>
    </ul>`;
  const s = senalesDeIndice(html, { base: 'https://www.congreso.gob.gt/x', fuente: 'congreso', fecha: '2026-12-21' });
  assert.equal(s.length, 2);
  assert.equal(s[0].enlace, 'https://www.congreso.gob.gt/assets/uploads/info_legislativo/decretos/2026/d82be-40-2026.pdf');
  assert.match(s[0].texto, /Decreto 40-2026/);
  assert.match(s[0].texto, /Reformas/);
  assert.equal(s[1].titulo, 'DECRETO NÚMERO 41-2026');
});

test('reconoce las páginas de desafío de los cortafuegos', () => {
  assert.ok(esDesafio('<script src="/_Incapsula_Resource?SWJIYLWA=1"></script>'));
  assert.ok(!esDesafio('<html><body>Decretos</body></html>'));
});
