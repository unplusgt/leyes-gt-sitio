#!/usr/bin/env node
// Monitor diario de cambios en las leyes de Guatemala.
// Revisa las fuentes, recuerda lo visto en monitor/estado.json, propone borradores en
// novedades/gt.json y escribe monitor/informe.md. No publica nada por sí solo: el flujo de
// GitHub Actions abre un PR que una persona revisa. Uso: node monitor/revisar.mjs

import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { revisarCongreso } from './fuentes/congreso.mjs';
import { revisarDcaLegal } from './fuentes/dca-legal.mjs';
import { revisarDcaNoticias } from './fuentes/dca-noticias.mjs';
import { informe } from './lib/informe.mjs';
import { analizar, combinarArchivo, ESTADO_INICIAL, entradasDe, estadoDespues } from './lib/propuesta.mjs';
import { descargar, esDesafio } from './lib/red.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const ARCHIVO_ESTADO = join(RAIZ, 'monitor/estado.json');
const ARCHIVO_INFORME = join(RAIZ, 'monitor/informe.md');
const ARCHIVO_NOVEDADES = join(RAIZ, 'novedades/gt.json');

const FUENTES = { 'dca-legal': revisarDcaLegal, congreso: revisarCongreso, 'dca-noticias': revisarDcaNoticias };

async function leerJson(ruta, porDefecto) {
  try {
    return JSON.parse(await readFile(ruta, 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT') return porDefecto;
    throw e;
  }
}

const escribirJson = async (ruta, datos) => {
  await mkdir(dirname(ruta), { recursive: true });
  await writeFile(ruta, `${JSON.stringify(datos, null, 2)}\n`);
};

async function salida(clave, valor) {
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `${clave}=${valor}\n`);
}

async function principal() {
  const ahora = new Date();
  // Fecha de Guatemala (UTC-6, sin horario de verano).
  const hoyISO = new Date(ahora.getTime() - 6 * 3_600_000).toISOString().slice(0, 10);
  const estado = { ...ESTADO_INICIAL, ...(await leerJson(ARCHIVO_ESTADO, ESTADO_INICIAL)) };

  const fuentes = {};
  const senales = [];
  for (const [nombre, revisar] of Object.entries(FUENTES)) {
    try {
      const r = await revisar({ descargar, hoy: ahora, hoyISO });
      fuentes[nombre] = { estado: r.estado, detalle: r.detalle, fecha: ahora.toISOString() };
      senales.push(...r.senales);
    } catch (e) {
      const bloqueado = e.estado === 403 && esDesafio(e.cuerpo);
      fuentes[nombre] = { estado: bloqueado ? 'bloqueado' : 'error', detalle: bloqueado ? 'Cortafuegos del sitio.' : String(e.message ?? e).slice(0, 200), fecha: ahora.toISOString() };
    }
    console.log(`${nombre}: ${fuentes[nombre].estado} · ${fuentes[nombre].detalle}`);
  }

  const analisis = analizar(senales, estado, ahora);
  const entradas = analisis.decretos.flatMap(entradasDe);
  let agregadas = 0;
  if (entradas.length > 0) {
    const r = combinarArchivo(await leerJson(ARCHIVO_NOVEDADES, undefined), entradas, hoyISO);
    agregadas = r.agregadas;
    if (agregadas > 0) await escribirJson(ARCHIVO_NOVEDADES, r.archivo);
    // Copia de las entradas para sumarlas a un PR del monitor que siga abierto (monitor/agregar.mjs).
    if (process.env.RUNNER_TEMP) await escribirJson(join(process.env.RUNNER_TEMP, 'entradas.json'), entradas);
  }

  const texto = informe({ hoyISO, fuentes, analisis, agregadas });
  await writeFile(ARCHIVO_INFORME, `${texto}\n`);
  await escribirJson(ARCHIVO_ESTADO, estadoDespues(estado, analisis, fuentes, ahora));
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `${texto}\n`);

  console.log(`Señales nuevas: ${analisis.nuevas.length} · decretos: ${analisis.decretos.length} · acuerdos: ${analisis.acuerdos.length} · borradores: ${agregadas}`);
  await salida('borradores', agregadas);
  await salida('fecha', hoyISO);
  // Si ninguna fuente respondió, el flujo falla para que se note.
  if (Object.values(fuentes).every((f) => f.estado !== 'ok')) {
    console.error('Ninguna fuente respondió.');
    process.exitCode = 1;
  }
}

await principal();
