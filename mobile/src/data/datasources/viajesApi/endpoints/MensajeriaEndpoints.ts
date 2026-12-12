// Archivo: mobile/src/data/datasources/viajesApi/endpoints/MensajeriaEndpoints.ts
import type { AuthorizedApi } from '../../AuthorizedApi';
import type { HttpRequestOptions } from '../../../../core/http/HttpClient';
import type * as DTO from '../dto';
import { normalizarMensajeDtoPublico as normalizarMensajeDto, normalizarMensajesDto } from '../normalizarMensajesDto';

function normalizarPaginaMensajes(
  respuesta: {
    mensajes: DTO.MensajeDtoWire[];
    hay_mas_anteriores?: boolean;
    cursor_anterior?: string | null;
  },
): DTO.MensajesPaginaDto {
  const mensajes = normalizarMensajesDto(respuesta.mensajes);
  Object.defineProperties(mensajes, {
    hayMasAnteriores: {
      value: respuesta.hay_mas_anteriores,
      enumerable: false,
    },
    cursorAnterior: {
      value: respuesta.cursor_anterior ?? null,
      enumerable: false,
    },
  });
  return mensajes as DTO.MensajesPaginaDto;
}

export function crearMensajeriaEndpoints(api: AuthorizedApi) {
  return {
    async obtenerConversaciones(): Promise<DTO.ConversacionDto[]> {
      const respuesta = await api.get<{ conversaciones: DTO.ConversacionDto[] }>('/conversaciones');
      return respuesta.conversaciones;
    },

    async obtenerMensajes(
      conversacionId: string,
      opciones: { before?: string; limit?: number; around?: string } = {},
    ): Promise<DTO.MensajesPaginaDto> {
      const limite = Math.max(1, Math.min(100, opciones.limit ?? 50));
      const consulta = `?limit=${limite}${opciones.before ? `&before=${encodeURIComponent(opciones.before)}` : ''}${opciones.around ? `&around=${encodeURIComponent(opciones.around)}` : ''}`;
      const respuesta = await api.get<{
        mensajes: DTO.MensajeDtoWire[];
        hay_mas_anteriores?: boolean;
        cursor_anterior?: string | null;
      }>(
        `/conversaciones/${encodeURIComponent(conversacionId)}/mensajes${consulta}`,
      );
      return normalizarPaginaMensajes(respuesta);
    },

    eliminarConversacion(conversacionId: string): Promise<{ ok: boolean }> {
      return api.delete(
        `/conversaciones/${encodeURIComponent(conversacionId)}`,
      );
    },

    async editarMensaje(
      conversacionId: string,
      mensajeId: string,
      contenido: string,
    ): Promise<DTO.MensajeDto> {
      const respuesta = await api.patch<DTO.MensajeDtoWire>(
        `/conversaciones/${encodeURIComponent(conversacionId)}/mensajes/${encodeURIComponent(mensajeId)}`,
        { contenido },
      );
      return normalizarMensajeDto(respuesta);
    },

    reaccionarMensaje(
      conversacionId: string,
      mensajeId: string,
      emoji: DTO.ReaccionMensajeDto['emoji'],
    ): Promise<{ mensaje_id: string; reacciones: DTO.ReaccionMensajeDto[] }> {
      return api.post(
        `/conversaciones/${encodeURIComponent(conversacionId)}/mensajes/${encodeURIComponent(mensajeId)}/reacciones`,
        { emoji },
      );
    },

    eliminarMensaje(
      conversacionId: string,
      mensajeId: string,
    ): Promise<{ ok: boolean }> {
      return api.delete(
        `/conversaciones/${encodeURIComponent(conversacionId)}/mensajes/${encodeURIComponent(mensajeId)}`,
      );
    },

    marcarMensajesLeidos(
      conversacionId: string,
    ): Promise<{ ok: boolean; mensaje_ids: string[] }> {
      return api.post(
        `/conversaciones/${encodeURIComponent(conversacionId)}/leer`,
        {},
      );
    },

    async obtenerConversacionDeMensaje(mensajeId: string): Promise<string> {
      const respuesta = await api.get<{ conversacion_id: string }>(
        `/mensajes/${encodeURIComponent(mensajeId)}/conversacion`,
      );
      return respuesta.conversacion_id;
    },

    async enviarMensaje(conversacionId: string, contenido: string, clientId?: string): Promise<DTO.MensajeDto> {
      const respuesta = await api.post<DTO.MensajeDtoWire>(
        `/conversaciones/${encodeURIComponent(conversacionId)}/mensajes`,
        { contenido, client_id: clientId },
      );
      return normalizarMensajeDto(respuesta);
    },


    async obtenerConversacionesAmigos(): Promise<DTO.ConversacionAmigoDto[]> {
      const respuesta = await api.get<{ conversaciones: DTO.ConversacionAmigoDto[] }>('/amigos/conversaciones');
      return respuesta.conversaciones;
    },

    async obtenerMensajesAmigos(
      conversacionId: string,
      opciones: { before?: string; limit?: number; around?: string } = {},
    ): Promise<DTO.MensajesPaginaDto> {
      const limite = Math.max(1, Math.min(100, opciones.limit ?? 50));
      const consulta = `?limit=${limite}${opciones.before ? `&before=${encodeURIComponent(opciones.before)}` : ''}${opciones.around ? `&around=${encodeURIComponent(opciones.around)}` : ''}`;
      const respuesta = await api.get<{
        mensajes: DTO.MensajeDtoWire[];
        hay_mas_anteriores?: boolean;
        cursor_anterior?: string | null;
      }>(
        `/amigos/conversaciones/${encodeURIComponent(conversacionId)}/mensajes${consulta}`,
      );
      return normalizarPaginaMensajes(respuesta);
    },

    eliminarConversacionAmigo(conversacionId: string): Promise<{ ok: boolean }> {
      return api.delete(
        `/amigos/conversaciones/${encodeURIComponent(conversacionId)}`,
      );
    },

    async editarMensajeAmigo(
      conversacionId: string,
      mensajeId: string,
      contenido: string,
    ): Promise<DTO.MensajeDto> {
      const respuesta = await api.patch<DTO.MensajeDtoWire>(
        `/amigos/conversaciones/${encodeURIComponent(conversacionId)}/mensajes/${encodeURIComponent(mensajeId)}`,
        { contenido },
      );
      return normalizarMensajeDto(respuesta);
    },

    reaccionarMensajeAmigo(
      conversacionId: string,
      mensajeId: string,
      emoji: DTO.ReaccionMensajeDto['emoji'],
    ): Promise<{ mensaje_id: string; reacciones: DTO.ReaccionMensajeDto[] }> {
      return api.post(
        `/amigos/conversaciones/${encodeURIComponent(conversacionId)}/mensajes/${encodeURIComponent(mensajeId)}/reacciones`,
        { emoji },
      );
    },

    eliminarMensajeAmigo(
      conversacionId: string,
      mensajeId: string,
    ): Promise<{ ok: boolean }> {
      return api.delete(
        `/amigos/conversaciones/${encodeURIComponent(conversacionId)}/mensajes/${encodeURIComponent(mensajeId)}`,
      );
    },

    marcarMensajesAmigosLeidos(
      conversacionId: string,
    ): Promise<{ ok: boolean; mensaje_ids: string[] }> {
      return api.post(
        `/amigos/conversaciones/${encodeURIComponent(conversacionId)}/leer`,
        {},
      );
    },

    async enviarMensajeAmigo(conversacionId: string, contenido: string, clientId?: string): Promise<DTO.MensajeDto> {
      const respuesta = await api.post<DTO.MensajeDtoWire>(
        `/amigos/conversaciones/${encodeURIComponent(conversacionId)}/mensajes`,
        { contenido, client_id: clientId },
      );
      return normalizarMensajeDto(respuesta);
    },

    async obtenerConversacionDeMensajeAmigo(mensajeId: string): Promise<string> {
      const respuesta = await api.get<{ conversacion_id: string }>(
        `/amigos/mensajes/${encodeURIComponent(mensajeId)}/conversacion`,
      );
      return respuesta.conversacion_id;
    },

    obtenerEstadoBloqueo(usuarioId: string): Promise<{
      bloqueado_por_mi: boolean;
      bloqueado_por_otro: boolean;
      bloqueo_activo: boolean;
    }> {
      return api.get(
        `/usuarios/${encodeURIComponent(usuarioId)}/bloqueo`,
      );
    },

    bloquearUsuario(usuarioId: string): Promise<{ ok: boolean; bloqueado: boolean }> {
      return api.post(
        `/usuarios/${encodeURIComponent(usuarioId)}/bloquear`,
        {},
      );
    },

    desbloquearUsuario(usuarioId: string): Promise<{ ok: boolean; bloqueado: boolean }> {
      return api.delete(
        `/usuarios/${encodeURIComponent(usuarioId)}/bloquear`,
      );
    },

    reportarAdjunto(
      conversacionId: string,
      mensajeId: string,
      tipo: 'viaje' | 'amigo',
      motivo = 'Contenido inapropiado',
    ): Promise<{ ok: boolean; reporte_id: string }> {
      const base = tipo === 'amigo' ? '/amigos/conversaciones' : '/conversaciones';
      return api.post<{ ok: boolean; reporte_id: string }>(
        `${base}/${encodeURIComponent(conversacionId)}/mensajes/${encodeURIComponent(mensajeId)}/reportar`,
        { motivo },
      );
    },

    async enviarAdjuntos(
      conversacionId: string,
      archivos: DTO.ArchivoAdjuntoLocal[],
      pie: string,
      tipo: 'viaje' | 'amigo',
      onUploadProgress?: (loaded: number, total?: number) => void,
      signal?: AbortSignal,
    ): Promise<DTO.MensajeDto[]> {
      const formulario = new FormData();
      archivos.forEach(archivo => {
        formulario.append('archivos', {
          uri: archivo.uri,
          name: archivo.name,
          type: archivo.mimeType || 'application/octet-stream',
        } as unknown as Blob);
      });
      formulario.append('pie', pie);
      const base = tipo === 'amigo' ? '/amigos/conversaciones' : '/conversaciones';
      const options: HttpRequestOptions = { onUploadProgress, signal };
      const respuesta = await api.post<{ mensajes: DTO.MensajeDtoWire[] }>(
        `${base}/${encodeURIComponent(conversacionId)}/adjuntos`,
        formulario,
        options,
      );
      return normalizarMensajesDto(respuesta.mensajes);
    },

    async enviarUbicacionFijaChat(
      conversacionId: string,
      tipo: 'viaje' | 'amigo',
      ubicacion: { lat: number; lng: number; address: string },
    ): Promise<{ id: string; type: 'location'; lat: number; lng: number; address: string; createdAt: string; senderId: string; status: string }> {
      return api.post(
        `/chat/${tipo}/${encodeURIComponent(conversacionId)}/ubicacion`,
        ubicacion,
      );
    },

    async iniciarUbicacionTiempoRealChat(
      conversacionId: string,
      tipo: 'viaje' | 'amigo',
      opciones: { duracion: '15m' | '1h' | 'viaje'; lat: number; lng: number },
    ): Promise<DTO.SesionUbicacionChatDto> {
      return api.post(
        `/chat/${tipo}/${encodeURIComponent(conversacionId)}/ubicacion-tiempo-real`,
        opciones,
      );
    },

    async actualizarUbicacionTiempoRealChat(
      conversacionId: string,
      tipo: 'viaje' | 'amigo',
      sesionId: string,
      ubicacion: { lat: number; lng: number },
    ): Promise<{ ok: boolean; lastLat: number; lastLng: number; lastUpdatedAt: string }> {
      return api.put(
        `/chat/${tipo}/${encodeURIComponent(conversacionId)}/ubicacion-tiempo-real/${encodeURIComponent(sesionId)}`,
        ubicacion,
      );
    },

    async obtenerUbicacionesTiempoRealChat(
      conversacionId: string,
      tipo: 'viaje' | 'amigo',
    ): Promise<{ sesiones: DTO.SesionUbicacionChatDto[] }> {
      return api.get(
        `/chat/${tipo}/${encodeURIComponent(conversacionId)}/ubicacion-tiempo-real`,
      );
    },

    async detenerUbicacionTiempoRealChat(
      conversacionId: string,
      tipo: 'viaje' | 'amigo',
      sesionId: string,
    ): Promise<{ ok: boolean; status: string }> {
      return api.delete(
        `/chat/${tipo}/${encodeURIComponent(conversacionId)}/ubicacion-tiempo-real/${encodeURIComponent(sesionId)}`,
      );
    },
  };
}
