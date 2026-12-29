// Archivo: mobile/src/core/location/SeguimientoViajeTask.test.ts
import * as Location from 'expo-location';
import {
  activarSeguimientoUbicacionFondo,
  detenerSeguimientoUbicacionFondo,
  prepararSeguimientoUbicacionFondo,
  TAREA_UBICACION_VIAJE,
} from './SeguimientoViajeTask';

jest.mock('expo-location', () => ({
  hasStartedLocationUpdatesAsync: jest.fn(),
  stopLocationUpdatesAsync: jest.fn(),
  startLocationUpdatesAsync: jest.fn(),
  getBackgroundPermissionsAsync: jest.fn(),
  requestBackgroundPermissionsAsync: jest.fn(),
}));

jest.mock('expo-task-manager', () => ({ defineTask: jest.fn() }));

describe('SeguimientoViajeTask: cierre seguro del GPS', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (Location.hasStartedLocationUpdatesAsync as jest.Mock).mockResolvedValue(false);
    (Location.stopLocationUpdatesAsync as jest.Mock).mockResolvedValue(undefined);
  });

  it('no solicita ni consulta permisos de ubicación en segundo plano', async () => {
    await expect(prepararSeguimientoUbicacionFondo('viaje-1')).resolves.toBe('solo-primer-plano');

    expect(Location.getBackgroundPermissionsAsync).not.toHaveBeenCalled();
    expect(Location.requestBackgroundPermissionsAsync).not.toHaveBeenCalled();
  });

  it('no puede iniciar una tarea GPS en segundo plano', async () => {
    await activarSeguimientoUbicacionFondo('viaje-1');

    expect(Location.startLocationUpdatesAsync).not.toHaveBeenCalled();
    expect(Location.requestBackgroundPermissionsAsync).not.toHaveBeenCalled();
  });

  it('detiene un servicio heredado si todavía está activo', async () => {
    (Location.hasStartedLocationUpdatesAsync as jest.Mock).mockResolvedValue(true);

    await expect(detenerSeguimientoUbicacionFondo('viaje-1')).resolves.toBeUndefined();

    expect(Location.stopLocationUpdatesAsync).toHaveBeenCalledWith(TAREA_UBICACION_VIAJE);
  });
});
