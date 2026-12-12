// Archivo: mobile/src/presentation/hooks/useServiciosChat.ts
import { useMemo } from 'react';
import { container } from '../../di/container';
import { leerTokenSesionSeguro } from '../../core/storage/SecureTokenStorage';
import type { TipoConversacionChat } from '../../modules/mensajeria';
import { useServiciosAlmacenamiento } from './useServiciosAlmacenamiento';

/** Adaptadores estables de infraestructura consumidos por la composición de la pantalla de chat. */
export function useServiciosChat() {
  const almacenamiento = useServiciosAlmacenamiento();
  return useMemo(() => ({
    obtenerConversaciones: () => container.obtenerConversacionesChat.ejecutar(),
    obtenerToken: leerTokenSesionSeguro,
    leerDatoLocal: almacenamiento.leerDatoLocal,
    guardarDatoLocal: almacenamiento.guardarDatoLocal,
    obtenerMensajes: (
      id: string,
      tipo: TipoConversacionChat,
      opciones?: { before?: string; limit?: number; around?: string },
    ) => tipo === 'amigo'
      ? container.viajesApi.obtenerMensajesAmigos(id, opciones)
      : container.viajesApi.obtenerMensajes(id, opciones),
    marcarMensajesLeidos: (id: string, tipo: TipoConversacionChat) => tipo === 'amigo'
      ? container.viajesApi.marcarMensajesAmigosLeidos(id)
      : container.viajesApi.marcarMensajesLeidos(id),
    eliminarConversacion: (id: string, tipo: TipoConversacionChat) => tipo === 'amigo'
      ? container.viajesApi.eliminarConversacionAmigo(id)
      : container.viajesApi.eliminarConversacion(id),
    eliminarMensaje: (id: string, mensajeId: string, tipo: TipoConversacionChat) => tipo === 'amigo'
      ? container.viajesApi.eliminarMensajeAmigo(id, mensajeId)
      : container.viajesApi.eliminarMensaje(id, mensajeId),
    editarMensaje: (id: string, mensajeId: string, contenido: string, tipo: TipoConversacionChat) => tipo === 'amigo'
      ? container.viajesApi.editarMensajeAmigo(id, mensajeId, contenido)
      : container.viajesApi.editarMensaje(id, mensajeId, contenido),
    reaccionarMensaje: (
      id: string,
      mensajeId: string,
      emoji: Parameters<typeof container.viajesApi.reaccionarMensaje>[2],
      tipo: TipoConversacionChat,
    ) => tipo === 'amigo'
      ? container.viajesApi.reaccionarMensajeAmigo(id, mensajeId, emoji)
      : container.viajesApi.reaccionarMensaje(id, mensajeId, emoji),
    obtenerMensajesAnteriores: (id: string, tipo: TipoConversacionChat, cursor: string, limite: number) => tipo === 'amigo'
      ? container.viajesApi.obtenerMensajesAmigos(id, { before: cursor, limit: limite })
      : container.viajesApi.obtenerMensajes(id, { before: cursor, limit: limite }),
    enviarMensaje: (id: string, tipo: TipoConversacionChat, contenido: string, clientId: string) => tipo === 'amigo'
      ? container.viajesApi.enviarMensajeAmigo(id, contenido, clientId)
      : container.viajesApi.enviarMensaje(id, contenido, clientId),
    enviarAdjuntos: (
      id: string,
      archivos: Parameters<typeof container.viajesApi.enviarAdjuntos>[1],
      pie: Parameters<typeof container.viajesApi.enviarAdjuntos>[2],
      tipo: Parameters<typeof container.viajesApi.enviarAdjuntos>[3],
      progreso: Parameters<typeof container.viajesApi.enviarAdjuntos>[4],
      signal?: Parameters<typeof container.viajesApi.enviarAdjuntos>[5],
    ) => container.viajesApi.enviarAdjuntos(id, archivos, pie, tipo, progreso, signal),
    obtenerUbicacionesTiempoReal: (id: string, tipo: TipoConversacionChat) =>
      container.viajesApi.obtenerUbicacionesTiempoRealChat(id, tipo),
    enviarUbicacionFija: (id: string, tipo: TipoConversacionChat, ubicacion: { lat: number; lng: number; address: string }) =>
      container.viajesApi.enviarUbicacionFijaChat(id, tipo, ubicacion),
    iniciarUbicacionTiempoReal: (id: string, tipo: TipoConversacionChat, datos: Parameters<typeof container.viajesApi.iniciarUbicacionTiempoRealChat>[2]) =>
      container.viajesApi.iniciarUbicacionTiempoRealChat(id, tipo, datos),
    reportarAdjunto: (id: string, mensajeId: string, tipo: Parameters<typeof container.viajesApi.reportarAdjunto>[2], motivo: Parameters<typeof container.viajesApi.reportarAdjunto>[3]) =>
      container.viajesApi.reportarAdjunto(id, mensajeId, tipo, motivo),
    bloquearUsuario: (usuarioId: string) => container.viajesApi.bloquearUsuario(usuarioId),
    desbloquearUsuario: (usuarioId: string) => container.viajesApi.desbloquearUsuario(usuarioId),
    obtenerEstadoBloqueo: (usuarioId: string) => container.viajesApi.obtenerEstadoBloqueo(usuarioId),
    obtenerViaje: (viajeId: string) => container.viajesApi.obtenerViaje(viajeId),
    obtenerMisSolicitudes: () => container.reservas.obtenerMisSolicitudes(),
    obtenerSolicitudes: (viajeId: string) => container.reservas.obtenerSolicitudes(viajeId),
    detenerUbicacionTiempoReal: (id: string, tipo: TipoConversacionChat, sesionId: string) =>
      container.viajesApi.detenerUbicacionTiempoRealChat(id, tipo, sesionId),
  }), [almacenamiento]);
}

export type ServiciosChat = ReturnType<typeof useServiciosChat>;
