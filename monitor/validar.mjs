#!/usr/bin/env node
// Valida los archivos novedades/*.json (formato de la app y sin borradores del monitor).
// Uso: node monitor/validar.mjs [archivo...]   (por defecto, todos los de novedades/)

import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { erroresArchivo } from './lib/validar.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
let archivos = process.argv.slice(2);
if (archivos.length === 0) {
  const carpeta = join(RAIZ, 'novedades');
  archivos = (await readdir(carpeta).catch(() => [])).filter((a) => a.endsWith('.json')).map((a) => join(carpeta, a));
}

let fallas = 0;
for (const archivo of archivos) {
  let errores;
  try {
    errores = erroresArchivo(JSON.parse(await readFile(archivo, 'utf8')));
  } catch (e) {
    errores = [`No se pudo leer: ${e.message}`];
  }
  if (errores.length === 0) console.log(`✅ ${archivo}`);
  else {
    fallas++;
    console.error(`❌ ${archivo}`);
    errores.forEach((e) => console.error(`   - ${e}`));
  }
}
if (archivos.length === 0) console.log('No hay archivos en novedades/.');
process.exitCode = fallas ? 1 : 0;
