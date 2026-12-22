#!/usr/bin/env node
// Monitor diario de cambios en las leyes de Guatemala.
// Revisa las fuentes, recuerda lo visto en monitor/estado.json, encola los borradores nuevos en
// su lista `pendientes` y escribe monitor/informe.md. No publica nada: monitor/entregar.sh lleva
// los pendientes a un PR que una persona revisa. Uso: node monitor/revisar.mjs

import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { revisarCongreso } from './fuentes/congreso.mjs';
import { revisarDcaLegal } from './fuentes/dca-legal.mjs';
import { revisarDcaNoticias } from './fuentes/dca-noticias.mjs';
import { informe } from './lib/informe.mjs';
import { analizar, ESTADO_INICIAL, estadoDespues } from './lib/propuesta.mjs';
import { descargar, esDesafio } from './lib/red.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const ARCHIVO_ESTADO = join(RAIZ, 'monitor/estado.json');
const ARCHIVO_INFORME = join(RAIZ, 'monitor/informe.md');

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
  const despues = estadoDespues(estado, analisis, fuentes, ahora);

  const texto = informe({ hoyISO, fuentes, analisis, pendientes: despues.pendientes.length });
  await writeFile(ARCHIVO_INFORME, `${texto}\n`);
  // Lo visto y la cola de pendientes se guardan juntos: lo detectado no se pierde aunque la
  // entrega (monitor/entregar.sh) falle después.
  await escribirJson(ARCHIVO_ESTADO, despues);
  if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, `${texto}\n`);

  console.log(
    `Señales nuevas: ${analisis.nuevas.length} · decretos: ${analisis.decretos.length} · acuerdos: ${analisis.acuerdos.length} · pendientes de entregar: ${despues.pendientes.length}`,
  );
  await salida('pendientes', despues.pendientes.length);
  await salida('fecha', hoyISO);
  // Si ninguna fuente respondió, el flujo falla para que se note.
  if (Object.values(fuentes).every((f) => f.estado !== 'ok')) {
    console.error('Ninguna fuente respondió.');
    process.exitCode = 1;
  }
}

await principal();
