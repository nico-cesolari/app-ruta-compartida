// Archivo: mobile/src/modules/viajes/application/PrepararGeometriaMapa.ts
import { decodificarPolyline, type CoordenadaMapa } from './GeometriaSeguimiento';

export interface RegionMapaSeguimiento {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
}

export interface DatosGeometriaMapa {
  polyline?: string | null;
  puntoAuto?: CoordenadaMapa | null;
  puntoDestino?: CoordenadaMapa | null;
  puntoOrigen?: CoordenadaMapa | null;
}

function coordenadaValida(
  punto: CoordenadaMapa | null | undefined,
): punto is CoordenadaMapa {
  return Boolean(
    punto
    && Number.isFinite(punto.latitude)
    && Number.isFinite(punto.longitude)
    && Math.abs(punto.latitude) <= 90
    && Math.abs(punto.longitude) <= 180,
  );
}

/** Prioriza la ruta del servidor y usa un segmento directo como fallback seguro. */
export function prepararPuntosRuta({
  polyline,
  puntoAuto,
  puntoOrigen,
  puntoDestino,
}: DatosGeometriaMapa): CoordenadaMapa[] {
  if (polyline) {
    try {
      const puntos = decodificarPolyline(polyline);
      if (puntos.length >= 2) return puntos;
    } catch {
      // Una ruta inválida no debe romper el seguimiento; se intenta el fallback.
    }
  }

  // Antes de recibir el primer GPS, el pasajero igual puede ver el trayecto planificado
  // desde el origen publicado. Cuando aparece el auto, la línea pasa a partir de su posición.
  const inicioRuta = coordenadaValida(puntoAuto) ? puntoAuto : puntoOrigen;
  if (!coordenadaValida(inicioRuta) || !coordenadaValida(puntoDestino)) return [];
  return [inicioRuta, puntoDestino];
}

/** Calcula una región inicial válida y encuadra vehículo y destino cuando ambos existen. */
export function calcularRegionMapa({
  puntoAuto,
  puntoDestino,
  puntoOrigen,
}: DatosGeometriaMapa): RegionMapaSeguimiento {
  const autoValido = coordenadaValida(puntoAuto) ? puntoAuto : null;
  const destinoValido = coordenadaValida(puntoDestino) ? puntoDestino : null;
  const origenValido = coordenadaValida(puntoOrigen) ? puntoOrigen : null;
  if (autoValido && destinoValido) {
    return {
      latitude: (autoValido.latitude + destinoValido.latitude) / 2,
      longitude: (autoValido.longitude + destinoValido.longitude) / 2,
      latitudeDelta: Math.max(0.018, Math.abs(autoValido.latitude - destinoValido.latitude) * 1.7),
      longitudeDelta: Math.max(0.018, Math.abs(autoValido.longitude - destinoValido.longitude) * 1.7),
    };
  }

  const centroFallback = autoValido ?? destinoValido ?? origenValido
    ?? { latitude: -32.4075, longitude: -63.2402 };

  return {
    latitude: centroFallback.latitude,
    longitude: centroFallback.longitude,
    latitudeDelta: 0.08,
    longitudeDelta: 0.08,
  };
}
