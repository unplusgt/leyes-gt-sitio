// Noticias del Diario de Centro América (dca.gob.gt) por su API pública de WordPress.
// No es la publicación oficial, pero anuncia a diario los decretos aprobados, vetados y publicados.

import { extraerAcuerdos, extraerDecretos, textoPlano } from '../lib/decretos.mjs';

export const API_DCA = 'https://dca.gob.gt/wp-json/wp/v2/posts';
export const BUSQUEDAS = ['decreto', 'reformas', 'acuerdo gubernativo'];
export const DIAS_ATRAS = 10;

export function urlBusqueda(termino, hoy) {
  const desde = new Date(hoy.getTime() - DIAS_ATRAS * 86_400_000).toISOString().slice(0, 19);
  const q = new URLSearchParams({ search: termino, per_page: '50', orderby: 'date', after: desde, _fields: 'id,date,link,title,content' });
  return `${API_DCA}?${q}`;
}

/** Señales de la respuesta de la API: solo las noticias que citan un decreto o un acuerdo. */
export function senalesDeNoticias(publicaciones) {
  return publicaciones.flatMap((p) => {
    const titulo = textoPlano(p.title?.rendered);
    const texto = textoPlano(p.content?.rendered).slice(0, 6000);
    const todo = `${titulo}. ${texto}`;
    if (extraerDecretos(todo).length === 0 && extraerAcuerdos(todo).length === 0) return [];
    return [{ id: `dca-noticias:${p.id}`, fuente: 'dca-noticias', fecha: String(p.date).slice(0, 10), titulo, enlace: p.link, texto }];
  });
}

export async function revisarDcaNoticias({ descargar, hoy }) {
  const porId = new Map();
  for (const termino of BUSQUEDAS) {
    const lista = await descargar(urlBusqueda(termino, hoy), { json: true });
    for (const s of senalesDeNoticias(Array.isArray(lista) ? lista : [])) porId.set(s.id, s);
  }
  const senales = [...porId.values()];
  return { estado: 'ok', detalle: `${senales.length} noticias de los últimos ${DIAS_ATRAS} días citan decretos o acuerdos.`, senales };
}
