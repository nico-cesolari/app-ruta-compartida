// Archivo: mobile/src/modules/viajes/application/ObtenerCoordenadasMapaViaje.ts
import type { Ride } from '../domain/Ride';
import { CIUDADES_FRECUENTES } from '../../localidades';
import { normalizarLocalidad } from '../../../core/utils/localidad';

export interface CoordenadasMapaViaje {
  latitud: number;
  longitud: number;
  aproximada: boolean;
}

/** Devuelve el punto real del origen o, como respaldo, el centro de una ciudad frecuente conocida. */
export function obtenerCoordenadasMapaViaje(viaje: Ride): CoordenadasMapaViaje | null {
  const latitud = viaje.origenLatitud;
  const longitud = viaje.origenLongitud;
  if (
    typeof latitud === 'number'
    && Number.isFinite(latitud)
    && latitud >= -90
    && latitud <= 90
    && typeof longitud === 'number'
    && Number.isFinite(longitud)
    && longitud >= -180
    && longitud <= 180
  ) {
    return { latitud, longitud, aproximada: false };
  }

  const origen = viaje.origenTipo === 'evento' && viaje.origenEventoUbicacion
    ? viaje.origenEventoUbicacion
    : viaje.origen;
  const nombreLocalidad = origen.split(',')[0]?.trim() ?? '';
  if (!nombreLocalidad) return null;

  const ciudad = CIUDADES_FRECUENTES.find(localidad =>
    normalizarLocalidad(localidad.nombre) === normalizarLocalidad(nombreLocalidad),
  );
  if (
    !ciudad
    || typeof ciudad.latitud !== 'number'
    || typeof ciudad.longitud !== 'number'
  ) {
    return null;
  }

  return {
    latitud: ciudad.latitud,
    longitud: ciudad.longitud,
    aproximada: true,
  };
}
