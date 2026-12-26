// Archivo: mobile/src/presentation/hooks/useServiciosViajesCompartidos.ts
import { useMemo } from 'react';
import { container } from '../../di/container';

/** Adaptador para consultar los viajes recibidos mediante enlaces compartidos. */
export function useServiciosViajesCompartidos() {
  return useMemo(() => ({
    obtenerViajesCompartidosPublicos: (ids: string[]) =>
      container.viajesApi.obtenerViajesCompartidosPublicos(ids),
  }), []);
}
