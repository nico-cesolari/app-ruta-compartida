// Archivo: mobile/src/presentation/hooks/useServiciosSolicitudesViaje.ts
import { useMemo } from 'react';
import { container } from '../../di/container';

/** Adaptador estable de las operaciones HTTP usadas por la pantalla de pedidos. */
export function useServiciosSolicitudesViaje() {
  return useMemo(() => ({
    obtenerSolicitudes: (modo: 'pasajero' | 'conductor') => container.viajesApi.obtenerSolicitudesViaje(modo),
    crearSolicitud: (
      datos: Parameters<typeof container.viajesApi.crearSolicitudViaje>[0],
    ) => container.viajesApi.crearSolicitudViaje(datos),
    limpiarAlertasPropias: () => container.viajesApi.limpiarSolicitudesViaje(),
  }), []);
}
