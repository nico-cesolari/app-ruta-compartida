// Archivo: mobile/src/presentation/utils/NormalizarPosicionSeguimiento.ts
/**
 * Normaliza una lectura GPS antes de incorporarla al estado o transmitirla.
 * Es una función pura para mantener la validación independiente de Expo Location.
 */
export interface CoordenadasGpsCrudas {
  latitude: number;
  longitude: number;
  heading?: number | null;
  speed?: number | null;
  accuracy?: number | null;
}

export interface PosicionSeguimientoNormalizada {
  latitud: number;
  longitud: number;
  rumbo: number | null;
  velocidad: number | null;
  precision: number | null;
  timestamp: string;
}

function numeroNoNegativo(valor: number | null | undefined): number | null {
  return typeof valor === 'number' && Number.isFinite(valor) && valor >= 0 ? valor : null;
}

export function normalizarPosicionSeguimiento(
  coordenadas: CoordenadasGpsCrudas,
  timestamp = new Date().toISOString(),
): PosicionSeguimientoNormalizada | null {
  const { latitude, longitude } = coordenadas;
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) return null;

  return {
    latitud: latitude,
    longitud: longitude,
    rumbo: numeroNoNegativo(coordenadas.heading),
    velocidad: numeroNoNegativo(coordenadas.speed),
    precision: numeroNoNegativo(coordenadas.accuracy),
    timestamp,
  };
}
