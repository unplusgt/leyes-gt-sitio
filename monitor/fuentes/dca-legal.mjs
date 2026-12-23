// Edición legal del día del Diario de Centro América (legal.dca.gob.gt): la publicación oficial de
// decretos del Congreso, acuerdos gubernativos y ministeriales. La portada muestra el PDF del día
// (/Content/PDF/DocumentoDelDiaPdf.pdf, que solo se entrega con el Referer del sitio); su texto se
// saca con pdftotext (poppler-utils) y se divide en una sección por cada decreto o acuerdo. Algunas
// ediciones llegan escaneadas (solo imágenes): entonces se lee con OCR (pdftoppm + tesseract, español).

import { execFile } from 'node:child_process';
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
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
// En el texto por OCR el encabezado puede traer unas letras sueltas delante ("po DECRETO NÚMERO …").
const RE_ENCABEZADO = /^[^\n]{0,8}?\b((?:DECRETO|ACUERDO)\b[^\n]{0,60}?(?:N[ÚU]MERO|No\.)\s*\d{1,5}\s*[-–]\s*\d{2,4})[ \t]*$/gmu;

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

/** Menos texto que esto en todo el PDF significa que la edición viene escaneada. */
export const MINIMO_TEXTO = 500;

async function pdfATexto(pdf) {
  const carpeta = await mkdtemp(join(tmpdir(), 'dca-'));
  try {
    const ruta = join(carpeta, 'edicion.pdf');
    await writeFile(ruta, pdf);
    const { stdout } = await ejecutar('pdftotext', ['-enc', 'UTF-8', ruta, '-'], { maxBuffer: 64 * 1024 * 1024 });
    if (stdout.trim().length >= MINIMO_TEXTO) return { texto: stdout, ocr: false };
    // Edición escaneada: página por página a imagen en grises (150 ppp) y OCR en español.
    await ejecutar('pdftoppm', ['-r', '150', '-gray', ruta, join(carpeta, 'p')], { timeout: 600_000 });
    const paginas = (await readdir(carpeta)).filter((a) => a.startsWith('p-')).sort();
    let texto = '';
    for (const p of paginas) {
      const { stdout: t } = await ejecutar('tesseract', [join(carpeta, p), 'stdout', '-l', 'spa'], { maxBuffer: 16 * 1024 * 1024, timeout: 120_000 });
      texto += `${t}\n`;
    }
    return { texto, ocr: true };
  } finally {
    await rm(carpeta, { recursive: true, force: true });
  }
}

export async function revisarDcaLegal({ descargar, hoyISO }) {
  const pdf = await descargar(URL_PDF_DEL_DIA, { binario: true, referer: URL_DCA_LEGAL, milisegundos: 180_000 });
  if (pdf.subarray(0, 5).toString() !== '%PDF-') return { estado: 'error', detalle: 'La edición del día no llegó como PDF.', senales: [] };
  const { texto, ocr } = await pdfATexto(pdf);
  const fecha = fechaDeEdicion(texto) ?? hoyISO;
  const senales = senalesDeEdicion(texto, { fecha });
  const decretos = senales.filter((s) => s.decreto).length;
  const como = ocr ? ' Edición escaneada, leída con OCR: revisar los números con cuidado.' : '';
  if (senales.length === 0) return { estado: 'error', detalle: `Edición del ${fecha}: no se reconoció ninguna publicación.${como}`, senales };
  return { estado: 'ok', detalle: `Edición del ${fecha}: ${senales.length} publicaciones (${decretos} decretos del Congreso).${como}`, senales };
}
