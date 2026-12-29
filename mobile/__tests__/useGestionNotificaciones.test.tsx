// Archivo: mobile/__tests__/useGestionNotificaciones.test.tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { NotificacionDto } from '../src/modules/viajes';
import { useGestionNotificaciones } from '../src/presentation/hooks/useGestionNotificaciones';
import type { useServiciosNotificaciones } from '../src/presentation/hooks/useServiciosNotificaciones';

type Servicios = ReturnType<typeof useServiciosNotificaciones>;

function crearNotificacion(id: string, leida: number, creado: string): NotificacionDto {
  return {
    id,
    tipo: 'reserva',
    titulo: `Notificación ${id}`,
    cuerpo: 'Tenés una novedad sobre tu viaje.',
    referencia_tipo: 'solicitud',
    referencia_id: id,
    creado,
    leida,
  };
}

function crearServicios(overrides: Record<string, unknown> = {}): Servicios {
  return {
    obtenerTodas: jest.fn().mockResolvedValue({
      notificaciones: [
        crearNotificacion('antigua', 1, '2026-11-06T10:00:00.000Z'),
        crearNotificacion('nueva', 0, '2026-11-07T10:00:00.000Z'),
      ],
      no_leidas: 1,
      siguiente_cursor: null,
    }),
    eliminar: jest.fn().mockResolvedValue(undefined),
    marcarTodasLeidas: jest.fn().mockResolvedValue(undefined),
    limpiarTodas: jest.fn().mockResolvedValue(undefined),
    invalidarCache: jest.fn(),
    marcarLeida: jest.fn().mockResolvedValue(undefined),
    obtenerConversacionViaje: jest.fn().mockResolvedValue('conversacion-1'),
    obtenerConversacionAmigo: jest.fn().mockResolvedValue('amigo-1'),
    obtenerContextoSolicitud: jest.fn().mockResolvedValue({ viaje_id: 'viaje-1' }),
    ...overrides,
  } as unknown as Servicios;
}

const navegacion = {
  onAbrirConversacion: jest.fn(),
  onAbrirChatAmigo: jest.fn(),
  onAbrirReservas: jest.fn(),
  onAbrirSeguimiento: jest.fn(),
  onAbrirPaquetes: jest.fn(),
  onAbrirSolicitudesViaje: jest.fn(),
};

describe('useGestionNotificaciones', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('carga la lista y separa nuevas de anteriores según su estado de lectura', async () => {
    const servicios = crearServicios();
    const { result } = renderHook(() => useGestionNotificaciones({
      servicios,
      ...navegacion,
    }));

    await waitFor(() => expect(result.current.cargando).toBe(false));

    expect(result.current.notificaciones.map(n => n.id)).toEqual(['antigua', 'nueva']);
    expect(result.current.nuevas.map(n => n.id)).toEqual(['nueva']);
    expect(result.current.anteriores.map(n => n.id)).toEqual(['antigua']);
    expect(result.current.noLeidas).toBe(1);
  });

  it('permite deshacer una eliminación antes de que venza el temporizador', async () => {
    const servicios = crearServicios();
    const { result } = renderHook(() => useGestionNotificaciones({
      servicios,
      ...navegacion,
    }));

    await waitFor(() => expect(result.current.notificaciones).toHaveLength(2));

    const nueva = result.current.notificaciones.find(notificacion => notificacion.id === 'nueva');
    expect(nueva).toBeDefined();

    act(() => {
      result.current.eliminarConDeshacer(nueva!);
    });

    expect(result.current.notificaciones.map(n => n.id)).toEqual(['antigua']);
    expect(result.current.noLeidas).toBe(0);
    expect(result.current.avisoDeshacer).toEqual({ id: 'nueva' });

    act(() => result.current.deshacerEliminacion());

    expect(result.current.notificaciones.map(n => n.id)).toEqual(['nueva', 'antigua']);
    expect(result.current.noLeidas).toBe(1);
    expect(result.current.avisoDeshacer).toBeNull();
    expect(servicios.eliminar).not.toHaveBeenCalled();
  });

  it('restaura una notificación si falla la limpieza masiva', async () => {
    const servicios = crearServicios({
      limpiarTodas: jest.fn().mockRejectedValue(new Error('Servidor no disponible')),
    });
    const { result } = renderHook(() => useGestionNotificaciones({
      servicios,
      ...navegacion,
    }));

    await waitFor(() => expect(result.current.notificaciones).toHaveLength(2));

    await act(async () => {
      await result.current.limpiarTodas();
    });

    expect(result.current.notificaciones.map(n => n.id)).toEqual(['nueva', 'antigua']);
    expect(result.current.noLeidas).toBe(1);
    expect(result.current.error).toBe('Servidor no disponible');
    expect(result.current.limpiandoTodas).toBe(false);
  });

  it('marca todos los chats como leídos y reinicia el contador de mensajes nuevos', async () => {
    const grupo = {
      ...crearNotificacion('mensaje-ultimo', 0, '2026-11-07T10:00:00.000Z'),
      tipo: 'mensaje',
      referencia_tipo: 'mensaje',
      referencia_id: 'mensaje-ultimo',
      chat_tipo: 'viaje',
      chat_conversacion_id: 'chat-viaje-1',
      cantidad_agrupada: 3,
      cantidad_no_leidas: 2,
      vista_previa: 'Llegué',
    } as NotificacionDto;
    const servicios = crearServicios({
      obtenerTodas: jest.fn().mockResolvedValue({
        notificaciones: [grupo],
        no_leidas: 1,
        siguiente_cursor: null,
      }),
    });
    const { result } = renderHook(() => useGestionNotificaciones({
      servicios,
      ...navegacion,
    }));

    await waitFor(() => expect(result.current.noLeidas).toBe(1));

    await act(async () => {
      await result.current.marcarTodas();
    });

    expect(servicios.marcarTodasLeidas).toHaveBeenCalledTimes(1);
    expect(result.current.noLeidas).toBe(0);
    expect(result.current.notificaciones[0].leida).toBe(1);
    expect(result.current.notificaciones[0].cantidad_no_leidas).toBe(0);
    expect(result.current.marcandoTodas).toBe(false);
  });

  it('abre directamente la conversación y el mensaje representativo de un grupo', async () => {
    const grupo = {
      ...crearNotificacion('mensaje-ultimo', 0, '2026-11-07T11:00:00.000Z'),
      tipo: 'mensaje',
      titulo: 'Nicolás',
      actor_nombre: 'Nicolás',
      referencia_tipo: 'mensaje',
      referencia_id: 'mensaje-ultimo',
      chat_tipo: 'viaje',
      chat_conversacion_id: 'chat-viaje-1',
      cantidad_agrupada: 3,
      cantidad_no_leidas: 2,
      vista_previa: 'Llegué al punto de encuentro',
    } as NotificacionDto;
    const servicios = crearServicios({
      obtenerTodas: jest.fn().mockResolvedValue({
        notificaciones: [grupo],
        no_leidas: 1,
        siguiente_cursor: null,
      }),
    });
    const onAbrirConversacion = jest.fn();
    const { result } = renderHook(() => useGestionNotificaciones({
      servicios,
      ...navegacion,
      onAbrirConversacion,
    }));

    await waitFor(() => expect(result.current.notificaciones).toHaveLength(1));
    await act(async () => { await result.current.abrir(grupo); });

    expect(servicios.marcarLeida).toHaveBeenCalledWith('mensaje-ultimo');
    expect(servicios.obtenerConversacionViaje).not.toHaveBeenCalled();
    expect(onAbrirConversacion).toHaveBeenCalledWith('chat-viaje-1', 'mensaje-ultimo');
    expect(result.current.noLeidas).toBe(0);
  });

  it('marca una notificación individual sin navegar a su destino', async () => {
    const servicios = crearServicios();
    const onAbrirReservas = jest.fn();
    const { result } = renderHook(() => useGestionNotificaciones({ servicios, ...navegacion, onAbrirReservas }));
    await waitFor(() => expect(result.current.notificaciones).toHaveLength(2));
    const notificacion = result.current.notificaciones.find(n => n.id === 'nueva')!;
    await act(async () => { await result.current.marcarComoLeida(notificacion); });
    expect(servicios.marcarLeida).toHaveBeenCalledWith('nueva');
    expect(result.current.notificaciones.find(n => n.id === 'nueva')?.leida).toBe(1);
    expect(result.current.noLeidas).toBe(0);
    expect(onAbrirReservas).not.toHaveBeenCalled();
    expect(result.current.marcandoIds.size).toBe(0);
  });

  it('conserva la notificación sin leer cuando falla el cambio individual', async () => {
    const servicios = crearServicios({ marcarLeida: jest.fn().mockRejectedValue(new Error('Sin conexión')) });
    const { result } = renderHook(() => useGestionNotificaciones({ servicios, ...navegacion }));
    await waitFor(() => expect(result.current.notificaciones).toHaveLength(2));
    const notificacion = result.current.notificaciones.find(n => n.id === 'nueva')!;
    await act(async () => { await result.current.marcarComoLeida(notificacion); });
    expect(result.current.notificaciones.find(n => n.id === 'nueva')?.leida).toBe(0);
    expect(result.current.noLeidas).toBe(1);
    expect(result.current.error).toBe('Sin conexión');
    expect(result.current.marcandoIds.size).toBe(0);
  });

  it('marca una notificación antes de navegar a la vista de reservas correcta', async () => {
    const servicios = crearServicios();
    const onAbrirReservas = jest.fn();
    const { result } = renderHook(() => useGestionNotificaciones({
      servicios,
      ...navegacion,
      onAbrirReservas,
    }));

    await waitFor(() => expect(result.current.notificaciones).toHaveLength(2));

    await act(async () => {
      await result.current.abrir({
        ...crearNotificacion('reserva', 0, '2026-11-07T10:00:00.000Z'),
        tipo: 'nueva_solicitud',
      });
    });

    expect(servicios.marcarLeida).toHaveBeenCalledWith('reserva');
    expect(servicios.obtenerContextoSolicitud).toHaveBeenCalledWith('reserva');
    expect(onAbrirReservas).toHaveBeenCalledWith('recibidas', 'viaje-1');
    expect(result.current.noLeidas).toBe(0);
  });

  it('mantiene la navegación general si ya no se puede resolver la solicitud', async () => {
    const servicios = crearServicios({
      obtenerContextoSolicitud: jest.fn().mockRejectedValue(new Error('Solicitud no encontrada')),
    });
    const onAbrirReservas = jest.fn();
    const { result } = renderHook(() => useGestionNotificaciones({
      servicios,
      ...navegacion,
      onAbrirReservas,
    }));

    await waitFor(() => expect(result.current.notificaciones).toHaveLength(2));

    await act(async () => {
      await result.current.abrir({
        ...crearNotificacion('reserva-cerrada', 1, '2026-11-07T10:00:00.000Z'),
        tipo: 'reserva_aceptada',
      });
    });

    expect(onAbrirReservas).toHaveBeenCalledWith('mias', null);
  });

  it('abre Mis paquetes al tocar una notificación de pago o reintegro', async () => {
    const servicios = crearServicios();
    const onAbrirPaquetes = jest.fn();
    const { result } = renderHook(() => useGestionNotificaciones({
      servicios,
      ...navegacion,
      onAbrirPaquetes,
    }));
    await waitFor(() => expect(result.current.notificaciones).toHaveLength(2));

    await act(async () => {
      await result.current.abrir({
        ...crearNotificacion('paquete-1', 0, '2026-11-07T10:00:00.000Z'),
        tipo: 'sena_paquete_reintegro_pendiente',
        referencia_tipo: 'paquete',
        referencia_id: 'paquete-1',
      });
    });

    expect(servicios.marcarLeida).toHaveBeenCalledWith('paquete-1');
    expect(onAbrirPaquetes).toHaveBeenCalledTimes(1);
  });

  it('carga páginas anteriores de forma incremental sin repetir ni perder notificaciones', async () => {
    const obtenerTodas = jest.fn()
      .mockResolvedValueOnce({
        notificaciones: [
          crearNotificacion('nueva', 0, '2026-11-07T10:00:00.000Z'),
          crearNotificacion('reciente', 1, '2026-11-06T10:00:00.000Z'),
        ],
        no_leidas: 2,
        siguiente_cursor: 'cursor-pagina-2',
      })
      .mockResolvedValueOnce({
        notificaciones: [
          crearNotificacion('antigua', 1, '2026-11-05T10:00:00.000Z'),
          crearNotificacion('nueva', 0, '2026-11-07T10:00:00.000Z'),
        ],
        no_leidas: 2,
        siguiente_cursor: null,
      });
    const servicios = crearServicios({ obtenerTodas });
    const { result } = renderHook(() => useGestionNotificaciones({
      servicios,
      ...navegacion,
    }));

    await waitFor(() => expect(result.current.hayMas).toBe(true));
    expect(result.current.notificaciones.map(n => n.id)).toEqual(['nueva', 'reciente']);

    await act(async () => {
      await result.current.cargarMas();
    });

    expect(obtenerTodas).toHaveBeenNthCalledWith(1, null, 50);
    expect(obtenerTodas).toHaveBeenNthCalledWith(2, 'cursor-pagina-2', 50);
    expect(result.current.notificaciones.map(n => n.id)).toEqual([
      'nueva', 'reciente', 'antigua',
    ]);
    expect(result.current.hayMas).toBe(false);
    expect(result.current.cargandoMas).toBe(false);
  });

});
