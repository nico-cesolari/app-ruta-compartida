// Archivo: mobile/src/core/location/ChatLocationTask.test.ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import {
  detenerTodosLosSeguimientosChat,
  iniciarSeguimientoUbicacionChat,
} from './ChatLocationTask';
import { leerTokenSesionSeguro } from '../storage/SecureTokenStorage';

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { executionEnvironment: 'standalone' },
  ExecutionEnvironment: { StoreClient: 'storeClient' },
}));

jest.mock('../storage/SecureTokenStorage', () => ({
  leerTokenSesionSeguro: jest.fn(),
}));

const CLAVE_SESIONES = 'ruta_compartida:chat_live_sessions';
const NOMBRE_TAREA = 'ruta-compartida-chat-live-location';

const storage = AsyncStorage as unknown as {
  getItem: jest.Mock;
  setItem: jest.Mock;
  removeItem: jest.Mock;
  clear: jest.Mock;
};

const location = Location as unknown as {
  hasStartedLocationUpdatesAsync: jest.Mock;
  stopLocationUpdatesAsync: jest.Mock;
  watchPositionAsync: jest.Mock;
  startLocationUpdatesAsync: jest.Mock;
};

const leerToken = leerTokenSesionSeguro as jest.MockedFunction<typeof leerTokenSesionSeguro>;
const defineTask = TaskManager.defineTask as jest.Mock;
type HandlerTareaUbicacion = (argumento: {
  data?: { locations?: Array<{ coords: { latitude: number; longitude: number } }> };
  error?: Error | null;
}) => Promise<void>;

// Capturamos el handler al importar el módulo. clearAllMocks() limpia los
// registros del mock, pero no debe borrar la función que ejecutamos en las pruebas.
const handlerRegistrado = defineTask.mock.calls.find(
  ([nombre]) => nombre === NOMBRE_TAREA,
)?.[1] as HandlerTareaUbicacion | undefined;

function obtenerHandlerTarea(): HandlerTareaUbicacion {
  if (!handlerRegistrado) throw new Error('La tarea de ubicación no quedó registrada.');
  return handlerRegistrado;
}

describe('ChatLocationTask: cierre seguro de ubicación', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await storage.clear();
    location.hasStartedLocationUpdatesAsync = jest.fn(async () => true);
    location.stopLocationUpdatesAsync = jest.fn(async () => undefined);
    location.watchPositionAsync = jest.fn(async () => ({ remove: jest.fn() }));
    location.startLocationUpdatesAsync = jest.fn(async () => undefined);
  });

  it('detiene el GPS y elimina sesiones cuando no hay token disponible', async () => {
    const handler = obtenerHandlerTarea();
    leerToken.mockResolvedValue(null);
    storage.getItem.mockResolvedValue(JSON.stringify([{
      sessionId: 'sesion-activa',
      conversationId: 'conversacion-1',
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    }]));

    await handler({
      data: { locations: [{ coords: { latitude: -32.4, longitude: -63.2 } }] },
      error: null,
    });

    expect(storage.removeItem).toHaveBeenCalledWith(CLAVE_SESIONES);
    expect(location.stopLocationUpdatesAsync).toHaveBeenCalledWith(NOMBRE_TAREA);
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('no reactiva el GPS si el cierre de sesión ocurre mientras se crea el watcher', async () => {
    let resolverWatcher: ((suscripcion: { remove: jest.Mock }) => void) | undefined;
    location.watchPositionAsync.mockImplementation(() => new Promise(resolve => {
      resolverWatcher = resolve;
    }));
    leerToken.mockResolvedValue('token-de-prueba');
    jest.spyOn(global, 'fetch').mockResolvedValue({ status: 204 } as Response);

    const inicio = iniciarSeguimientoUbicacionChat({
      sessionId: 'sesion-en-curso',
      conversationId: 'viaje-1',
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    });

    for (let intento = 0; intento < 12 && !resolverWatcher; intento += 1) {
      await Promise.resolve();
    }
    expect(location.watchPositionAsync).toHaveBeenCalledTimes(1);
    expect(resolverWatcher).toBeDefined();

    const cierre = detenerTodosLosSeguimientosChat();
    resolverWatcher?.({ remove: jest.fn() });

    await expect(Promise.all([inicio, cierre])).resolves.toEqual([
      'solo-primer-plano',
      undefined,
    ]);

    expect(location.startLocationUpdatesAsync).not.toHaveBeenCalled();
    expect(storage.removeItem).toHaveBeenCalledWith(CLAVE_SESIONES);
    jest.restoreAllMocks();
  });

  it('no propaga fallos transitorios al persistir la siguiente ubicación', async () => {
    leerToken.mockResolvedValue('token-de-prueba');
    storage.getItem.mockResolvedValue(JSON.stringify([{
      sessionId: 'sesion-activa',
      conversationId: 'viaje-1',
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    }]));
    storage.setItem.mockRejectedValue(new Error('AsyncStorage temporalmente no disponible'));
    jest.spyOn(global, 'fetch').mockResolvedValue({ status: 204 } as Response);

    await expect(obtenerHandlerTarea()({
      data: { locations: [{ coords: { latitude: -32.4, longitude: -63.2 } }] },
      error: null,
    })).resolves.toBeUndefined();
  });

  it('detiene los servicios locales al cerrar sesión aunque SecureStore falle', async () => {
    leerToken.mockRejectedValue(new Error('Keychain no disponible'));
    storage.getItem.mockResolvedValue(JSON.stringify([{
      sessionId: 'sesion-activa',
      conversationId: 'conversacion-1',
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
    }]));

    await expect(detenerTodosLosSeguimientosChat()).resolves.toBeUndefined();

    expect(storage.removeItem).toHaveBeenCalledWith(CLAVE_SESIONES);
    expect(location.stopLocationUpdatesAsync).toHaveBeenCalledWith(NOMBRE_TAREA);
  });

  it('apaga el servicio incluso si falla el borrado del estado persistido', async () => {
    leerToken.mockResolvedValue(null);
    storage.removeItem.mockRejectedValue(new Error('Almacenamiento no disponible'));

    await expect(detenerTodosLosSeguimientosChat()).resolves.toBeUndefined();

    expect(location.stopLocationUpdatesAsync).toHaveBeenCalledWith(NOMBRE_TAREA);
  });
});
