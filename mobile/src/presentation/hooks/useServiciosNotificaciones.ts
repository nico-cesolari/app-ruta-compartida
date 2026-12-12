// Archivo: mobile/src/presentation/hooks/useServiciosNotificaciones.ts
import { useMemo } from 'react';
import { container } from '../../di/container';

/** Adaptadores estables de lectura, actualización y navegación de notificaciones. */
export function useServiciosNotificaciones() {
  return useMemo(() => ({
    eliminar: (id: string) => container.viajesApi.eliminarNotificacion(id),
    obtenerTodas: (cursor: string | null = null, limite = 50) =>
      container.viajesApi.obtenerNotificaciones(false, cursor, limite),
    marcarTodasLeidas: () => container.viajesApi.marcarTodasNotificacionesLeidas(),
    limpiarTodas: () => container.viajesApi.limpiarNotificaciones(),
    invalidarCache: () => container.viajesApi.invalidarCache(),
    marcarLeida: (id: string) => container.viajesApi.marcarNotificacionLeida(id),
    obtenerContextoSolicitud: (id: string) => container.reservas.obtenerContextoSolicitud(id),
    obtenerConversacionViaje: (id: string) => container.viajesApi.obtenerConversacionDeMensaje(id),
    obtenerConversacionAmigo: (id: string) => container.viajesApi.obtenerConversacionDeMensajeAmigo(id),
  }), []);
}
