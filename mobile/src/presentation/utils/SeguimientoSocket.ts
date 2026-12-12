// Archivo: mobile/src/presentation/utils/SeguimientoSocket.ts
/**
 * Funciones puras para construir el canal de seguimiento en tiempo real.
 * Mantenerlas fuera de la pantalla permite probar la URL y la política de reintentos.
 */
export const ESPERA_MAXIMA_RECONEXION_MS = 15_000;

export function construirUrlSeguimientoWebSocket(apiBaseUrl: string, viajeId: string): string {
  const base = apiBaseUrl.replace(/^http:/, 'ws:').replace(/^https:/, 'wss:').replace(/\/+$/, '');
  return `${base}/ws/viajes/${encodeURIComponent(viajeId)}/ubicacion`;
}

export function siguienteEsperaReconexion(
  esperaActualMs: number,
  esperaMaximaMs = ESPERA_MAXIMA_RECONEXION_MS,
): number {
  if (!Number.isFinite(esperaActualMs) || esperaActualMs <= 0) return 1_000;
  if (!Number.isFinite(esperaMaximaMs) || esperaMaximaMs <= 0) return 1_000;
  return Math.min(esperaActualMs * 2, esperaMaximaMs);
}
