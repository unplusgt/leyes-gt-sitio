// Publicaciones legales del Diario de Centro América (legal.dca.gob.gt): Organismo Legislativo →
// Decretos, Organismo Ejecutivo → Acuerdos Gubernativos, etc. Es la publicación oficial.

import { esDesafio } from '../lib/red.mjs';
import { senalesDeIndice } from './indice.mjs';

export const URL_DCA_LEGAL = 'https://legal.dca.gob.gt/';

export async function revisarDcaLegal({ descargar, hoyISO }) {
  const html = await descargar(URL_DCA_LEGAL);
  if (esDesafio(html)) return { estado: 'bloqueado', detalle: 'El cortafuegos del Diario rechazó la descarga automática.', senales: [] };
  const senales = senalesDeIndice(html, { base: URL_DCA_LEGAL, fuente: 'dca-legal', fecha: hoyISO });
  return { estado: 'ok', detalle: `${senales.length} publicaciones con decretos o acuerdos en la portada legal.`, senales };
}
