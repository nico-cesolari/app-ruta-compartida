// Archivo: mobile/src/presentation/utils/MensajeLocalDesdeCola.ts
import type { MensajeChatDto, MensajeTextoPendiente } from '../hooks/useColaMensajesOffline';

/** Convierte una entrada persistida de la cola offline al modelo visible del chat. */
export function mensajeLocalDesdeCola(pendiente: MensajeTextoPendiente): MensajeChatDto {
  return {
    id: pendiente.idLocal,
    conversacion_id: pendiente.conversacionId,
    autor_id: pendiente.autorId,
    autor_nombre: pendiente.autorNombre,
    contenido: pendiente.contenido,
    creado: pendiente.creado,
    leido: 0,
    client_id: pendiente.clientId,
    estado_envio: 'failed',
    tipo: 'text',
  };
}
