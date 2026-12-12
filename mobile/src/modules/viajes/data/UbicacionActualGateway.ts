// Archivo: mobile/src/modules/viajes/data/UbicacionActualGateway.ts
import * as Location from 'expo-location';
import type { LocalidadArgentina } from '../../localidades';
import { normalizarLocalidad } from '../../../core/utils/localidad';

const DURACION_CACHE_UBICACION_MS = 45_000;
const MAX_ANTIGUEDAD_ULTIMA_POSICION_MS = 60_000;
const PRECISION_MAXIMA_ULTIMA_POSICION_METROS = 1_500;

type ResultadoUbicacionActual = {
  latitud: number;
  longitud: number;
  localidad: LocalidadArgentina | null;
};

let cacheUbicacionActual: { resultado: ResultadoUbicacionActual; guardadaEn: number } | null = null;
let consultaUbicacionEnCurso: Promise<ResultadoUbicacionActual> | null = null;

export function mensajeUbicacionLegible(error: unknown): string {
  const objeto = typeof error === 'object' && error !== null
    ? error as { code?: number | string; message?: string }
    : null;
  const detalle = error instanceof Error ? error.message : String(objeto?.message ?? error ?? '');
  const normalizado = detalle.toLocaleLowerCase('es-AR');
  const codigo = Number(objeto?.code);
  if (codigo === 1 || /permission|denied|not authorized|permit/.test(normalizado)) {
    return 'Necesitamos permiso para acceder a tu ubicación. Activá el permiso en Ajustes o elegí una ciudad manualmente.';
  }
  if (codigo === 3 || /timeout|timed out|tiempo agotado/.test(normalizado)) {
    return 'La ubicación tardó demasiado. Revisá la señal e intentá de nuevo.';
  }
  if (codigo === 2 || /network failure|network|retrieve location|position unavailable|location provider|gps/.test(normalizado)) {
    return 'No pudimos obtener tu ubicación. Revisá que el GPS esté activo o buscá una localidad por nombre.';
  }
  if (/necesitamos permiso|ubicación tardó|no pudimos obtener tu ubicación|no pudimos identificar/.test(normalizado)) {
    return detalle;
  }
  return 'No pudimos obtener tu ubicación. Podés buscar la ciudad manualmente o reintentar.';
}

/** Reutiliza una posición precisa del sistema antes de activar una lectura GPS nueva. */
async function obtenerPosicionRapida(): Promise<Location.LocationObject> {
  try {
    const ultimaPosicion = await Location.getLastKnownPositionAsync({
      maxAge: MAX_ANTIGUEDAD_ULTIMA_POSICION_MS,
      requiredAccuracy: PRECISION_MAXIMA_ULTIMA_POSICION_METROS,
    });
    if (ultimaPosicion) return ultimaPosicion;
  } catch {
    // La última posición es una optimización; el GPS activo sigue siendo el respaldo.
  }

  try {
    return await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  } catch (error) {
    throw new Error(mensajeUbicacionLegible(error));
  }
}

/** Geocodifica una coordenada sin perderla si el servicio externo no responde. */
async function identificarLocalidad(latitud: number, longitud: number): Promise<LocalidadArgentina | null> {
  try {
    const respuesta = await fetch(
      'https://apis.datos.gob.ar/georef/api/ubicacion?lat=' + latitud + '&lon=' + longitud + '&aplanar=true',
    );
    if (!respuesta.ok) return null;
    const datos = await respuesta.json() as {
      ubicacion?: {
        localidad_nombre?: string;
        municipio_nombre?: string;
        departamento_nombre?: string;
        provincia_nombre?: string;
        localidad?: { id?: string; nombre?: string };
        municipio?: { id?: string; nombre?: string };
        departamento?: { id?: string; nombre?: string };
        provincia?: { id?: string; nombre?: string };
      };
    };
    const ubicacion = datos.ubicacion;
    const nombre = ubicacion?.localidad_nombre
      || ubicacion?.localidad?.nombre
      || ubicacion?.municipio_nombre
      || ubicacion?.municipio?.nombre
      || ubicacion?.departamento_nombre
      || ubicacion?.departamento?.nombre;
    const provincia = ubicacion?.provincia_nombre || ubicacion?.provincia?.nombre || '';
    if (!nombre) return null;
    return {
      id: ubicacion?.localidad?.id || ubicacion?.municipio?.id || ('ubicacion-' + latitud.toFixed(4) + '-' + longitud.toFixed(4)),
      nombre,
      provincia,
      etiqueta: provincia && normalizarLocalidad(nombre) !== normalizarLocalidad(provincia)
        ? nombre + ', ' + provincia
        : nombre,
      latitud,
      longitud,
    };
  } catch {
    // Las coordenadas siguen sirviendo para ordenar viajes aunque falle la geocodificación inversa.
    return null;
  }
}

async function leerUbicacionActual(): Promise<ResultadoUbicacionActual> {
  const posicion = await obtenerPosicionRapida();
  const edadPosicionMs = Date.now() - posicion.timestamp;
  if (!Number.isFinite(edadPosicionMs) || edadPosicionMs > 120_000 || edadPosicionMs < -30_000) {
    throw new Error('La ubicación recibida está desactualizada. Intentá detectarla de nuevo.');
  }

  const latitud = posicion.coords.latitude;
  const longitud = posicion.coords.longitude;
  const localidad = await identificarLocalidad(latitud, longitud);
  return { latitud, longitud, localidad };
}

/**
 * Reutiliza durante 45 segundos una ubicación ya precargada por Inicio.
 * Las llamadas simultáneas comparten la misma lectura GPS y geocodificación.
 */
export async function obtenerUbicacionActual(
  opciones: { forzarActualizacion?: boolean } = {},
): Promise<ResultadoUbicacionActual> {
  const forzarActualizacion = opciones.forzarActualizacion === true;
  const ahora = Date.now();

  if (!forzarActualizacion && cacheUbicacionActual
    && ahora - cacheUbicacionActual.guardadaEn < DURACION_CACHE_UBICACION_MS) {
    return cacheUbicacionActual.resultado;
  }
  if (!forzarActualizacion && consultaUbicacionEnCurso) return consultaUbicacionEnCurso;

  const consulta = leerUbicacionActual();
  if (!forzarActualizacion) consultaUbicacionEnCurso = consulta;

  try {
    const resultado = await consulta;
    if (resultado.localidad) {
      cacheUbicacionActual = { resultado, guardadaEn: Date.now() };
    }
    return resultado;
  } finally {
    if (consultaUbicacionEnCurso === consulta) consultaUbicacionEnCurso = null;
  }
}
