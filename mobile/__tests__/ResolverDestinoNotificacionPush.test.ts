// Archivo: mobile/__tests__/ResolverDestinoNotificacionPush.test.ts
import { resolverDestinoNotificacionPush } from '../src/presentation/services/ResolverDestinoNotificacionPush';

describe('resolverDestinoNotificacionPush', () => {
  const servicios = {
    obtenerConversacionDeMensaje: jest.fn(),
    obtenerConversacionDeMensajeAmigo: jest.fn(),
    obtenerContextoSolicitud: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    servicios.obtenerConversacionDeMensaje.mockResolvedValue('chat-viaje-1');
    servicios.obtenerConversacionDeMensajeAmigo.mockResolvedValue('chat-amigo-1');
    servicios.obtenerContextoSolicitud.mockResolvedValue({ viaje_id: 'viaje-1' });
  });

  it('resuelve mensajes de viaje y mensajes entre amigos', async () => {
    await expect(resolverDestinoNotificacionPush({
      referencia_tipo: 'mensaje',
      referencia_id: 'mensaje-1',
    }, servicios)).resolves.toEqual({
      tipo: 'mensajes',
      conversacionId: 'chat-viaje-1',
      mensajeInicialId: 'mensaje-1',
    });

    await expect(resolverDestinoNotificacionPush({
      referencia_tipo: 'amigo_mensaje',
      referencia_id: 'mensaje-amigo-1',
    }, servicios)).resolves.toEqual({
      tipo: 'mensajes',
      conversacionAmigoId: 'chat-amigo-1',
      mensajeInicialId: 'mensaje-amigo-1',
    });
  });

  it('intenta el chat de amigos cuando la ubicación no pertenece a un viaje', async () => {
    servicios.obtenerConversacionDeMensaje.mockRejectedValueOnce(new Error('No es un chat de viaje'));

    await expect(resolverDestinoNotificacionPush({
      referencia_tipo: 'ubicacion_chat',
      referencia_id: 'ubicacion-1',
    }, servicios)).resolves.toEqual({
      tipo: 'mensajes',
      conversacionAmigoId: 'chat-amigo-1',
    });

    expect(servicios.obtenerConversacionDeMensajeAmigo).toHaveBeenCalledWith('ubicacion-1');
  });

  it('elige la bandeja correcta para solicitudes y seguimiento', async () => {
    await expect(resolverDestinoNotificacionPush({
      referencia_tipo: 'solicitud',
      referencia_id: 'solicitud-1',
      tipo: 'nueva_solicitud',
    }, servicios)).resolves.toEqual({
      tipo: 'reservas',
      vistaInicial: 'recibidas',
      viajeIdInicial: 'viaje-1',
    });

    await expect(resolverDestinoNotificacionPush({
      referencia_tipo: 'solicitud',
      referencia_id: 'solicitud-2',
      tipo: 'reserva_aceptada',
    }, servicios)).resolves.toEqual({
      tipo: 'reservas',
      vistaInicial: 'mias',
      viajeIdInicial: 'viaje-1',
    });

    await expect(resolverDestinoNotificacionPush({
      referencia_tipo: 'solicitud_viaje',
    }, servicios)).resolves.toEqual({ tipo: 'solicitudesViaje' });

    await expect(resolverDestinoNotificacionPush({
      referencia_tipo: 'viaje_seguimiento',
      referencia_id: 'viaje-2',
    }, servicios)).resolves.toEqual({
      tipo: 'seguimiento',
      viajeId: 'viaje-2',
      modo: 'pasajero',
    });
  });


  it('abre la bandeja general cuando la solicitud ya no está disponible', async () => {
    servicios.obtenerContextoSolicitud.mockRejectedValueOnce(new Error('Solicitud no encontrada'));

    await expect(resolverDestinoNotificacionPush({
      referencia_tipo: 'solicitud',
      referencia_id: 'solicitud-cerrada',
      tipo: 'reserva_aceptada',
    }, servicios)).resolves.toEqual({
      tipo: 'reservas',
      vistaInicial: 'mias',
    });
  });

  it('dirige las notificaciones de pago de paquetes a Mis paquetes', async () => {
    await expect(resolverDestinoNotificacionPush({
      referencia_tipo: 'paquete',
      referencia_id: 'paquete-1',
      tipo: 'sena_paquete_pagada',
    }, servicios)).resolves.toEqual({ tipo: 'misPaquetes' });
  });

  it('abre la bandeja general ante referencias desconocidas o no resolubles', async () => {
    await expect(resolverDestinoNotificacionPush({
      referencia_tipo: 'evento',
      referencia_id: 'evento-1',
    }, servicios)).resolves.toEqual({ tipo: 'notificaciones' });

    servicios.obtenerConversacionDeMensaje.mockRejectedValueOnce(new Error('No existe'));
    await expect(resolverDestinoNotificacionPush({
      referencia_tipo: 'mensaje',
      referencia_id: 'mensaje-inexistente',
    }, servicios)).resolves.toEqual({ tipo: 'notificaciones' });
  });
});
