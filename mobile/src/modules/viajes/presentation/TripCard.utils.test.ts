// Archivo: mobile/src/modules/viajes/presentation/TripCard.utils.test.ts
import type { Ride } from '../domain/Ride';
import { debeMostrarProvinciaEnRuta, fechaMetadata, horaLlegadaEstimada, minutosParaSalida, normalizarAsientosDisponibles, quitarDatosDePrueba, resumenAsientos, separarLugar,
  textoSalePronto,
  etiquetaLugaresLibres,
} from './TripCard.utils';

function crearViaje(fechaSalidaISO?: string): Ride {
  return {
    id: 'viaje-prueba',
    conductor: 'Conductor',
    origen: 'Villa María, Córdoba',
    destino: 'Rosario, Santa Fe',
    salida: '23:30',
    fechaSalidaISO,
    asientosLibres: 2,
    precio: 1000,
    aceptaPaquetes: false,
    valoracion: 5,
  };
}

describe('utilidades de tarjetas de viaje', () => {
  it('muestra fechas y horarios con el formato argentino unificado de 24 horas', () => {
    const texto = fechaMetadata(crearViaje('2026-01-15T02:30:00.000Z'));
    expect(texto).toBe('Mié 14 ene · 23:30');
  });

  it('estima la llegada solo cuando la fecha y duración son válidas', () => {
    expect(horaLlegadaEstimada({ ...crearViaje('2026-01-15T02:30:00.000Z'), duracionMinutos: 90 })).toBe('Mañana · 01:00');
    expect(horaLlegadaEstimada(crearViaje())).toBeNull();
  });

  it('omite provincias repetidas y conserva las que distinguen extremos', () => {
    expect(debeMostrarProvinciaEnRuta('Córdoba', 'Cordoba')).toBe(false);
    expect(debeMostrarProvinciaEnRuta('Córdoba', 'Santa Fe')).toBe(true);
    expect(debeMostrarProvinciaEnRuta('Córdoba', '')).toBe(true);
    expect(debeMostrarProvinciaEnRuta('', 'Santa Fe')).toBe(false);
  });

  it('usa el horario recibido cuando la fecha ISO no es válida', () => {
    expect(fechaMetadata(crearViaje('invalida'))).toBe('23:30');
  });

  it('considera no reservable una salida que ya ocurrió, incluso hace pocos segundos', () => {
    const ahora = Date.parse('2026-01-15T12:00:20.000Z');
    expect(minutosParaSalida(crearViaje('2026-01-15T12:00:00.000Z'), ahora)).toBe(-1);
  });

  it('normaliza disponibilidades inválidas sin ofrecer reservas inexistentes', () => {
    expect(normalizarAsientosDisponibles(Number.NaN)).toBe(0);
    expect(normalizarAsientosDisponibles(Number.POSITIVE_INFINITY)).toBe(0);
    expect(normalizarAsientosDisponibles(-2)).toBe(0);
    expect(normalizarAsientosDisponibles(2.9)).toBe(2);
    expect(resumenAsientos(Number.NaN)).toBe('Sin lugares disponibles');
    expect(resumenAsientos(-1)).toBe('Sin lugares disponibles');
    expect(resumenAsientos(1.8)).toBe('Queda 1 lugar');
  });

  it('normaliza marcadores demo sin modificar el nombre de la localidad', () => {
    expect(quitarDatosDePrueba('  Villa María · DEMO  ')).toBe('Villa María');
    expect(separarLugar('Villa María, Córdoba, Argentina')).toEqual({
      ciudad: 'Villa María',
      provincia: 'Córdoba',
    });
  });
});

describe('textos de la tarjeta compacta', () => {
  it('informa cuánto falta para salir', () => {
    expect(textoSalePronto(45)).toContain('Sale en ');
    expect(textoSalePronto(0)).toBe('Sale pronto');
  });

  it('destaca el último lugar', () => {
    expect(etiquetaLugaresLibres(0)).toBe('Sin lugares disponibles');
    expect(etiquetaLugaresLibres(1)).toBe('¡Último lugar!');
    expect(etiquetaLugaresLibres(3)).toBe('3 lugares libres');
  });
});
