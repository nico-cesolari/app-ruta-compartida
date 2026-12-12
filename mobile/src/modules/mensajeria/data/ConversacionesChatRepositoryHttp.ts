// Archivo: mobile/src/modules/mensajeria/data/ConversacionesChatRepositoryHttp.ts
import type { ViajesApi } from '../../../data/datasources/ViajesApi';
import type { ConversacionesChatRepository, ConversacionAmigo, ConversacionViaje } from '../domain/ConversacionesChat';

/** Adapta los DTOs de transporte a modelos propios de la lista de conversaciones. */
export class ConversacionesChatRepositoryHttp implements ConversacionesChatRepository {
  constructor(private readonly api: ViajesApi) {}

  async listarViajes(): Promise<ConversacionViaje[]> {
    const conversaciones = await this.api.obtenerConversaciones();
    return conversaciones.map(conversacion => ({
      id: conversacion.id,
      viajeId: conversacion.viaje_id,
      pasajeroId: conversacion.pasajero_id,
      conductorId: conversacion.conductor_id,
      fechaSalida: conversacion.fecha_salida,
      origen: conversacion.origen,
      destino: conversacion.destino,
      nombreOtro: conversacion.otro_nombre,
      fotoOtro: conversacion.otro_foto,
      ultimoMensaje: conversacion.ultimo_mensaje,
      ultimoMensajeFecha: conversacion.ultimo_mensaje_fecha,
      ultimoMensajeAutorId: conversacion.ultimo_mensaje_autor_id,
      mensajesNoLeidos: conversacion.no_leidos,
    }));
  }

  async listarAmigos(): Promise<ConversacionAmigo[]> {
    const conversaciones = await this.api.obtenerConversacionesAmigos();
    return conversaciones.map(conversacion => ({
      id: conversacion.id,
      usuario1Id: conversacion.usuario_1_id,
      usuario2Id: conversacion.usuario_2_id,
      otroUsuarioId: conversacion.otro_usuario_id,
      nombreOtro: conversacion.otro_nombre,
      emailOtro: conversacion.otro_email,
      otroEsPasajero: Boolean(conversacion.otro_es_pasajero),
      otroEsConductor: Boolean(conversacion.otro_es_conductor),
      fotoOtro: conversacion.otro_foto,
      ultimoMensaje: conversacion.ultimo_mensaje,
      ultimoMensajeFecha: conversacion.ultimo_mensaje_fecha,
      ultimoMensajeAutorId: conversacion.ultimo_mensaje_autor_id,
      mensajesNoLeidos: conversacion.no_leidos,
    }));
  }
}
