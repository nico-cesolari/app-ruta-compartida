// Archivo: mobile/__tests__/ReservaConfirmada.utils.test.ts
import type { Ride } from '../src/domain/entities/Ride';
import type { SolicitudCreada } from '../src/modules/reservas';
import { prepararDatosResumenReservaConfirmada, revisarRuta } from '../src/presentation/utils/ReservaConfirmada.utils';

function crearViaje(overrides: Partial<Ride> = {}): Ride {
  return {
    id: 'viaje-1',
    conductorId: 'conductor-1',
    conductor: 'Ana',
    origen: 'Córdoba',
    destino: 'Rosario',
    salida: 'Mañana · 10:30',
    fechaSalidaISO: '2026-11-08T13:30:00.000Z',
    asientosLibres: 3,
    precio: 12000,
    aceptaPaquetes: false,
    valoracion: 4.9,
    vehiculoMarcaModelo: 'Toyota Corolla',
    vehiculoColor: 'Gris',
    conductorViajes: 12,
    duracionMinutos: 95,
    puntoEncuentro: 'Terminal',
    ...overrides,
  };
}

describe('resumen de reserva confirmada', () => {
  it('normaliza datos del viaje y presenta duración y conductor', () => {
    const resumen = prepararDatosResumenReservaConfirmada(crearViaje(), 2);

    expect(resumen.fechaSalida).toBe('2026-11-08T13:30:00.000Z');
    expect(resumen.nombreConductor).toBe('Ana');
    expect(resumen.subtituloConductor).toBe('Toyota Corolla Gris · 12 viajes');
    expect(resumen.puntoEncuentro).toBe('Terminal');
    expect(resumen.duracion).toBe('1 h 35 min');
    expect(resumen.puntoYDuracion).toBe('Terminal · 1 h 35 min');
    expect(resumen.cantidadFinal).toBe(2);
    expect(resumen.total).toBe(24000);
  });

  it('prioriza los importes y la fecha confirmados de la solicitud', () => {
    const solicitud = {
      id: 'solicitud-1',
      estado: 'pendiente',
      cantidad_asientos: 3,
      fecha_salida: '2026-11-09T15:00:00.000Z',
      precio_por_asiento: 15000,
      punto_encuentro: 'Plaza principal',
    } as SolicitudCreada;

    const resumen = prepararDatosResumenReservaConfirmada(
      crearViaje({ precio: 10000 }),
      1,
      solicitud,
    );

    expect(resumen.fechaSalida).toBe('2026-11-09T15:00:00.000Z');
    expect(resumen.cantidadFinal).toBe(3);
    expect(resumen.total).toBe(45000);
    expect(resumen.puntoYDuracion).toBe('Plaza principal · 1 h 35 min');
  });

  it('usa textos de respaldo y evita duraciones negativas o vacías', () => {
    const resumen = prepararDatosResumenReservaConfirmada(
      crearViaje({
        conductor: '',
        vehiculoMarcaModelo: null,
        vehiculoColor: null,
        conductorViajes: undefined,
        duracionMinutos: 0,
        puntoEncuentro: null,
      }),
      1,
    );

    expect(resumen.nombreConductor).toBe('Conductor');
    expect(resumen.subtituloConductor).toBe('');
    expect(resumen.puntoEncuentro).toBe('Punto de encuentro a coordinar');
    expect(resumen.duracion).toBe('');
    expect(resumen.puntoYDuracion).toBe('Punto de encuentro a coordinar');
    expect(resumen.total).toBe(12000);
  });

  it('sustituye rutas vacías por el texto de respaldo', () => {
    expect(revisarRuta('')).toBe('Sin especificar');
    expect(revisarRuta('   ')).toBe('Sin especificar');
    expect(revisarRuta('Córdoba')).toBe('Córdoba');
  });
});
