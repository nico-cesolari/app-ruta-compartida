// Archivo: mobile/src/data/datasources/viajesApi/endpoints/NotificacionesEndpoints.ts
import type { AuthorizedApi } from '../../AuthorizedApi';
import type * as DTO from '../dto';

export function crearNotificacionesEndpoints(api: AuthorizedApi) {
  return {
    obtenerResumenNotificaciones(): Promise<{ no_leidas: number }> {
      return api.get<{ no_leidas: number }>('/notificaciones/resumen');
    },

    async obtenerNotificaciones(
      soloNoLeidas = false,
      cursor: string | null = null,
      limite = 50,
    ): Promise<DTO.RespuestaNotificacionesDto> {
      const parametros = [`limite=${limite}`];
      if (soloNoLeidas) parametros.push('solo_no_leidas=true');
      if (cursor) parametros.push(`cursor=${encodeURIComponent(cursor)}`);
      return api.get<DTO.RespuestaNotificacionesDto>(
        `/notificaciones?${parametros.join('&')}`,
      );
    },

    marcarNotificacionLeida(id: string): Promise<{ ok: boolean }> {
      return api.post<{ ok: boolean }>(
        `/notificaciones/${encodeURIComponent(id)}/leer`,
      );
    },

    marcarTodasNotificacionesLeidas(): Promise<{ ok: boolean; actualizadas: number }> {
      return api.post<{ ok: boolean; actualizadas: number }>('/notificaciones/leer-todas');
    },

    limpiarNotificaciones(): Promise<{ ok: boolean; eliminadas: number }> {
      return api.delete<{ ok: boolean; eliminadas: number }>('/notificaciones');
    },

    eliminarNotificacion(id: string): Promise<{ ok: boolean }> {
      return api.delete<{ ok: boolean }>(`/notificaciones/${encodeURIComponent(id)}`);
    },

    async limpiarHistorialPersonal(): Promise<{ ok: boolean; reservas_eliminadas: number; notificaciones_eliminadas: number }> {
      return api.post('/me/limpiar-historial', {});
    },

    async obtenerActividades(): Promise<DTO.ActividadDto[]> {
      const respuesta = await api.get<{ actividades: DTO.ActividadDto[] }>('/me/actividades');
      return respuesta.actividades;
    },

    eliminarActividades(): Promise<{ ok: boolean; eliminadas: number }> {
      return api.delete('/me/actividades');
    },
  };
}
