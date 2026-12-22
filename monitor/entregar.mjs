#!/usr/bin/env node
// Suma los borradores pendientes de monitor/estado.json a un archivo de novedades (la rama del PR
// del monitor) sin repetir ids ni tocar las entradas que una persona ya editó.
// Uso: node monitor/entregar.mjs novedades/gt.json  → imprime cuántas agregó.

import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { combinarArchivo } from './lib/propuesta.mjs';

const ESTADO = join(dirname(fileURLToPath(import.meta.url)), 'estado.json');
const [archivo] = process.argv.slice(2);
const leer = async (ruta) => JSON.parse(await readFile(ruta, 'utf8'));

const { pendientes = [] } = await leer(ESTADO);
const actual = await leer(archivo).catch((e) => (e.code === 'ENOENT' ? undefined : Promise.reject(e)));
const hoyISO = new Date(Date.now() - 6 * 3_600_000).toISOString().slice(0, 10);
const r = combinarArchivo(actual, pendientes, hoyISO);
if (r.agregadas > 0) await writeFile(archivo, `${JSON.stringify(r.archivo, null, 2)}\n`);
console.log(r.agregadas);
