// Archivo: mobile/__tests__/useNavegacionDesdeNotificacionesPush.test.tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import { useNavegacionDesdeNotificacionesPush } from '../src/presentation/hooks/useNavegacionDesdeNotificacionesPush';

jest.mock('expo-notifications', () => ({
  __esModule: true,
  addNotificationResponseReceivedListener: jest.fn(),
  getLastNotificationResponseAsync: jest.fn(),
  clearLastNotificationResponseAsync: jest.fn(),
}));

function promesaDiferida<T>() {
  let resolver!: (valor: T) => void;
  const promesa = new Promise<T>(resolve => { resolver = resolve; });
  return { promesa, resolver };
}

function crearRespuesta(solicitudId: string): Notifications.NotificationResponse {
  return {
    actionIdentifier: 'tap',
    notification: {
      request: {
        identifier: `notificacion-${solicitudId}`,
        content: {
          data: {
            referencia_tipo: 'solicitud',
            referencia_id: solicitudId,
            tipo: 'reserva_aceptada',
          },
        },
      },
    },
  } as unknown as Notifications.NotificationResponse;
}

describe('useNavegacionDesdeNotificacionesPush', () => {
  let listener: ((respuesta: Notifications.NotificationResponse) => void) | null;
  const retirarListener = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    listener = null;
    (Notifications.getLastNotificationResponseAsync as jest.Mock).mockResolvedValue(null);
    (Notifications.clearLastNotificationResponseAsync as jest.Mock).mockResolvedValue(undefined);
    (Notifications.addNotificationResponseReceivedListener as jest.Mock).mockImplementation(
      callback => {
        listener = callback;
        return { remove: retirarListener };
      },
    );
  });

  it('prioriza la última notificación tocada aunque su consulta termine primero', async () => {
    const solicitudLenta = promesaDiferida<{ viaje_id: string }>();
    const obtenerContextoSolicitud = jest.fn((id: string) => (
      id === 'solicitud-lenta'
        ? solicitudLenta.promesa
        : Promise.resolve({ viaje_id: 'viaje-rapido' })
    ));
    const abrirDestino = jest.fn();
    const servicios = {
      obtenerConversacionDeMensaje: jest.fn(),
      obtenerConversacionDeMensajeAmigo: jest.fn(),
      obtenerContextoSolicitud,
    };

    renderHook(() => useNavegacionDesdeNotificacionesPush({
      sesionLista: true,
      usuarioId: 'usuario-1',
      servicios,
      abrirDestino,
    }));

    await waitFor(() => {
      expect(Notifications.addNotificationResponseReceivedListener).toHaveBeenCalledTimes(1);
      expect(listener).not.toBeNull();
    });

    act(() => {
      listener?.(crearRespuesta('solicitud-lenta'));
      listener?.(crearRespuesta('solicitud-rapida'));
    });

    await waitFor(() => expect(abrirDestino).toHaveBeenCalledTimes(1));
    expect(abrirDestino).toHaveBeenCalledWith(expect.objectContaining({
      tipo: 'reservas',
      viajeIdInicial: 'viaje-rapido',
      navegacionId: 1,
    }));

    await act(async () => {
      solicitudLenta.resolver({ viaje_id: 'viaje-lento' });
      await solicitudLenta.promesa;
    });

    expect(abrirDestino).toHaveBeenCalledTimes(1);
  });
});
