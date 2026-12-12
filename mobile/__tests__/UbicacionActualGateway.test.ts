// Archivo: mobile/__tests__/UbicacionActualGateway.test.ts
import * as Location from 'expo-location';
import { mensajeUbicacionLegible, obtenerUbicacionActual } from '../src/modules/viajes';

jest.mock('expo-location', () => ({
  Accuracy: { High: 4, Balanced: 3 },
  getLastKnownPositionAsync: jest.fn().mockResolvedValue(null),
  getCurrentPositionAsync: jest.fn(),
}));

const posicion = (timestamp = Date.now()) => ({
  timestamp,
  coords: { latitude: -32.41, longitude: -63.24 },
}) as unknown as Location.LocationObject;

describe('UbicacionActualGateway', () => {
  const obtenerPosicion = Location.getCurrentPositionAsync as jest.Mock;
  const obtenerUltimaPosicion = Location.getLastKnownPositionAsync as jest.Mock;
  const fetchOriginal = globalThis.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    obtenerUltimaPosicion.mockResolvedValue(null);
    globalThis.fetch = jest.fn();
  });

  afterAll(() => {
    globalThis.fetch = fetchOriginal;
  });

  it('rechaza una posición obsoleta antes de geocodificar', async () => {
    obtenerPosicion.mockResolvedValue(posicion(Date.now() - 180_000));

    await expect(obtenerUbicacionActual({ forzarActualizacion: true })).rejects.toThrow('La ubicación recibida está desactualizada');
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('conserva coordenadas aunque falle la geocodificación inversa', async () => {
    obtenerPosicion.mockResolvedValue(posicion());
    (globalThis.fetch as jest.Mock).mockRejectedValue(new Error('Sin conexión'));

    await expect(obtenerUbicacionActual({ forzarActualizacion: true })).resolves.toMatchObject({
      latitud: -32.41,
      longitud: -63.24,
      localidad: null,
    });
  });

  it('convierte una respuesta GeoRef en una localidad reutilizable', async () => {
    obtenerPosicion.mockResolvedValue(posicion());
    (globalThis.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({
        ubicacion: {
          localidad_nombre: 'Villa María',
          provincia_nombre: 'Córdoba',
          localidad: { id: '14098010' },
        },
      }),
    });

    await expect(obtenerUbicacionActual({ forzarActualizacion: true })).resolves.toMatchObject({
      localidad: {
        id: '14098010',
        nombre: 'Villa María',
        provincia: 'Córdoba',
        etiqueta: 'Villa María, Córdoba',
      },
    });
  });

  it('reutiliza la localidad precargada durante la ventana de caché', async () => {
    obtenerPosicion.mockResolvedValue(posicion());
    (globalThis.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({
        ubicacion: {
          localidad_nombre: 'Villa María',
          provincia_nombre: 'Córdoba',
          localidad: { id: '14098010' },
        },
      }),
    });

    const primera = await obtenerUbicacionActual({ forzarActualizacion: true });
    const segunda = await obtenerUbicacionActual();

    expect(segunda).toEqual(primera);
    expect(obtenerPosicion).toHaveBeenCalledTimes(1);
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  });

  it('prioriza una última posición reciente para evitar activar el GPS', async () => {
    obtenerUltimaPosicion.mockResolvedValue(posicion());
    (globalThis.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({
        ubicacion: {
          localidad_nombre: 'Villa María',
          provincia_nombre: 'Córdoba',
          localidad: { id: '14098010' },
        },
      }),
    });

    await obtenerUbicacionActual({ forzarActualizacion: true });

    expect(obtenerUltimaPosicion).toHaveBeenCalledWith({
      maxAge: 60_000,
      requiredAccuracy: 1_500,
    });
    expect(obtenerPosicion).not.toHaveBeenCalled();
  });

  it('traduce errores comunes de ubicación a mensajes accionables', () => {
    expect(mensajeUbicacionLegible({ code: 1, message: 'denied' })).toContain('Necesitamos permiso');
    expect(mensajeUbicacionLegible({ code: 3, message: 'timeout' })).toContain('tardó demasiado');
    expect(mensajeUbicacionLegible({ code: 2, message: 'GPS unavailable' })).toContain('No pudimos obtener tu ubicación');
  });
});
