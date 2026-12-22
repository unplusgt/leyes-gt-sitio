#!/usr/bin/env node
// Vacía de la cola de monitor/estado.json los borradores que ya están en el archivo entregado.
// Se llama solo después de que la rama y el PR (o el issue) quedaron publicados.
// Uso: node monitor/confirmar.mjs <copia de novedades/gt.json entregada>  → imprime los que quedan.

import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { confirmarEntrega } from './lib/propuesta.mjs';

const ESTADO = join(dirname(fileURLToPath(import.meta.url)), 'estado.json');
const [entregado] = process.argv.slice(2);
const leer = async (ruta) => JSON.parse(await readFile(ruta, 'utf8'));

const estado = confirmarEntrega(await leer(ESTADO), await leer(entregado));
await writeFile(ESTADO, `${JSON.stringify(estado, null, 2)}\n`);
console.log(estado.pendientes.length);
