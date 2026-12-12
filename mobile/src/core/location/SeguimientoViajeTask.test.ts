// Archivo: mobile/src/core/location/SeguimientoViajeTask.test.ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import {
  detenerSeguimientoUbicacionFondo,
  TAREA_UBICACION_VIAJE,
} from './SeguimientoViajeTask';
import { leerTokenSesionSeguro } from '../storage/SecureTokenStorage';

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { executionEnvironment: 'standalone', expoConfig: undefined },
  ExecutionEnvironment: { StoreClient: 'storeClient' },
}));

jest.mock('../storage/SecureTokenStorage', () => ({
  leerTokenSesionSeguro: jest.fn(),
}));

const CLAVE_VIAJE_ACTIVO = 'ruta_compartida:seguimiento_viaje_activo';

const storage = AsyncStorage as unknown as {
  getItem: jest.Mock;
  setItem: jest.Mock;
  removeItem: jest.Mock;
  clear: jest.Mock;
};
const location = Location as unknown as {
  hasStartedLocationUpdatesAsync: jest.Mock;
  stopLocationUpdatesAsync: jest.Mock;
};
const leerToken = leerTokenSesionSeguro as jest.MockedFunction<typeof leerTokenSesionSeguro>;
const defineTask = TaskManager.defineTask as jest.Mock;
type HandlerTareaViaje = (argumento: {
  data?: { locations?: Array<{ coords: { latitude: number; longitude: number } }> };
  error?: Error | null;
}) => Promise<void>;
const handlerRegistrado = defineTask.mock.calls.find(
  ([nombre]) => nombre === TAREA_UBICACION_VIAJE,
)?.[1] as HandlerTareaViaje | undefined;

function obtenerHandlerTarea(): HandlerTareaViaje {
  if (!handlerRegistrado) throw new Error('La tarea GPS del viaje no quedó registrada.');
  return handlerRegistrado;
}

describe('SeguimientoViajeTask: cierre seguro del GPS', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    await storage.clear();
    location.hasStartedLocationUpdatesAsync = jest.fn(async () => true);
    location.stopLocationUpdatesAsync = jest.fn(async () => undefined);
  });

  it('detiene el servicio cuando SecureStore no entrega un token', async () => {
    leerToken.mockRejectedValue(new Error('Keystore no disponible'));
    storage.getItem.mockResolvedValue(JSON.stringify({ viajeId: 'viaje-1' }));

    await obtenerHandlerTarea()({
      data: { locations: [{ coords: { latitude: -32.4, longitude: -63.2 } }] },
      error: null,
    });

    expect(storage.removeItem).toHaveBeenCalledWith(CLAVE_VIAJE_ACTIVO);
    expect(location.stopLocationUpdatesAsync).toHaveBeenCalledWith(TAREA_UBICACION_VIAJE);
  });

  it('detiene el servicio aunque no se pueda borrar el estado persistido', async () => {
    storage.getItem.mockResolvedValue(JSON.stringify({ viajeId: 'viaje-1' }));
    storage.removeItem.mockRejectedValue(new Error('SQLite no disponible'));

    await expect(detenerSeguimientoUbicacionFondo('viaje-1')).resolves.toBeUndefined();

    expect(location.stopLocationUpdatesAsync).toHaveBeenCalledWith(TAREA_UBICACION_VIAJE);
  });

  it('no detiene el servicio de otro viaje cuando el identificador persistido es distinto', async () => {
    storage.getItem.mockResolvedValue(JSON.stringify({ viajeId: 'viaje-2' }));

    await expect(detenerSeguimientoUbicacionFondo('viaje-1')).resolves.toBeUndefined();

    expect(storage.removeItem).not.toHaveBeenCalled();
    expect(location.stopLocationUpdatesAsync).not.toHaveBeenCalled();
  });
});
