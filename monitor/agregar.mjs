#!/usr/bin/env node
// Suma entradas nuevas a un archivo de novedades sin repetir ids ni tocar las ya editadas.
// Lo usa el flujo del monitor cuando ya hay un PR de novedades abierto.
// Uso: node monitor/agregar.mjs novedades/gt.json entradas.json  → imprime cuántas agregó.

import { readFile, writeFile } from 'node:fs/promises';

import { combinarArchivo } from './lib/propuesta.mjs';

const [archivo, entradas] = process.argv.slice(2);
const leer = async (ruta) => JSON.parse(await readFile(ruta, 'utf8'));
const actual = await leer(archivo).catch((e) => (e.code === 'ENOENT' ? undefined : Promise.reject(e)));
const hoyISO = new Date(Date.now() - 6 * 3_600_000).toISOString().slice(0, 10);
const r = combinarArchivo(actual, await leer(entradas), hoyISO);
if (r.agregadas > 0) await writeFile(archivo, `${JSON.stringify(r.archivo, null, 2)}\n`);
console.log(r.agregadas);
