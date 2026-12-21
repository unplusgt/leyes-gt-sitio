// Edición legal del día del Diario de Centro América (legal.dca.gob.gt): la publicación oficial de
// decretos del Congreso, acuerdos gubernativos y ministeriales. La portada muestra el PDF del día
// (/Content/PDF/DocumentoDelDiaPdf.pdf, que solo se entrega con el Referer del sitio); su texto se
// saca con pdftotext (poppler-utils) y se divide en una sección por cada decreto o acuerdo.

import { execFile } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

import { extraerDecretos } from '../lib/decretos.mjs';

export const URL_DCA_LEGAL = 'https://legal.dca.gob.gt/';
export const URL_PDF_DEL_DIA = 'https://legal.dca.gob.gt/Content/PDF/DocumentoDelDiaPdf.pdf';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** Fecha de la edición, de su encabezado ("LUNES 21 de DICIEMBRE de 2026 No. 19 Tomo CCCXXXI"). */
export function fechaDeEdicion(texto) {
  const m = texto.slice(0, 600).match(/(\d{1,2})\s+de\s+([a-záéíóú]+)\s+de\s+(\d{4})/i);
  const mes = m ? MESES.indexOf(m[2].toLowerCase().replace('setiembre', 'septiembre')) : -1;
  if (!m || mes < 0) return undefined;
  return `${m[3]}-${String(mes + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}

// Encabezado de cada publicación: "DECRETO NÚMERO 33-2026", "ACUERDO GUBERNATIVO NÚMERO 243-2026",
// "ACUERDO MINISTERIAL No. 679-2026", "DECRETO GUBERNATIVO NÚMERO 9-2026".
const RE_ENCABEZADO = /^[ \t]*((?:DECRETO|ACUERDO)\b[^\n]{0,60}?(?:N[ÚU]MERO|No\.)\s*\d{1,5}\s*[-–]\s*\d{2,4})[ \t]*$/gmu;

const normalizar = (t) => t.replace(/\s+/g, ' ').replace(/No\./i, 'NÚMERO').toUpperCase().trim();

/**
 * Una señal por publicación de la edición. El índice de la primera página repite los encabezados:
 * se queda la sección más larga de cada uno (el texto completo).
 */
export function senalesDeEdicion(texto, { fecha }) {
  const cortes = [...texto.matchAll(RE_ENCABEZADO)];
  const porEncabezado = new Map();
  cortes.forEach((m, i) => {
    const encabezado = normalizar(m[1]);
    const seccion = texto.slice(m.index, cortes[i + 1]?.index ?? texto.length);
    if ((porEncabezado.get(encabezado)?.length ?? -1) < seccion.length) porEncabezado.set(encabezado, seccion);
  });
  return [...porEncabezado].map(([encabezado, seccion]) => {
    const [propio] = extraerDecretos(encabezado);
    return {
      id: `dca-legal:${fecha}:${encabezado}`,
      fuente: 'dca-legal',
      fecha,
      titulo: `${encabezado[0]}${encabezado.slice(1).toLowerCase()}`,
      enlace: URL_DCA_LEGAL,
      texto: seccion.replace(/\s+/g, ' ').slice(0, 8000),
      ...(propio && !propio.gubernativo && encabezado.startsWith('DECRETO') ? { decreto: propio.clave } : {}),
    };
  });
}

const ejecutar = promisify(execFile);

async function pdfATexto(pdf) {
  const carpeta = await mkdtemp(join(tmpdir(), 'dca-'));
  try {
    const ruta = join(carpeta, 'edicion.pdf');
    await writeFile(ruta, pdf);
    const { stdout } = await ejecutar('pdftotext', ['-enc', 'UTF-8', ruta, '-'], { maxBuffer: 64 * 1024 * 1024 });
    return stdout;
  } finally {
    await rm(carpeta, { recursive: true, force: true });
  }
}

export async function revisarDcaLegal({ descargar, hoyISO }) {
  const pdf = await descargar(URL_PDF_DEL_DIA, { binario: true, referer: URL_DCA_LEGAL, milisegundos: 180_000 });
  if (pdf.subarray(0, 5).toString() !== '%PDF-') return { estado: 'error', detalle: 'La edición del día no llegó como PDF.', senales: [] };
  const texto = await pdfATexto(pdf);
  const fecha = fechaDeEdicion(texto) ?? hoyISO;
  const senales = senalesDeEdicion(texto, { fecha });
  const decretos = senales.filter((s) => s.decreto).length;
  return { estado: 'ok', detalle: `Edición del ${fecha}: ${senales.length} publicaciones (${decretos} decretos del Congreso).`, senales };
}
