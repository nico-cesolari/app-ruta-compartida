// Archivo: mobile/src/core/location/SesionesUbicacion.ts
/**
 * Normaliza el estado persistido de tareas GPS.
 * Los datos locales nunca controlan el host al que se envía el token de sesión.
 */
export interface SesionUbicacionPersistida {
  sessionId: string;
  conversationId: string;
  expiresAt: string;
}

export interface SeguimientoViajePersistido {
  viajeId: string;
}

/** Descarta sesiones vencidas/malformadas y elimina propiedades heredadas como apiBaseUrl. */
export function normalizarSesionesUbicacion(
  valor: unknown,
  ahora = Date.now(),
): SesionUbicacionPersistida[] {
  if (!Array.isArray(valor)) return [];

  const sesiones = new Map<string, SesionUbicacionPersistida>();
  for (const entrada of valor) {
    if (typeof entrada !== 'object' || entrada === null) continue;
    const registro = entrada as Record<string, unknown>;
    const sessionId = typeof registro.sessionId === 'string' ? registro.sessionId.trim() : '';
    const conversationId = typeof registro.conversationId === 'string' ? registro.conversationId.trim() : '';
    const expiresAt = typeof registro.expiresAt === 'string' ? registro.expiresAt.trim() : '';
    const venceEn = Date.parse(expiresAt);

    if (!sessionId || !conversationId || !Number.isFinite(venceEn) || venceEn <= ahora) continue;
    sesiones.set(sessionId, { sessionId, conversationId, expiresAt });
  }
  return [...sesiones.values()];
}

/** Ignora cualquier endpoint legado y conserva solo el identificador del viaje. */
export function normalizarSeguimientoViaje(valor: unknown): SeguimientoViajePersistido | null {
  if (typeof valor !== 'object' || valor === null) return null;
  const registro = valor as Record<string, unknown>;
  const viajeId = typeof registro.viajeId === 'string' ? registro.viajeId.trim() : '';
  return viajeId ? { viajeId } : null;
}
