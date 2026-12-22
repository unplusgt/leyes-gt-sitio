// Descargas con límite de tiempo e identificación honesta del monitor.

export const AGENTE = 'LeyesGT-monitor/1.0 (+https://github.com/unplusgt/leyes-gt-sitio)';

export async function descargar(url, { milisegundos = 30_000, json = false, binario = false, referer } = {}) {
  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), milisegundos);
  try {
    const r = await fetch(url, {
      signal: control.signal,
      headers: { 'User-Agent': AGENTE, Accept: json ? 'application/json' : 'text/html,*/*', 'Accept-Language': 'es', ...(referer ? { Referer: referer } : {}) },
    });
    if (binario && r.ok) return Buffer.from(await r.arrayBuffer());
    const cuerpo = await r.text();
    if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status} en ${url}`), { estado: r.status, cuerpo });
    return json ? JSON.parse(cuerpo) : cuerpo;
  } finally {
    clearTimeout(reloj);
  }
}

/** Páginas de desafío de los cortafuegos (Incapsula en congreso.gob.gt, Cloudflare en dca.gob.gt). */
export const esDesafio = (html) => /_Incapsula_Resource|cf-mitigated|challenges\.cloudflare\.com|Just a moment\.\.\./i.test(html ?? '');
