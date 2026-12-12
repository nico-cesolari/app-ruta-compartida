// Archivo: mobile/src/modules/viajes/domain/FiltrosViaje.test.ts
import type { Ride } from './Ride';
import { FiltroFranjaHorario } from './FiltrosViaje';

function crearViaje(fechaSalidaISO: string): Ride {
  return {
    id: 'viaje-prueba',
    conductor: 'Conductor',
    origen: 'Villa María',
    destino: 'Córdoba',
    salida: '11:00',
    fechaSalidaISO,
    asientosLibres: 3,
    precio: 1000,
    aceptaPaquetes: false,
    valoracion: 5,
  };
}

describe('FiltroFranjaHorario', () => {
  it('interpreta la franja de mañana en hora argentina aunque el ISO esté en UTC', () => {
    expect(new FiltroFranjaHorario('manana').cumpleFiltro(
      crearViaje('2026-01-15T14:00:00.000Z'),
    )).toBe(true);
  });

  it('clasifica correctamente la tarde en Argentina', () => {
    const viaje = crearViaje('2026-01-15T16:00:00.000Z');
    expect(new FiltroFranjaHorario('tarde').cumpleFiltro(viaje)).toBe(true);
    expect(new FiltroFranjaHorario('manana').cumpleFiltro(viaje)).toBe(false);
  });

  it('clasifica la noche y el cruce de medianoche', () => {
    expect(new FiltroFranjaHorario('noche').cumpleFiltro(
      crearViaje('2026-01-15T23:30:00.000Z'),
    )).toBe(true);
    expect(new FiltroFranjaHorario('noche').cumpleFiltro(
      crearViaje('2026-01-15T06:00:00.000Z'),
    )).toBe(true);
  });

  it('rechaza fechas ausentes o inválidas', () => {
    expect(new FiltroFranjaHorario('manana').cumpleFiltro(crearViaje('fecha-invalida'))).toBe(false);
    expect(new FiltroFranjaHorario('manana').cumpleFiltro({
      ...crearViaje('2026-01-15T14:00:00.000Z'),
      fechaSalidaISO: undefined,
    })).toBe(false);
  });
});
