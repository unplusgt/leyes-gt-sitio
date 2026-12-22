// Lectura genérica de un índice HTML: enlaces cuyo texto, contexto o dirección citan un decreto.
// Sirve para el índice de decretos del Congreso y para las publicaciones legales del Diario.

import { extraerAcuerdos, extraerDecretos, textoPlano } from '../lib/decretos.mjs';

const RE_ENLACE = /<a\b[^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
// Archivos del Congreso: ".../decretos/2024/d82be-33-2024.pdf", ".../gtdcx132-1996.pdf".
// Bordes de bloque: el contexto de un enlace no cruza a la fila o el párrafo vecinos.
const BLOQUE = /<\/?(?:li|tr|td|p|div|article|section|h[1-6]|ul|ol|table|br)\b[^>]*>/gi;

function contextoDe(html, inicio, fin) {
  const antes = html.slice(Math.max(0, inicio - 300), inicio);
  const bordesAntes = [...antes.matchAll(BLOQUE)];
  const desde = bordesAntes.length ? bordesAntes.at(-1).index + bordesAntes.at(-1)[0].length : 0;
  const despues = html.slice(fin, fin + 300);
  const borde = despues.search(BLOQUE);
  return `${antes.slice(desde)} ${html.slice(inicio, fin)} ${borde >= 0 ? despues.slice(0, borde) : despues}`;
}

const RE_ARCHIVO = /(?:^|[^\d])(\d{1,3})-((?:19|20)\d{2})\.pdf$/i;

function absoluto(href, base) {
  try {
    return new URL(href.replace(/&amp;/g, '&'), base).toString();
  } catch {
    return undefined;
  }
}

/**
 * Señales de un índice. Cada enlace que cita un decreto (o un acuerdo) da una señal con id estable
 * `<fuente>:<enlace>`; el texto incluye el resto de su fila o párrafo para captar "reforma".
 */
export function senalesDeIndice(html, { base, fuente, fecha }) {
  const senales = new Map();
  for (const m of html.matchAll(RE_ENLACE)) {
    const enlace = absoluto(m[1], base);
    if (!enlace || !/^https?:/.test(enlace)) continue;
    const titulo = textoPlano(m[2]);
    const contexto = textoPlano(contextoDe(html, m.index, m.index + m[0].length));
    const archivo = decodeURIComponent(new URL(enlace).pathname).match(RE_ARCHIVO);
    const desdeArchivo = archivo ? `Decreto ${Number(archivo[1])}-${archivo[2]}` : '';
    const texto = `${desdeArchivo} ${titulo} ${contexto}`;
    if (extraerDecretos(texto).length === 0 && extraerAcuerdos(texto).length === 0) continue;
    const id = `${fuente}:${enlace}`;
    if (!senales.has(id)) senales.set(id, { id, fuente, fecha, titulo: titulo || desdeArchivo || enlace, enlace, texto: `${desdeArchivo} ${contexto}` });
  }
  return [...senales.values()];
}
