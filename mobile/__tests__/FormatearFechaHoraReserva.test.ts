// Archivo: mobile/__tests__/FormatearFechaHoraReserva.test.ts
import { formatearFechaHoraReserva } from '../src/modules/reservas';

describe('formatearFechaHoraReserva', () => {
  it('formatea fecha y hora en español argentino', () => {
    expect(formatearFechaHoraReserva('2026-11-01T15:30:00-03:00')).toMatch(/· \d{2}:\d{2}$/);
  });

  it('mantiene el horario de Argentina aunque el dispositivo use otra zona', () => {
    expect(formatearFechaHoraReserva('2026-11-01T15:30:00.000Z')).toMatch(/· 12:30$/);
  });

  it('usa el día sin cero inicial y el reloj de 24 horas', () => {
    const texto = formatearFechaHoraReserva('2026-12-03T12:30:00.000Z');
    expect(texto).toMatch(/^Jue 3 dic · 09:30$/);
  });

  it('devuelve texto vacío para valores ausentes o inválidos', () => {
    expect(formatearFechaHoraReserva()).toBe('');
    expect(formatearFechaHoraReserva(null)).toBe('');
    expect(formatearFechaHoraReserva('no-es-una-fecha')).toBe('');
  });
});
