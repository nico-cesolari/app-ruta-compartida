/**
 * Archivo: mobile/src/core/utils/geografia.ts
 * Responsabilidad: Centraliza cálculos geográficos reutilizables.
 */

/** Distancia en kilómetros entre dos coordenadas geográficas (fórmula de Haversine). */
export function distanciaKm(
  latitudOrigen: number,
  longitudOrigen: number,
  latitudDestino: number | null | undefined,
  longitudDestino: number | null | undefined,
): number {
  if (latitudDestino == null || longitudDestino == null) return Number.POSITIVE_INFINITY;

  const radianes = (grados: number) => (grados * Math.PI) / 180;
  const deltaLatitud = radianes(latitudDestino - latitudOrigen);
  const deltaLongitud = radianes(longitudDestino - longitudOrigen);
  const a = Math.min(1, Math.max(0,
    Math.sin(deltaLatitud / 2) ** 2
    + Math.cos(radianes(latitudOrigen))
      * Math.cos(radianes(latitudDestino))
      * Math.sin(deltaLongitud / 2) ** 2,
  ));

  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
