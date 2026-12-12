// Archivo: mobile/__tests__/FiltrosAvanzadosViaje.test.ts
import type { Ride } from '../src/modules/viajes';
import {
  FiltroAceptaMascotas,
  FiltroAceptaPaquetes,
  FiltroFranjaHorario,
  FiltroTipoVehiculo,
} from '../src/modules/viajes';

function viaje(parciales: Partial<Ride> = {}): Ride {
  return {
    id: 'viaje-1',
    conductor: 'Conductor',
    origen: 'Leones',
    destino: 'Córdoba',
    salida: 'mañana · 08:00',
    fechaSalidaISO: '2026-11-08T08:00:00-03:00',
    asientosLibres: 3,
    precio: 5000,
    aceptaPaquetes: false,
    valoracion: 5,
    ...parciales,
  };
}

describe('Filtros avanzados de viajes', () => {
  it('filtra por franja horaria local', () => {
    const filtro = new FiltroFranjaHorario('tarde');

    expect(filtro.cumpleFiltro(viaje({ fechaSalidaISO: '2026-11-08T16:00:00-03:00' }))).toBe(true);
    expect(filtro.cumpleFiltro(viaje({ fechaSalidaISO: '2026-11-08T08:00:00-03:00' }))).toBe(false);
    expect(filtro.cumpleFiltro(viaje({ fechaSalidaISO: undefined }))).toBe(false);
  });

  it('filtra por tipo de vehículo publicado', () => {
    const filtro = new FiltroTipoVehiculo('trafic');

    expect(filtro.cumpleFiltro(viaje({ tipoVehiculo: 'trafic' }))).toBe(true);
    expect(filtro.cumpleFiltro(viaje({ tipoVehiculo: 'auto' }))).toBe(false);
    expect(filtro.cumpleFiltro(viaje({ tipoVehiculo: null }))).toBe(false);
  });

  it('requiere aceptación explícita para mascotas y paquetes', () => {
    expect(new FiltroAceptaMascotas().cumpleFiltro(viaje({ aceptaMascotas: true }))).toBe(true);
    expect(new FiltroAceptaMascotas().cumpleFiltro(viaje({ aceptaMascotas: undefined }))).toBe(false);
    expect(new FiltroAceptaPaquetes().cumpleFiltro(viaje({ aceptaPaquetes: true }))).toBe(true);
    expect(new FiltroAceptaPaquetes().cumpleFiltro(viaje({ aceptaPaquetes: false }))).toBe(false);
  });
});
