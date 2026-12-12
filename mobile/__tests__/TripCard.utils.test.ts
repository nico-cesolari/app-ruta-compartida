// Archivo: mobile/__tests__/TripCard.utils.test.ts
import type { Ride } from '../src/modules/viajes';
import { formatearDuracion } from '../src/core/utils/formato';
import {
  duracionLegible,
  fechaMetadata,
  horaLlegadaEstimada,
  debeMostrarProvinciaEnRuta,
  iconoEventoSeleccionado,
  minutosParaSalida,
  quitarDatosDePrueba,
  resumenAsientos,
  separarLugar,
} from '../src/modules/viajes/presentation/TripCard.utils';

function crearViaje(fechaSalidaISO?: string): Ride {
  return {
    id: 'viaje-1',
    conductor: 'Conductor',
    origen: 'Córdoba',
    destino: 'Rosario',
    salida: 'Mañana · 10:20',
    fechaSalidaISO,
    asientosLibres: 2,
    precio: 1000,
    aceptaPaquetes: false,
    valoracion: 4.8,
  };
}

describe('utilidades de TripCard', () => {
  it('comparte el formato de duración entre tarjetas y detalle', () => {
    expect(formatearDuracion(95)).toBe('1 h 35 min');
    expect(formatearDuracion(60)).toBe('1 h');
    expect(formatearDuracion(0)).toBe('1 min');
    expect(formatearDuracion(Number.NaN)).toBe('1 min');
  });
  it('elimina etiquetas demo y separa localidad sin inventar provincia', () => {
    expect(quitarDatosDePrueba('Córdoba, Córdoba · demo')).toBe('Córdoba, Córdoba');
    expect(separarLugar('Villa María, Córdoba, Argentina')).toEqual({
      ciudad: 'Villa María',
      provincia: 'Córdoba',
    });
    expect(separarLugar('Rosario, Argentina')).toEqual({
      ciudad: 'Rosario',
      provincia: '',
    });
    expect(separarLugar(null)).toEqual({
      ciudad: 'Localidad a confirmar',
      provincia: '',
    });
  });

  it('usa el horario recibido si la fecha ISO no es válida', () => {
    expect(fechaMetadata(crearViaje()).includes('10:20')).toBe(true);
    expect(fechaMetadata(crearViaje('fecha-invalida'))).toBe('Mañana · 10:20');
  });

  it('estima la llegada cuando existe duración y mantiene la referencia del día de salida', () => {
    expect(horaLlegadaEstimada({
      ...crearViaje('2026-01-15T02:30:00.000Z'),
      duracionMinutos: 90,
    })).toBe('Mañana · 01:00');
  });

  it('no inventa una llegada cuando falta duración o fecha ISO', () => {
    expect(horaLlegadaEstimada(crearViaje())).toBeNull();
    expect(horaLlegadaEstimada({ ...crearViaje('fecha-invalida'), duracionMinutos: 60 })).toBeNull();
  });

  it('muestra la provincia solo cuando aporta contexto a la ruta', () => {
    expect(debeMostrarProvinciaEnRuta('Córdoba', 'Cordoba')).toBe(false);
    expect(debeMostrarProvinciaEnRuta('Córdoba', 'Santa Fe')).toBe(true);
    expect(debeMostrarProvinciaEnRuta('Córdoba', '')).toBe(true);
    expect(debeMostrarProvinciaEnRuta('', 'Santa Fe')).toBe(false);
  });

  it('formatea la duración y la disponibilidad con singular y plural', () => {
    expect(duracionLegible(95)).toBe('1 h 35 min');
    expect(duracionLegible(120)).toBe('2 h');
    expect(duracionLegible(0)).toBe('1 min');
    expect(resumenAsientos(0)).toBe('Sin lugares disponibles');
    expect(resumenAsientos(1)).toBe('Queda 1 lugar');
    expect(resumenAsientos(3)).toBe('Quedan 3 lugares');
  });

  it('distingue minutos positivos, salida vencida y fechas ausentes', () => {
    const salida = crearViaje('2026-11-07T12:00:00.000Z');

    expect(minutosParaSalida(salida, Date.parse('2026-11-07T11:30:00.000Z'))).toBe(30);
    expect(minutosParaSalida(salida, Date.parse('2026-11-07T12:00:20.000Z'))).toBe(-1);
    expect(minutosParaSalida(crearViaje(), Date.now())).toBeNull();
  });

  it('elige el ícono del evento a partir de su nombre o metadata', () => {
    expect(iconoEventoSeleccionado(null, 'Festival de música')).toBe('music');
    expect(iconoEventoSeleccionado('trophy', 'Evento')).toBe('activity');
    expect(iconoEventoSeleccionado(null, 'Cosecha')).toBe('sun');
    expect(iconoEventoSeleccionado(null, 'Evento')).toBe('calendar');
  });
});
