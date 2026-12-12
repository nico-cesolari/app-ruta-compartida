// Archivo: mobile/src/presentation/utils/DuracionGrabacionAudio.ts
/** Umbral para descartar únicamente grabaciones prácticamente vacías. */
export const DURACION_MINIMA_GRABACION_MS = 150;

interface MedicionesGrabacion {
  iniciadaEn: number | null;
  duracionNativaMs: number;
  duracionVisibleMs: number;
  instanteActualMs?: number;
}

/**
 * Obtiene una duración fiable combinando el reloj de la app y el estado del
 * grabador. El estado nativo puede reiniciarse o quedar retrasado al detenerlo.
 */
export function obtenerDuracionRealGrabacion({
  iniciadaEn,
  duracionNativaMs,
  duracionVisibleMs,
  instanteActualMs = Date.now(),
}: MedicionesGrabacion): number {
  const transcurrida = iniciadaEn === null
    ? 0
    : Math.max(0, instanteActualMs - iniciadaEn);
  return Math.max(
    transcurrida,
    Number.isFinite(duracionNativaMs) ? Math.max(0, duracionNativaMs) : 0,
    Number.isFinite(duracionVisibleMs) ? Math.max(0, duracionVisibleMs) : 0,
  );
}
