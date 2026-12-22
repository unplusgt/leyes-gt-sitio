// Reconocimiento de decretos y acuerdos en texto libre (noticias, índices, ediciones del Diario).
// Lógica pura: sin red ni archivos, para poder probarla.

const NUMERO = String.raw`(?:n[uú]mero\s+|no\.\s*|n\.?\s*[º°o]\.?\s*)?`;

// "Decreto 33-2026", "Decreto Número 6-91", "Decreto No. 132-96", "Decreto Gubernativo 9-2026".
const RE_DECRETO = new RegExp(
  String.raw`\bdecreto\s+(gubernativo\s+|ley\s+|legislativo\s+)?(?:del\s+congreso\s+)?${NUMERO}(\d{1,3})\s*[-–]\s*(\d{4}|\d{2})(?!\d)`,
  'giu',
);

// "Acuerdo Gubernativo número 243-2026", "Acuerdo Ministerial 4051-2026", "Acuerdo Legislativo 5-2026",
// "Acuerdo de Directorio número 26-2026" (SAT).
const RE_ACUERDO = new RegExp(
  String.raw`\bacuerdo\s+(gubernativo|ministerial|legislativo|de\s+directorio)\s+${NUMERO}(\d{1,5})\s*[-–]\s*(\d{4}|\d{2})(?!\d)`,
  'giu',
);

/** Año de cuatro cifras: los decretos antiguos se citan con dos ("132-96"). */
export function anioCompleto(anio) {
  const n = Number(anio);
  if (String(anio).length === 4) return n;
  return n >= 45 ? 1900 + n : 2000 + n;
}

/** Id de la app para un decreto del Congreso, con el año como se cita ("132-96", "33-2024"). */
export const normaIdDeDecreto = (clave) => `gt-decreto-${clave}`;

/**
 * Decretos citados en un texto, sin repetir.
 * `gubernativo` distingue los del Ejecutivo; los del Congreso son los que cambian leyes.
 */
export function extraerDecretos(texto) {
  const vistos = new Map();
  for (const m of texto.matchAll(RE_DECRETO)) {
    const gubernativo = /gubernativo/i.test(m[1] ?? '');
    const clave = `${Number(m[2])}-${m[3]}`;
    const llave = `${gubernativo ? 'g' : 'c'}:${clave}`;
    if (!vistos.has(llave)) vistos.set(llave, { clave, numero: Number(m[2]), anio: anioCompleto(m[3]), gubernativo });
  }
  return [...vistos.values()];
}

/** Acuerdos gubernativos, ministeriales y legislativos citados en un texto. */
export function extraerAcuerdos(texto) {
  const vistos = new Map();
  for (const m of texto.matchAll(RE_ACUERDO)) {
    const tipo = m[1].toLowerCase().replace(/\s+/g, ' ');
    const clave = `${Number(m[2])}-${m[3]}`;
    const llave = `${tipo}:${clave}`;
    if (!vistos.has(llave)) vistos.set(llave, { tipo, clave, anio: anioCompleto(m[3]) });
  }
  return [...vistos.values()];
}

/** El texto habla de reformar algo ("reforma", "reformas", "reformó", "modifica"). */
export const hablaDeReforma = (texto) => /\breform[aóoe]\w*|\bmodific[aó]\w*|\bderog[aó]\w*/iu.test(texto);

/** Quita etiquetas y entidades HTML y deja espacios simples. */
export function textoPlano(html) {
  return String(html ?? '')
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/&#8211;|&ndash;/g, '–')
    .replace(/&#8220;|&#8221;|&quot;|&ldquo;|&rdquo;/g, '"')
    .replace(/&#8216;|&#8217;|&lsquo;|&rsquo;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}
