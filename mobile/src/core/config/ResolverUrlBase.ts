// Archivo: mobile/src/core/config/ResolverUrlBase.ts
/**
 * Valida la URL única del backend para evitar mandar credenciales a un origen inseguro.
 * HTTP solo está permitido en desarrollo y para loopback/redes privadas.
 */
export interface OpcionesResolverUrlBase {
  urlExplicita?: string | null;
  hostUri?: string | null;
  plataforma: string;
  desarrollo: boolean;
}

const PUERTO_MOBILE_GATEWAY = 8102;
const PREFIJO_MOBILE_GATEWAY = '/mobile';

function esHostLocal(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost'
    || host === 'localhost.localdomain'
    || host === '::1'
    || host === '10.0.2.2'
    || host === 'host.docker.internal'
    || host.endsWith('.local')
    || host.endsWith('.lan')
  ) {
    return true;
  }

  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!ipv4) return false;
  const [a, b, c, d] = ipv4.slice(1).map(Number);
  if ([a, b, c, d].some(octeto => octeto < 0 || octeto > 255)) return false;

  return (
    a === 10
    || a === 127
    || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && b === 168)
  );
}

function normalizarUrlExplicita(valor: string, desarrollo: boolean): string {
  let url: URL;
  try {
    url = new URL(valor);
  } catch {
    throw new Error('EXPO_PUBLIC_API_BASE_URL debe ser una URL absoluta válida.');
  }

  if (
    !url.hostname
    || url.username
    || url.password
    || url.search
    || url.hash
    || url.origin === 'null'
  ) {
    throw new Error('EXPO_PUBLIC_API_BASE_URL no puede contener credenciales, query ni fragmentos.');
  }

  if (url.protocol === 'https:') return valor.replace(/\/+$/, '');

  if (url.protocol !== 'http:' || !desarrollo || !esHostLocal(url.hostname)) {
    throw new Error(
      'EXPO_PUBLIC_API_BASE_URL debe usar HTTPS. HTTP solo se permite en desarrollo con una dirección local o privada.',
    );
  }

  return valor.replace(/\/+$/, '');
}

/** Resuelve la URL del gateway; falla rápido cuando un build publicado no está configurado. */
export function resolverUrlBase(opciones: OpcionesResolverUrlBase): string {
  const explicita = opciones.urlExplicita?.trim();
  if (explicita) {
    return normalizarUrlExplicita(explicita, opciones.desarrollo);
  }

  const hostUri = opciones.hostUri?.trim();
  const host = hostUri?.split(':')[0]?.trim();
  if (
    opciones.desarrollo
    && host
    && /^[a-zA-Z0-9.-]+$/.test(host)
    && esHostLocal(host)
  ) {
    return `http://${host}:${PUERTO_MOBILE_GATEWAY}${PREFIJO_MOBILE_GATEWAY}`;
  }

  if (!opciones.desarrollo) {
    throw new Error(
      'Falta EXPO_PUBLIC_API_BASE_URL para el build publicado. Configurá la URL HTTPS de la API.',
    );
  }

  const hostFallback = opciones.plataforma === 'android' ? '10.0.2.2' : 'localhost';
  return `http://${hostFallback}:${PUERTO_MOBILE_GATEWAY}${PREFIJO_MOBILE_GATEWAY}`;
}
