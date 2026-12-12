// Archivo: mobile/src/modules/viajes/application/CombinarViajesPorPasajeros.test.ts
import type { Ride } from '../domain/Ride';
import { buscarCombinacionViajesPasajeros } from './CombinarViajesPorPasajeros';

function crearViaje(
  id: string,
  asientosLibres: number,
  minutos: number,
  conductorId: string,
  destino = 'Córdoba',
): Ride {
  const salida = new Date(Date.now() + 86_400_000 + minutos * 60_000).toISOString();
  return {
    id,
    conductor: conductorId,
    conductorId,
    origen: 'Villa María',
    destino,
    salida,
    fechaSalidaISO: salida,
    asientosLibres,
    precio: 2000,
    aceptaPaquetes: false,
    valoracion: 4.8,
  };
}

describe('buscarCombinacionViajesPasajeros', () => {
  it('reparte tres pasajeros en un auto de dos plazas y otro de una plaza', () => {
    const resultado = buscarCombinacionViajesPasajeros([
      crearViaje('auto-2', 2, 0, 'conductora-1'),
      crearViaje('auto-1', 1, 25, 'conductor-2'),
    ], 3);

    expect(resultado?.asignaciones.map(item => [
      item.viaje.id, item.cantidadPasajeros,
    ])).toEqual([['auto-2', 2], ['auto-1', 1]]);
    expect(resultado?.minutosEntreSalidas).toBe(25);
  });

  it('no ofrece una combinación si ya existe un único auto para todo el grupo', () => {
    expect(buscarCombinacionViajesPasajeros([
      crearViaje('auto-completo', 3, 0, 'conductor-1'),
      crearViaje('auto-extra', 1, 15, 'conductor-2'),
    ], 3)).toBeNull();
  });

  it('encuentra una combinación posterior aunque haya muchos viajes anteriores', () => {
    const viajes = Array.from({ length: 55 }, (_, indice) =>
      crearViaje(
        'viaje-anterior-' + indice,
        1,
        indice * 2,
        'conductor-anterior-' + indice,
      )
    );
    viajes.push(
      crearViaje('auto-2-tarde', 2, 120, 'conductora-tarde'),
      crearViaje('auto-1-tarde', 1, 145, 'conductor-tarde-2'),
    );

    const resultado = buscarCombinacionViajesPasajeros(viajes, 3);
    expect(resultado?.asignaciones.map(item => item.viaje.id)).toEqual([
      'auto-2-tarde',
      'auto-1-tarde',
    ]);
  });

  it('no combina rutas distintas ni viajes del mismo conductor', () => {
    expect(buscarCombinacionViajesPasajeros([
      crearViaje('auto-2', 2, 0, 'conductor-1'),
      crearViaje('mismo-conductor', 1, 20, 'conductor-1'),
      crearViaje('otra-ruta', 1, 25, 'conductor-2', 'Río Cuarto'),
    ], 3)).toBeNull();
  });

  it('no combina viajes de días distintos', () => {
    const viajeOtroDia = {
      ...crearViaje('auto-1', 1, 10, 'conductor-2'),
      fechaSalidaISO: new Date(Date.now() + 2 * 86_400_000).toISOString(),
    };
    expect(buscarCombinacionViajesPasajeros([
      crearViaje('auto-2', 2, 0, 'conductor-1'),
      viajeOtroDia,
    ], 3)).toBeNull();
  });

  it('no propone horarios separados por más de noventa minutos', () => {
    expect(buscarCombinacionViajesPasajeros([
      crearViaje('auto-2', 2, 0, 'conductor-1'),
      crearViaje('auto-1', 1, 95, 'conductor-2'),
    ], 3)).toBeNull();
  });
});
