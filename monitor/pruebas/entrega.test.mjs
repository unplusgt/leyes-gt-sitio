// Entrega de borradores: si falla después de guardar el estado, la siguiente ejecución recupera
// lo pendiente sin duplicar ni pisar lo que una persona ya editó en el PR.

import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { analizar, combinarArchivo, confirmarEntrega, ESTADO_INICIAL, encolar, estadoDespues } from '../lib/propuesta.mjs';

const HOY = new Date('2026-12-21T19:00:00Z');
const noticia = (id, titulo) => ({ id: `dca-noticias:${id}`, fuente: 'dca-noticias', fecha: '2026-12-18', titulo, texto: '', enlace: `https://dca.gob.gt/n/${id}/` });

test('lo detectado queda en la cola aunque ya se marque como visto', () => {
  const a = analizar([noticia(1, 'Aprueban Decreto 40-2026')], ESTADO_INICIAL, HOY);
  const e = estadoDespues(ESTADO_INICIAL, a, {}, HOY);
  assert.deepEqual(e.decretos, ['40-2026']);
  assert.deepEqual(e.pendientes.map((p) => p.id), ['2026-12-18-gt-decreto-40-2026']);
  // Segunda revisión sin nada nuevo: la cola se conserva.
  const e2 = estadoDespues(e, analizar([noticia(1, 'Aprueban Decreto 40-2026')], e, HOY), {}, HOY);
  assert.deepEqual(e2.pendientes, e.pendientes);
});

test('encolar no repite ids y confirmar solo quita lo entregado', () => {
  const a = { id: 'a' };
  const b = { id: 'b' };
  assert.deepEqual(encolar([a], [a, b, b]), [a, b]);
  const estado = { ...ESTADO_INICIAL, pendientes: [a, b] };
  assert.deepEqual(confirmarEntrega(estado, { novedades: [{ id: 'a', titulo: 'editada' }] }).pendientes, [b]);
  assert.deepEqual(confirmarEntrega(estado, undefined).pendientes, [a, b]);
});

test('reentregar no pisa una entrada editada', () => {
  const borrador = { id: 'a', normaId: 'gt-x', fecha: '2026-12-21', tipo: 'BORRADOR (nueva)', titulo: 'BORRADOR: x', detalle: 'BORRADOR' };
  const editada = { ...borrador, tipo: 'nueva', titulo: 'Ley nueva', detalle: 'Redactada por una persona.' };
  const archivo = { version: 1, pais: 'gt', actualizado: '2026-12-21', novedades: [editada] };
  const r = combinarArchivo(archivo, [borrador, { ...borrador, id: 'b' }], '2026-12-22');
  assert.equal(r.agregadas, 1);
  assert.deepEqual(r.archivo.novedades.find((n) => n.id === 'a'), editada);
});

// --- Dos ejecuciones reales de monitor/entregar.sh contra un repositorio Git local ---------------

const RAIZ = fileURLToPath(new URL('../..', import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), 'entrega-'));
after(() => rmSync(tmp, { recursive: true, force: true }));

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', env: { ...process.env, GIT_AUTHOR_NAME: 'p', GIT_AUTHOR_EMAIL: 'p@p', GIT_COMMITTER_NAME: 'p', GIT_COMMITTER_EMAIL: 'p@p' } }).trim();
const json = (texto) => JSON.parse(texto);

function preparar() {
  const origen = join(tmp, 'origen.git');
  git(tmp, 'init', '-q', '--bare', '-b', 'main', origen);
  // El remoto rechaza las ramas del monitor mientras exista el archivo "rechazar".
  writeFileSync(
    join(origen, 'hooks/pre-receive'),
    `#!/bin/sh\nwhile read a b ref; do case "$ref" in refs/heads/monitor/*) [ -f "${tmp}/rechazar" ] && { echo rechazado >&2; exit 1; };; esac; done\nexit 0\n`,
    { mode: 0o755 },
  );
  const base = join(tmp, 'base');
  git(tmp, 'clone', '-q', origen, base);
  cpSync(join(RAIZ, 'monitor'), join(base, 'monitor'), { recursive: true, filter: (f) => !/estado\.json$|informe\.md$/.test(f) });
  git(base, 'add', '-A');
  git(base, 'commit', '-q', '-m', 'base');
  git(base, 'push', '-q', 'origin', 'HEAD:main');
  // gh de prueba: registra las llamadas y responde "pr list" con el PR abierto que se le indique.
  const bin = join(tmp, 'bin');
  execFileSync('mkdir', ['-p', bin]);
  writeFileSync(
    join(bin, 'gh'),
    `#!/bin/sh\necho "$*" >> "${tmp}/gh.log"\ncase "$1 $2" in\n "pr list") cat "${tmp}/abierto" 2>/dev/null; true;;\n "pr create") echo https://github.com/x/y/pull/9;;\n "pr comment") cat "$5" > "${tmp}/comentario.md";;\nesac\n`,
    { mode: 0o755 },
  );
  return { origen, bin };
}

function ejecutar({ origen, bin }, nombre, pendientes) {
  const dir = join(tmp, nombre);
  git(tmp, 'clone', '-q', '-b', 'main', origen, dir);
  // Lo que deja monitor/revisar.mjs: estado con la cola e informe.
  const ruta = join(dir, 'monitor/estado.json');
  const estado = existsSync(ruta) ? json(readFileSync(ruta, 'utf8')) : { ...ESTADO_INICIAL };
  writeFileSync(ruta, JSON.stringify({ ...estado, pendientes: encolar(estado.pendientes, pendientes) }, null, 2));
  writeFileSync(join(dir, 'monitor/informe.md'), `# Informe ${nombre}\n`);
  const temp = join(tmp, `temp-${nombre}`);
  execFileSync('mkdir', ['-p', temp]);
  return spawnSync('bash', ['monitor/entregar.sh'], {
    cwd: dir,
    encoding: 'utf8',
    env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, FECHA: '2026-12-21', RUNNER_TEMP: temp, GITHUB_RUN_ID: nombre, GITHUB_STEP_SUMMARY: '' },
  });
}

const borrador = (id) => ({ id, normaId: `gt-${id}`, fecha: '2026-12-21', tipo: 'BORRADOR (nueva)', titulo: `BORRADOR: ${id}`, detalle: 'BORRADOR: confirmar.' });
const enRemoto = (origen, ref, ruta) => json(git(origen, 'show', `${ref}:${ruta}`));

test('falla la entrega después de guardar el estado: se recupera sin duplicar ni pisar ediciones', { skip: spawnSync('git', ['--version']).status !== 0 }, () => {
  const repo = preparar();
  const { origen } = repo;

  // Ejecución 1: el push de la rama falla después de guardar el estado.
  writeFileSync(join(tmp, 'rechazar'), '');
  const r1 = ejecutar(repo, 'uno', [borrador('a')]);
  assert.notEqual(r1.status, 0, 'la entrega debía fallar');
  assert.deepEqual(enRemoto(origen, 'main', 'monitor/estado.json').pendientes.map((p) => p.id), ['a'], 'el pendiente sigue en main');
  assert.equal(git(origen, 'branch', '--list', 'monitor/*'), '', 'no se publicó ninguna rama');

  // Ejecución 2: el remoto ya acepta; se entrega "a" y se vacía la cola.
  rmSync(join(tmp, 'rechazar'));
  const r2 = ejecutar(repo, 'dos', []);
  assert.equal(r2.status, 0, r2.stderr);
  const rama = 'monitor/novedades-2026-12-21-dos';
  assert.deepEqual(enRemoto(origen, rama, 'novedades/gt.json').novedades.map((n) => n.id), ['a']);
  assert.deepEqual(enRemoto(origen, 'main', 'monitor/estado.json').pendientes, []);
  assert.match(readFileSync(join(tmp, 'gh.log'), 'utf8'), /pr create --base main --head monitor\/novedades-2026-12-21-dos/);

  // Una persona edita "a" en el PR.
  const edicion = join(tmp, 'edicion');
  git(tmp, 'clone', '-q', '-b', rama, origen, edicion);
  const archivo = json(readFileSync(join(edicion, 'novedades/gt.json'), 'utf8'));
  archivo.novedades[0] = { ...archivo.novedades[0], tipo: 'nueva', titulo: 'Título revisado', detalle: 'Detalle revisado.' };
  writeFileSync(join(edicion, 'novedades/gt.json'), JSON.stringify(archivo, null, 2));
  git(edicion, 'commit', '-q', '-am', 'revisión humana');
  git(edicion, 'push', '-q', 'origin', rama);

  // Ejecución 3: el PR sigue abierto; la cola trae "a" otra vez (confirmación perdida) y "b".
  writeFileSync(join(tmp, 'abierto'), `${rama} https://github.com/x/y/pull/9\n`);
  const r3 = ejecutar(repo, 'tres', [borrador('a'), borrador('b')]);
  assert.equal(r3.status, 0, r3.stderr);
  const final = enRemoto(origen, rama, 'novedades/gt.json').novedades;
  assert.deepEqual(final.map((n) => n.id).sort(), ['a', 'b'], 'sin duplicados');
  assert.equal(final.find((n) => n.id === 'a').titulo, 'Título revisado', 'la edición humana se conserva');
  assert.equal(final.find((n) => n.id === 'b').tipo, 'BORRADOR (nueva)', 'lo nuevo llega como borrador');
  assert.deepEqual(enRemoto(origen, 'main', 'monitor/estado.json').pendientes, []);
  assert.match(readFileSync(join(tmp, 'gh.log'), 'utf8'), /pr comment https:\/\/github.com\/x\/y\/pull\/9/);
  // El comentario lleva el informe de esta ejecución, no el viejo que trae la rama del PR.
  assert.equal(readFileSync(join(tmp, 'comentario.md'), 'utf8'), '# Informe tres\n');
});
