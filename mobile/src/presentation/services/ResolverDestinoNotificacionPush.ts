// Archivo: mobile/src/presentation/services/ResolverDestinoNotificacionPush.ts
import type { Subpantalla } from '../navigation/TiposNavegacion';

export interface ServiciosDestinoNotificacionPush {
  obtenerConversacionDeMensaje: (mensajeId: string) => Promise<string>;
  obtenerConversacionDeMensajeAmigo: (mensajeId: string) => Promise<string>;
  obtenerContextoSolicitud: (solicitudId: string) => Promise<{ viaje_id: string }>;
}

export interface DatosNotificacionPush {
  tipo?: unknown;
  referencia_tipo?: unknown;
  referencia_id?: unknown;
}

/** Traduce el payload push a un destino tipado sin modificar la navegación. */
export async function resolverDestinoNotificacionPush(
  datos: DatosNotificacionPush,
  servicios: ServiciosDestinoNotificacionPush,
): Promise<Subpantalla> {
  const referenciaTipo = String(datos.referencia_tipo ?? '');
  const referenciaId = String(datos.referencia_id ?? '');
  const tipo = String(datos.tipo ?? '');

  try {
    if (referenciaTipo === 'mensaje' && referenciaId) {
      const conversacionId = await servicios.obtenerConversacionDeMensaje(referenciaId);
      return { tipo: 'mensajes', conversacionId, mensajeInicialId: referenciaId };
    }

    if (referenciaTipo === 'amigo_mensaje' && referenciaId) {
      const conversacionAmigoId = await servicios.obtenerConversacionDeMensajeAmigo(referenciaId);
      return { tipo: 'mensajes', conversacionAmigoId, mensajeInicialId: referenciaId };
    }

    if (referenciaTipo === 'ubicacion_chat' && referenciaId) {
      try {
        const conversacionId = await servicios.obtenerConversacionDeMensaje(referenciaId);
        return { tipo: 'mensajes', conversacionId };
      } catch {
        const conversacionAmigoId = await servicios.obtenerConversacionDeMensajeAmigo(referenciaId);
        return { tipo: 'mensajes', conversacionAmigoId };
      }
    }

    if (referenciaTipo === 'solicitud') {
      const vistaInicial = ['nueva_solicitud', 'reserva_cancelada'].includes(tipo)
        ? 'recibidas'
        : 'mias';
      if (referenciaId) {
        try {
          const contexto = await servicios.obtenerContextoSolicitud(referenciaId);
          return { tipo: 'reservas', vistaInicial, viajeIdInicial: contexto.viaje_id };
        } catch {
          // La solicitud pudo cerrarse o dejar de estar disponible: abrir la bandeja general.
        }
      }
      return { tipo: 'reservas', vistaInicial };
    }

    if (referenciaTipo === 'solicitud_viaje') {
      return { tipo: 'solicitudesViaje' };
    }

    if (referenciaTipo === 'paquete' && referenciaId) {
      return { tipo: 'misPaquetes' };
    }

    if (referenciaTipo === 'viaje_seguimiento' && referenciaId) {
      return { tipo: 'seguimiento', viajeId: referenciaId, modo: 'pasajero' };
    }
  } catch {
    // Si no se puede resolver la referencia, se abre la bandeja general.
  }

  return { tipo: 'notificaciones' };
}
