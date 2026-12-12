// Archivo: mobile/src/presentation/hooks/useServiciosAyudaSoporte.ts
import { useMemo } from 'react';
import { container } from '../../di/container';
import type { NuevoTicketSoporte } from '../../modules/soporte';

/** Adapta los servicios de contexto a la pantalla del centro de ayuda. */
export function useServiciosAyudaSoporte() {
  return useMemo(() => ({
    obtenerMisViajes: () => container.viajesApi.obtenerMisViajes(),
    obtenerMisSolicitudes: () => container.reservas.obtenerMisSolicitudes(),
    registrarTicket: (ticket: NuevoTicketSoporte) =>
      container.registrarTicketSoporte.execute(ticket),
  }), []);
}
