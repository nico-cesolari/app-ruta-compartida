// Archivo: mobile/src/data/datasources/viajesApi/endpoints/CalificacionesEndpoints.ts
import type { AuthorizedApi } from '../../AuthorizedApi';
import type * as DTO from '../dto';

export function crearCalificacionesEndpoints(api: AuthorizedApi) {
  return {
    async obtenerCalificacionesPendientes(viajeId?: string): Promise<DTO.CalificacionPendienteDto[]> {
      const ruta = '/calificaciones/pendientes' + (viajeId ? '?viaje_id=' + encodeURIComponent(viajeId) : '');
      const respuesta = await api.get<{ pendientes: DTO.CalificacionPendienteDto[] }>(ruta);
      return respuesta.pendientes;
    },

    calificar(viajeId: string, destinatarioId: string, puntaje: number, comentario: string): Promise<{ ok: boolean }> {
      return api.post(`/viajes/${encodeURIComponent(viajeId)}/calificaciones`, {
        destinatario_id: destinatarioId, puntaje, comentario,
      });
    },
  };
}
