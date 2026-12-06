/**
 * Archivo: mobile/src/presentation/utils/PresentarNotificacion.ts
 * para que sirve? Define el contenido visible de cada tipo de notificación.
 * que hace? Normaliza títulos, descripciones y acciones sin depender de la vista.
 */
import type { NotificacionDto } from '../../modules/viajes';

export interface PresentacionNotificacion {
  titulo: string;
  descripcion: string;
  accion?: string;
  nombreAvatar: string;
}

/** Normaliza los tipos de reservas sin depender de que el texto del backend venga con punto final. */
export function presentarNotificacion(n: NotificacionDto): PresentacionNotificacion {
  const cuerpo = n.cuerpo || '';
  const cantidadEncontrada = cuerpo.match(/\b(\d+)\s+asiento(?:s)?\b/i);
  const cantidad = Number(n.cantidad_asientos ?? cantidadEncontrada?.[1] ?? 1);
  const textoAsientos = String(cantidad) + (cantidad === 1 ? ' asiento' : ' asientos');
  const nombreEnCuerpo = cuerpo.match(/^(.+?)\s+solicita\s+\d+\s+asiento(?:s)?\.?$/i)?.[1]?.trim();
  const persona = n.actor_nombre?.trim()
    || nombreEnCuerpo
    || (n.titulo && n.titulo !== 'Nueva solicitud de reserva' ? n.titulo : 'Un pasajero');

  if (n.chat_conversacion_id && (n.chat_tipo === 'viaje' || n.chat_tipo === 'amigo')) {
    const nombre = n.actor_nombre?.trim() || n.titulo || 'Tu contacto';
    const noLeidos = Math.max(0, Number(n.cantidad_no_leidas ?? 0));
    const total = Math.max(1, Number(n.cantidad_agrupada ?? 1));
    const cantidadVisible = noLeidos > 0 ? noLeidos : total;
    const plural = cantidadVisible === 1 ? 'mensaje' : 'mensajes';
    const prefijo = noLeidos > 0
      ? `${cantidadVisible} ${plural} ${cantidadVisible === 1 ? 'nuevo' : 'nuevos'}`
      : total > 1 ? `${total} ${plural}` : 'Mensaje';
    const vistaPrevia = n.vista_previa?.trim() || cuerpo || 'Abrí la conversación para ver el mensaje.';
    return {
      titulo: nombre,
      descripcion: `${prefijo} · ${vistaPrevia}`,
      accion: 'Abrir chat',
      nombreAvatar: nombre,
    };
  }

  if (n.tipo === 'nueva_solicitud') {
    return {
      titulo: persona,
      descripcion: 'Solicita ' + textoAsientos,
      accion: 'Ver solicitud',
      nombreAvatar: persona,
    };
  }

  if (n.tipo === 'reserva_cancelada') {
    return {
      titulo: 'Reserva cancelada',
      descripcion: 'El pasajero canceló ' + textoAsientos,
      accion: 'Ver reserva',
      nombreAvatar: persona,
    };
  }

  let accion: string | undefined;
  if (n.referencia_tipo === 'mensaje' || n.referencia_tipo === 'amigo_mensaje') {
    accion = 'Abrir chat';
  } else if (n.referencia_tipo === 'solicitud') {
    accion = 'Ver reserva';
  } else if (n.referencia_tipo === 'viaje_seguimiento') {
    accion = 'Ver seguimiento';
  } else if (n.referencia_tipo === 'solicitud_viaje') {
    accion = 'Ver pedidos de viaje';
  }

  return {
    titulo: n.titulo || 'Notificación',
    descripcion: cuerpo,
    accion,
    nombreAvatar: n.actor_nombre?.trim() || n.titulo || 'Ruta Compartida',
  };
}

