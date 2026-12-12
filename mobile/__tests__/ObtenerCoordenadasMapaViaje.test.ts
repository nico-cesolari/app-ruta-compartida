// Archivo: mobile/__tests__/ObtenerCoordenadasMapaViaje.test.ts
import type { Ride } from '../src/modules/viajes';
import { obtenerCoordenadasMapaViaje } from '../src/modules/viajes/application/ObtenerCoordenadasMapaViaje';

function viaje(cambios: Partial<Ride> = {}): Ride {
  return {
    id: 'viaje-1',
    conductor: 'Conductor',
    origen: 'Villa María, Córdoba',
    destino: 'Córdoba, Córdoba',
    salida: 'Mañana',
    asientosLibres: 3,
    precio: 5000,
    aceptaPaquetes: false,
    valoracion: 5,
    ...cambios,
  };
}

describe('obtenerCoordenadasMapaViaje', () => {
  it('prioriza las coordenadas exactas publicadas para el origen', () => {
    expect(obtenerCoordenadasMapaViaje(viaje({
      origenLatitud: -32.41,
      origenLongitud: -63.24,
    }))).toEqual({
      latitud: -32.41,
      longitud: -63.24,
      aproximada: false,
    });
  });

  it('usa el centro urbano de una ciudad frecuente para viajes anteriores sin coordenadas', () => {
    expect(obtenerCoordenadasMapaViaje(viaje({
      origenLatitud: null,
      origenLongitud: null,
    }))).toEqual({
      latitud: -32.40751,
      longitud: -63.24016,
      aproximada: true,
    });
  });

  it('usa la ubicación del evento cuando el origen es un evento conocido por su localidad', () => {
    expect(obtenerCoordenadasMapaViaje(viaje({
      origenTipo: 'evento',
      origen: 'Festival',
      origenEventoUbicacion: 'Leones, Córdoba',
    }))).toEqual({
      latitud: -32.66174,
      longitud: -62.29678,
      aproximada: true,
    });
  });

  it('no inventa coordenadas para localidades desconocidas', () => {
    expect(obtenerCoordenadasMapaViaje(viaje({
      origen: 'Localidad sin georreferencia',
      origenLatitud: null,
      origenLongitud: null,
    }))).toBeNull();
  });
});
