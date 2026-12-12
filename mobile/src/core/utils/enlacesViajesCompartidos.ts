// Archivo: mobile/src/core/utils/enlacesViajesCompartidos.ts
const MAXIMO_VIAJES_COMPARTIDOS = 8;

/** Valida, deduplica y limita IDs antes de construir un enlace o consultar la ficha pública. */
export function normalizarIdsViajesCompartidos(ids: string[]): string[] {
  if (!Array.isArray(ids)) return [];
  return [...new Set(
    ids
      .filter((id): id is string => typeof id === 'string')
      .map(id => id.trim())
      .filter(id => id.length > 0 && id.length <= 128),
  )].slice(0, MAXIMO_VIAJES_COMPARTIDOS);
}

/** Construye la URL web pública que muestra la elección app/web en teléfonos. */
export function crearUrlWebViajesCompartidos(dominio: string, ids: string[]): string | null {
  const host = dominio.trim()
    .replace(/^https?:\/\//i, '')
    .split('/')[0]
    .replace(/\/$/, '');
  if (!host || !/^[a-z0-9.-]+$/i.test(host)) return null;
  const unicos = normalizarIdsViajesCompartidos(ids);
  if (unicos.length === 0) return null;
  return `https://${host}/viajes-compartidos?ids=${encodeURIComponent(unicos.join(','))}`;
}

/** El esquema propio abre la pantalla pública de los viajes dentro de Ruta Compartida. */
export function crearDeepLinkViajesCompartidos(ids: string[]): string | null {
  const unicos = normalizarIdsViajesCompartidos(ids);
  if (unicos.length === 0) return null;
  return `rutacompartida://viajes-compartidos?ids=${encodeURIComponent(unicos.join(','))}`;
}

/**
 * Prefiere un enlace universal web y recurre al esquema de la app cuando
 * todavía no hay dominio público configurado.
 */
export function crearEnlaceCompartirViajes(dominio: string, ids: string[]): string | null {
  return crearUrlWebViajesCompartidos(dominio, ids) ?? crearDeepLinkViajesCompartidos(ids);
}

/**
 * Lee enlaces propios o universales del dominio configurado. No acepta enlaces
 * HTTPS de terceros para evitar que cualquier sitio fuerce navegación interna.
 */
export function leerIdsDeepLinkViajesCompartidos(url: string, dominioApp?: string): string[] {
  const enlace = url.trim().split('#')[0];
  const separador = enlace.indexOf('?');
  if (separador < 0) return [];
  const ruta = enlace.slice(0, separador);
  const entradaDominio = (dominioApp ?? '').trim().toLowerCase();
  const dominio = (
    entradaDominio.startsWith('https://')
      ? entradaDominio.slice(8)
      : entradaDominio.startsWith('http://')
        ? entradaDominio.slice(7)
        : entradaDominio
  ).split('/')[0];
  const esEsquemaPropio = ruta === 'rutacompartida://viajes-compartidos';
  const esEnlaceUniversal = Boolean(dominio)
    && ruta.toLowerCase() === 'https://' + dominio + '/viajes-compartidos';
  if (!esEsquemaPropio && !esEnlaceUniversal) return [];
  try {
    const parametros = new URLSearchParams(enlace.slice(separador + 1));
    const valor = parametros.get('ids') ?? '';
    return normalizarIdsViajesCompartidos(valor.split(','));
  } catch {
    return [];
  }
}


/** Construye el enlace público corto que se comparte en WhatsApp. */
export function crearUrlCortaViajeCompartido(dominio: string, codigo: string): string | null {
  const host = dominio.trim()
    .replace(/^https?:\/\//i, '')
    .split('/')[0]
    .replace(/\/$/, '');
  const codigoNormalizado = codigo.trim().toUpperCase();
  if (!host || !/^[a-z0-9.-]+$/i.test(host) || !/^[A-Z0-9]{8}$/.test(codigoNormalizado)) {
    return null;
  }
  return `https://${host}/v/${codigoNormalizado}?ref=wa`;
}
