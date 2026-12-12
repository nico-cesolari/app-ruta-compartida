// Archivo: mobile/src/presentation/hooks/useServiciosConfiguracion.ts
import { useMemo } from 'react';
import { container } from '../../di/container';

/** Adaptadores de permisos de notificación y operaciones de cuenta. */
export function useServiciosConfiguracion() {
  return useMemo(() => ({
    consultarPermisoNotificaciones: () => container.permisos.notificaciones(),
    eliminarCuenta: () => container.viajesApi.eliminarCuenta(),
  }), []);
}
