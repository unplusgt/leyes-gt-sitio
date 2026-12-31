// Convierte señales (noticias, índices oficiales) en una propuesta de novedades para revisión humana.
// Lógica pura: recibe datos y devuelve datos.

import { extraerAcuerdos, extraerDecretos, hablaDeReforma, normaIdDeDecreto } from './decretos.mjs';

export const MAX_VISTAS = 3000;
/** Marca obligatoria en lo que escribe el monitor: la validación rechaza el archivo mientras exista. */
export const MARCA_BORRADOR = 'BORRADOR';

/**
 * `pendientes`: borradores generados que todavía no llegan a un PR. Es la cola duradera: se guarda
 * en main junto con lo visto y solo se vacía cuando la entrega se confirma (monitor/confirmar.mjs).
 */
export const ESTADO_INICIAL = { version: 1, revisado: null, vistas: [], decretos: [], acuerdos: [], pendientes: [], fuentes: {} };

/** Prioridad de las fuentes: la publicación oficial manda sobre la noticia. */
const PRIORIDAD = { 'dca-legal': 0, congreso: 1, 'dca-noticias': 2 };
const porPrioridad = (a, b) => (PRIORIDAD[a.fuente] ?? 9) - (PRIORIDAD[b.fuente] ?? 9) || a.fecha.localeCompare(b.fecha);

/** Oraciones de un texto (corte antes de mayúscula, para no partir "Decreto No. 6-91"). */
export const oraciones = (texto) => texto.split(/(?<=[.;!?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡"“])/u);

/**
 * ¿El decreto `clave` reforma algo, y qué leyes antiguas? En una noticia solo cuentan las oraciones
 * que nombran ese decreto: una nota que repasa once leyes del año no debe atribuirles a todas la
 * reforma que menciona una sola. En una sección de la edición oficial (`completo`), el texto entero
 * es del decreto y vale todo lo que cita.
 */
export function reformasDe(clave, texto, { completo, desde }) {
  const partes = completo ? [texto] : oraciones(texto).filter((o) => extraerDecretos(o).some((d) => d.clave === clave && !d.gubernativo));
  const conReforma = partes.filter(hablaDeReforma);
  const reformaA = new Set(
    conReforma.flatMap((o) =>
      extraerDecretos(o)
        .filter((d) => !d.gubernativo && d.anio < desde)
        .map((d) => d.clave),
    ),
  );
  return { reforma: conReforma.length > 0, reformaA: [...reformaA] };
}

/**
 * Analiza las señales que el estado no ha visto.
 * - `decretos`: decretos del Congreso recientes (este año o el anterior) que aún no se propusieron.
 * - `acuerdos`: acuerdos y decretos gubernativos recientes, solo para el informe.
 * - `publicados`: decretos ya propuestos que ahora aparecen en la edición oficial del Diario.
 */
export function analizar(senales, estado, hoy) {
  const vistas = new Set(estado.vistas);
  const yaDecretos = new Set(estado.decretos);
  const yaAcuerdos = new Set(estado.acuerdos);
  const desde = hoy.getUTCFullYear() - 1;
  const nuevas = senales.filter((s) => !vistas.has(s.id));

  const decretos = new Map();
  const acuerdos = new Map();
  const publicados = new Map();
  for (const s of nuevas) {
    const texto = `${s.titulo}. ${s.texto ?? ''}`;
    const citados = extraerDecretos(texto);
    // Una sección de la edición oficial trae su propio decreto: los demás que cite son referencias.
    const recientes = citados.filter((d) => !d.gubernativo && d.anio >= desde && (!s.decreto || d.clave === s.decreto));
    for (const d of recientes) {
      const { reforma, reformaA } = reformasDe(d.clave, texto, { completo: Boolean(s.decreto), desde });
      if (yaDecretos.has(d.clave)) {
        // Ya propuesto (p. ej. por una noticia): si ahora sale en la edición oficial, se avisa para
        // que quien revisa ponga la fecha de publicación y el enlace oficial.
        if (s.fuente === 'dca-legal') publicados.set(d.clave, { clave: d.clave, evidencia: s });
        continue;
      }
      const actual = decretos.get(d.clave) ?? { clave: d.clave, anio: d.anio, evidencias: [], reformaA: new Set(), reforma: false };
      actual.evidencias.push(s);
      if (reforma) actual.reforma = true;
      reformaA.forEach((a) => actual.reformaA.add(a));
      decretos.set(d.clave, actual);
    }
    const ejecutivo = [
      ...extraerAcuerdos(texto).map((a) => ({ ...a, nombre: `Acuerdo ${a.tipo.replace(/^\w/, (c) => c.toUpperCase()).replace('De directorio', 'de Directorio')} ${a.clave}` })),
      ...citados.filter((d) => d.gubernativo).map((d) => ({ tipo: 'decreto gubernativo', clave: d.clave, anio: d.anio, nombre: `Decreto Gubernativo ${d.clave}` })),
    ];
    for (const a of ejecutivo) {
      const llave = `${a.tipo}:${a.clave}`;
      if (a.anio < desde || yaAcuerdos.has(llave)) continue;
      const actual = acuerdos.get(llave) ?? { llave, nombre: a.nombre, evidencias: [] };
      actual.evidencias.push(s);
      acuerdos.set(llave, actual);
    }
  }
  const lista = [...decretos.values()].map((d) => ({ ...d, reformaA: [...d.reformaA].sort(), evidencias: d.evidencias.sort(porPrioridad) }));
  return {
    nuevas,
    decretos: lista.sort((a, b) => a.anio - b.anio || parseInt(a.clave) - parseInt(b.clave)),
    acuerdos: [...acuerdos.values()].map((a) => ({ ...a, evidencias: a.evidencias.sort(porPrioridad) })),
    publicados: [...publicados.values()],
  };
}

/**
 * Entradas para novedades/gt.json (formato de docs/novedades.md de la app).
 * Llevan la marca BORRADOR en el tipo, el título y el detalle: una persona debe confirmarlas en la
 * fuente oficial y redactarlas antes de fusionar. Mientras el tipo sea "BORRADOR (…)", la app las
 * ignora aunque lleguen a publicarse por error.
 */
export function entradasDe(decreto) {
  const [principal] = decreto.evidencias;
  const fecha = principal.fecha;
  const fuente = principal.enlace?.startsWith('https://') ? principal.enlace : undefined;
  const detalle = `${MARCA_BORRADOR}: detectado en "${principal.titulo.slice(0, 200)}". Confirmar en el Diario de Centro América y escribir qué cambia.`;
  const entrada = (normaId, id, tipo, titulo) => ({
    id,
    normaId,
    fecha,
    // Un tipo que la app no reconoce: si el PR se fusionara sin revisar, la app descarta la entrada.
    tipo: `${MARCA_BORRADOR} (${tipo})`,
    titulo,
    detalle,
    decreto: `Decreto ${decreto.clave}`,
    ...(fuente ? { fuente } : {}),
  });
  if (decreto.reforma && decreto.reformaA.length > 0) {
    return decreto.reformaA.map((afectada) =>
      entrada(
        normaIdDeDecreto(afectada),
        `${fecha}-${normaIdDeDecreto(afectada)}-reforma-${decreto.clave}`,
        'reforma',
        `${MARCA_BORRADOR}: Decreto ${decreto.clave} reforma el Decreto ${afectada}`,
      ),
    );
  }
  const propia = normaIdDeDecreto(decreto.clave);
  return [entrada(propia, `${fecha}-${propia}`, decreto.reforma ? 'reforma' : 'nueva', `${MARCA_BORRADOR}: Decreto ${decreto.clave} del Congreso`)];
}

/** Agrega las entradas al inicio del archivo de novedades, sin repetir ids. */
export function combinarArchivo(archivo, entradas, hoyISO) {
  const actual = archivo ?? { version: 1, pais: 'gt', actualizado: hoyISO, novedades: [] };
  const ids = new Set(actual.novedades.map((n) => n.id));
  const nuevas = entradas.filter((e) => !ids.has(e.id));
  if (nuevas.length === 0) return { archivo: actual, agregadas: 0 };
  return { archivo: { ...actual, actualizado: hoyISO, novedades: [...nuevas, ...actual.novedades] }, agregadas: nuevas.length };
}

/** Estado después de una revisión: recuerda lo visto y lo ya propuesto, y encola los borradores. */
export function estadoDespues(estado, analisis, fuentes, ahora, entradas = analisis.decretos.flatMap(entradasDe)) {
  const recortar = (xs) => [...new Set(xs)].slice(-MAX_VISTAS);
  return {
    ...ESTADO_INICIAL,
    ...estado,
    revisado: ahora.toISOString(),
    vistas: recortar([...estado.vistas, ...analisis.nuevas.map((s) => s.id)]),
    decretos: recortar([...estado.decretos, ...analisis.decretos.map((d) => d.clave)]),
    acuerdos: recortar([...estado.acuerdos, ...analisis.acuerdos.map((a) => a.llave)]),
    pendientes: encolar(estado.pendientes ?? [], entradas),
    fuentes,
  };
}

/** Suma entradas a la cola sin repetir ids (la primera versión encolada se conserva). */
export function encolar(pendientes, entradas) {
  const ids = new Set(pendientes.map((e) => e.id));
  return [...pendientes, ...entradas.filter((e) => !ids.has(e.id) && ids.add(e.id))];
}

/**
 * Quita de la cola lo que ya está en el archivo entregado (la rama del PR o main). Idempotente: si
 * la confirmación falla, la siguiente ejecución vuelve a entregar sin duplicar, porque
 * combinarArchivo omite los ids que el archivo ya tiene y no toca las entradas editadas.
 */
export function confirmarEntrega(estado, archivoEntregado) {
  const entregados = new Set((archivoEntregado?.novedades ?? []).map((n) => n.id));
  return { ...estado, pendientes: (estado.pendientes ?? []).filter((e) => !entregados.has(e.id)) };
}
