// Archivo: mobile/src/presentation/hooks/useServiciosSeguimientoViaje.ts
import { useMemo } from 'react';
import { container } from '../../di/container';
import { leerTokenSesionSeguro } from '../../core/storage/SecureTokenStorage';

/** Puertos de infraestructura usados por el flujo de seguimiento en vivo. */
export function useServiciosSeguimientoViaje() {
  return useMemo(() => ({
    viajesApi: container.viajesApi,
    obtenerSolicitudes: (viajeId: string) => container.reservas.obtenerSolicitudes(viajeId),
    obtenerToken: leerTokenSesionSeguro,
  }), []);
}
