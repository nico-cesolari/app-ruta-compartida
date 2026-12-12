// Archivo: mobile/src/modules/reservas/application/FiltrarActividadPorViaje.ts
/** Filtra la cronología del pasajero al abrir una notificación de reserva. */

export function filtrarActividadesPorViaje<T extends { tipo: string }>(
  actividades: readonly T[],
  viajeId?: string | null,
): T[] {
  if (!viajeId) return [...actividades];

  return actividades.filter(actividad => {
    if (actividad.tipo !== 'reserva' || !('solicitud' in actividad)) return false;
    const solicitud = actividad.solicitud;
    if (
      typeof solicitud !== 'object'
      || solicitud === null
      || !('viaje_id' in solicitud)
    ) return false;
    return solicitud.viaje_id === viajeId;
  });
}
