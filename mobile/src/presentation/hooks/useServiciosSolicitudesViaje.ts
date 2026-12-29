// Archivo: mobile/src/presentation/hooks/useServiciosSolicitudesViaje.ts
import { useMemo } from 'react';
import { container } from '../../di/container';

/** Operaciones explícitas que necesita la pantalla de Alertas de viaje. */
export function useServiciosSolicitudesViaje() {
  return useMemo(() => ({
    obtenerAlertas: (modo: 'pasajero' | 'conductor') =>
      container.viajesApi.obtenerSolicitudesViaje(modo),
    crearAlerta: (
      datos: Parameters<typeof container.viajesApi.crearSolicitudViaje>[0],
    ) => container.viajesApi.crearSolicitudViaje(datos),
    cancelarAlerta: (alertaId: string) =>
      container.viajesApi.cancelarSolicitudViaje(alertaId),
    listarEventos: () => container.eventos.listar.ejecutar(),
  }), []);
}
