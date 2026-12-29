// Archivo: mobile/src/modules/reservas/presentation/utils/ViajeAdmiteSolicitudes.ts
import type { ViajeDto } from '../../../viajes';

/** Solo muestra solicitudes pendientes mientras el viaje tenga al menos un lugar libre. */
export function viajeTieneLugaresDisponiblesParaSolicitudes(
  viaje: Pick<ViajeDto, 'asientos_disponibles' | 'estado'> | null | undefined,
): boolean {
  if (!viaje) return false;
  const disponibles = Number(viaje.asientos_disponibles);
  const estado = String(viaje.estado ?? '').trim().toLocaleLowerCase('es-AR');
  return Number.isFinite(disponibles) && disponibles > 0 && estado !== 'completo';
}
