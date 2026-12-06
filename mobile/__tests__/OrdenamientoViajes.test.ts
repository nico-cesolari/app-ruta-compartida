/**
 * Archivo: mobile/__tests__/OrdenamientoViajes.test.ts
 * Responsabilidad: Verifica el comportamiento de «ordenamiento viajes.test».
 * Diseño de sistemas: Test Pyramid / Arrange-Act-Assert.
 * Principio SOLID: SRP: un escenario observable por prueba.
 * @ruta-compartida-doc:v1:start
 * Diseño: Prueba unitaria de comportamiento para las estrategias de ordenamiento.
 * Diseño: Verifica contrato observable (orden y estabilidad de criterios), no detalles internos de implementación.
 * Diseño: Enfoque de diseño: pruebas como red de regresión que permite extender Strategy con menor riesgo.
 * @ruta-compartida-doc:v1:end
 */
import type { Ride } from '../src/domain/entities/Ride';
import { ordenarViajes } from '../src/domain/services/strategies/OrdenamientoViajes';

function crearViaje(id: string, salida: string, precio: number, valoracion: number): Ride {
  return {
    id,
    conductor: 'Conductor de prueba',
    origen: 'Villa María',
    destino: 'Córdoba',
    salida,
    fechaSalidaISO: salida,
    asientosLibres: 2,
    precio,
    aceptaPaquetes: false,
    valoracion,
  };
}

describe('ordenarViajes (Strategy)', () => {
  const viajes = [
    crearViaje('tarde', '2026-11-01T18:00:00-03:00', 3000, 4.7),
    crearViaje('barato', '2026-11-02T10:00:00-03:00', 1500, 4.2),
    crearViaje('mejor-valorado', '2026-11-03T10:00:00-03:00', 2500, 5),
  ];

  it('ordena por salida sin mutar la lista de entrada', () => {
    const original = viajes.map(viaje => viaje.id);
    expect(ordenarViajes(viajes).map(viaje => viaje.id)).toEqual(['tarde', 'barato', 'mejor-valorado']);
    expect(viajes.map(viaje => viaje.id)).toEqual(original);
  });

  it('permite cambiar la estrategia a precio ascendente', () => {
    expect(ordenarViajes(viajes, 'precio').map(viaje => viaje.id))
      .toEqual(['barato', 'mejor-valorado', 'tarde']);
  });

  it('ordena la valoración de mayor a menor', () => {
    expect(ordenarViajes(viajes, 'valoracion').map(viaje => viaje.id))
      .toEqual(['mejor-valorado', 'tarde', 'barato']);
  });
});
