// Índice de decretos aprobados del Congreso de la República.
// congreso.gob.gt tiene un cortafuegos (Incapsula) que rechaza descargas automáticas: si responde
// con su página de desafío, la fuente queda "bloqueada" y el monitor sigue con las demás.

import { esDesafio } from '../lib/red.mjs';
import { senalesDeIndice } from './indice.mjs';

export const URL_CONGRESO = 'https://www.congreso.gob.gt/consulta-legislativa/decretos-aprobados';

export async function revisarCongreso({ descargar, hoyISO }) {
  const html = await descargar(URL_CONGRESO);
  if (esDesafio(html)) return { estado: 'bloqueado', detalle: 'El cortafuegos del Congreso (Incapsula) rechazó la descarga automática.', senales: [] };
  const senales = senalesDeIndice(html, { base: URL_CONGRESO, fuente: 'congreso', fecha: hoyISO });
  return { estado: 'ok', detalle: `${senales.length} enlaces con decretos en el índice.`, senales };
}
