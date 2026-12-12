// Archivo: mobile/__tests__/FechaReserva.test.ts
import {
  etiquetaFechaRelativa,
  fechaDeSalidaLegible,
  horaDeSalida,
} from '../src/presentation/components/reserva/FechaReserva';

describe('formato de fechas de reserva en Argentina', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('muestra la hora de Córdoba aunque el dispositivo tenga otra zona horaria', () => {
    expect(horaDeSalida('2026-12-02T01:30:00.000Z')).toBe('22:30');
  });

  it('muestra el día argentino correspondiente al instante de salida', () => {
    expect(fechaDeSalidaLegible('2026-12-02T01:30:00.000Z')).toMatch(/01 de diciembre de 2026/);
  });

  it('calcula Hoy y Mañana usando el calendario de Córdoba', () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-02T01:00:00.000Z'));

    expect(etiquetaFechaRelativa('2026-12-02T01:30:00.000Z')).toBe('Hoy');
    expect(etiquetaFechaRelativa('2026-12-02T04:00:00.000Z')).toBe('Mañana');
  });

  it('mantiene los mensajes alternativos ante fechas ausentes o inválidas', () => {
    expect(horaDeSalida('fecha-invalida')).toBe('Hora a confirmar');
    expect(fechaDeSalidaLegible(null)).toBe('Fecha pendiente');
    expect(etiquetaFechaRelativa()).toBe('Fecha pendiente');
  });
});
