// Validación de novedades/<pais>.json con las mismas reglas que la app (src/data/novedades.ts de
// leyes-gt). La app descarta en silencio una novedad mal formada; aquí se rechaza para verla antes.

import { MARCA_BORRADOR } from './propuesta.mjs';

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const TIPOS = new Set(['reforma', 'nueva', 'aviso']);

const texto = (v, min, max) => typeof v === 'string' && v.length >= min && v.length <= max;

/** Errores del archivo (lista vacía si es válido y no quedan borradores del monitor). */
export function erroresArchivo(archivo) {
  const errores = [];
  if (!archivo || typeof archivo !== 'object') return ['El archivo no es un objeto JSON.'];
  if (archivo.version !== 1) errores.push('"version" debe ser 1 (la app ignora el archivo entero si no).');
  if (typeof archivo.pais !== 'string') errores.push('"pais" debe ser texto.');
  if (!FECHA.test(archivo.actualizado ?? '')) errores.push('"actualizado" debe ser AAAA-MM-DD.');
  if (!Array.isArray(archivo.novedades)) return [...errores, '"novedades" debe ser una lista.'];
  const ids = new Set();
  archivo.novedades.forEach((n, i) => {
    const donde = `novedades[${i}]${n?.id ? ` (${n.id})` : ''}`;
    const mal = (m) => errores.push(`${donde}: ${m}`);
    if (!n || typeof n !== 'object') return mal('no es un objeto.');
    if (!texto(n.id, 1, 200)) mal('"id" de 1 a 200 caracteres.');
    else if (ids.has(n.id)) mal('"id" repetido.');
    else ids.add(n.id);
    if (!texto(n.normaId, 1, 120)) mal('"normaId" de 1 a 120 caracteres.');
    if (!FECHA.test(n.fecha ?? '')) mal('"fecha" debe ser AAAA-MM-DD.');
    if (!TIPOS.has(n.tipo)) mal('"tipo" debe ser reforma, nueva o aviso.');
    if (!texto(n.titulo, 1, 160)) mal('"titulo" de 1 a 160 caracteres.');
    if (!texto(n.detalle, 0, 600)) mal('"detalle" de hasta 600 caracteres.');
    if (n.decreto !== undefined && !texto(n.decreto, 0, 80)) mal('"decreto" de hasta 80 caracteres.');
    if (n.fuente !== undefined) {
      try {
        if (new URL(n.fuente).protocol !== 'https:') mal('"fuente" debe empezar con https://.');
      } catch {
        mal('"fuente" no es un enlace válido.');
      }
    }
    if ([n.tipo, n.titulo, n.detalle].some((t) => typeof t === 'string' && t.includes(MARCA_BORRADOR)))
      mal(`sigue marcada como ${MARCA_BORRADOR}: confírmala en la fuente oficial y escribe el tipo, el título y el detalle definitivos.`);
  });
  return errores;
}
