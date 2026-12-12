// Archivo: mobile/src/modules/reservas/application/FormatearFechaHoraReserva.ts
import { formatearFechaHoraRuta } from '../../../core/utils/formato';

/** Formato único de fecha y hora para las pantallas de reservas. */
export function formatearFechaHoraReserva(valor?: string | null): string {
  if (!valor || Number.isNaN(new Date(valor).getTime())) return '';
  return formatearFechaHoraRuta(valor);
}
