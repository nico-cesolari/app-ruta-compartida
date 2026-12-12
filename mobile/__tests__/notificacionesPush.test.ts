// Archivo: mobile/__tests__/notificacionesPush.test.ts
import { waitFor } from '@testing-library/react-native';

jest.mock('expo-device', () => ({ __esModule: true, isDevice: true }));
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    executionEnvironment: 'standalone',
    expoGoConfig: null,
    expoConfig: { extra: { eas: { projectId: 'project-test' } } },
    easConfig: null,
  },
  ExecutionEnvironment: { StoreClient: 'storeClient' },
}));

jest.mock('../src/di/container', () => ({
  container: {
    viajesApi: {
      registrarTokenPush: jest.fn(),
      darDeBajaTokenPush: jest.fn(),
    },
    storage: {
      get: jest.fn(),
      set: jest.fn(),
      remove: jest.fn(),
    },
  },
}));

const notificaciones = require('expo-notifications');
const { container } = require('../src/di/container');
const {
  registrarTokenPush,
  registrarTokenPushSiAutorizado,
  darDeBajaTokenPush,
} = require('../src/presentation/utils/notificacionesPush');

function promesaDiferida<T>() {
  let resolver!: (valor: T) => void;
  const promesa = new Promise<T>(resolve => { resolver = resolve; });
  return { promesa, resolver };
}

describe('registro del token push', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    notificaciones.getPermissionsAsync.mockResolvedValue({ status: 'granted', granted: true });
    notificaciones.requestPermissionsAsync.mockResolvedValue({ status: 'granted', granted: true });
    notificaciones.getExpoPushTokenAsync.mockResolvedValue({ data: 'ExponentPushToken[test]' });
    container.viajesApi.registrarTokenPush.mockResolvedValue({ ok: true });
    container.viajesApi.darDeBajaTokenPush.mockResolvedValue({ ok: true });
    container.storage.get.mockResolvedValue('ExponentPushToken[test]');
    container.storage.set.mockResolvedValue(undefined);
    container.storage.remove.mockResolvedValue(undefined);
  });

  it('comparte una sola operación cuando dos flujos registran simultáneamente', async () => {
    const registro = promesaDiferida<{ ok: boolean }>();
    container.viajesApi.registrarTokenPush.mockReturnValue(registro.promesa);

    const primero = registrarTokenPush();
    await waitFor(() => {
      expect(container.viajesApi.registrarTokenPush).toHaveBeenCalledTimes(1);
    });
    const segundo = registrarTokenPush();

    expect(segundo).toBe(primero);

    registro.resolver({ ok: true });
    await Promise.all([primero, segundo]);

    expect(container.viajesApi.registrarTokenPush).toHaveBeenCalledTimes(1);
    expect(container.storage.set).toHaveBeenCalledWith(
      'push_token',
      'ExponentPushToken[test]',
    );
  });

  it('permite reintentar el registro después de un fallo del servidor', async () => {
    container.viajesApi.registrarTokenPush.mockRejectedValueOnce(new Error('Servidor no disponible'));

    await expect(registrarTokenPush()).rejects.toThrow('Servidor no disponible');
    await expect(registrarTokenPush()).resolves.toBeUndefined();

    expect(container.viajesApi.registrarTokenPush).toHaveBeenCalledTimes(2);
    expect(container.storage.set).toHaveBeenCalledTimes(1);
  });

  it('espera un registro en curso antes de dar de baja el dispositivo', async () => {
    const registro = promesaDiferida<{ ok: boolean }>();
    container.viajesApi.registrarTokenPush.mockReturnValue(registro.promesa);

    const alta = registrarTokenPush();
    await waitFor(() => {
      expect(container.viajesApi.registrarTokenPush).toHaveBeenCalledTimes(1);
    });
    const baja = darDeBajaTokenPush();

    expect(container.storage.get).not.toHaveBeenCalled();
    expect(container.viajesApi.darDeBajaTokenPush).not.toHaveBeenCalled();

    registro.resolver({ ok: true });
    await Promise.all([alta, baja]);

    expect(container.viajesApi.darDeBajaTokenPush).toHaveBeenCalledWith(
      'ExponentPushToken[test]',
    );
    expect(container.storage.remove).toHaveBeenCalledWith('push_token');
  });

  it('descarta un registro si la sesión deja de estar vigente durante la consulta de permisos', async () => {
    const permisos = promesaDiferida<{ status: string; granted: boolean }>();
    notificaciones.getPermissionsAsync.mockReturnValue(permisos.promesa);

    let vigente = true;
    const registro = registrarTokenPushSiAutorizado(() => vigente);
    vigente = false;
    permisos.resolver({ status: 'granted', granted: true });

    await registro;

    expect(container.viajesApi.registrarTokenPush).not.toHaveBeenCalled();
    expect(notificaciones.getExpoPushTokenAsync).not.toHaveBeenCalled();
    expect(container.storage.set).not.toHaveBeenCalled();
  });

  it('registra el token cuando la sesión sigue vigente y el permiso ya fue concedido', async () => {
    await registrarTokenPushSiAutorizado(() => true);

    expect(notificaciones.getExpoPushTokenAsync).toHaveBeenCalledWith({
      projectId: 'project-test',
    });
    expect(container.viajesApi.registrarTokenPush).toHaveBeenCalledWith(
      'ExponentPushToken[test]',
      'ios',
    );
  });

});
