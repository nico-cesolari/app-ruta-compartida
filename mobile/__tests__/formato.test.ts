// Archivo: mobile/__tests__/formato.test.ts
import { eventoVigenteEnFechaLocal, fechaEventoCalendarioISO, fechaLocalISO, formatearFecha, formatearFechaHoraRuta, formatearPrecio, interpretarFechaCalendarioLocal } from '../src/core/utils/formato';

describe('formateo de importes históricos', () => {
  it('usa el adapter de la moneda declarada', () => {
    expect(formatearPrecio(1234.5, 'ARS', 2)).toBe('$1.234,5');
  });

  it('no inventa un símbolo ni fuerza ARS para una moneda sin adapter', () => {
    expect(formatearPrecio(1234.567, 'ZZZ', 3)).toBe('1.234,567 ZZZ');
  });

  it('usa la precisión histórica informada como fallback mientras falta un adapter', () => {
    expect(formatearPrecio(1234.5, 'TST', 0)).toBe('1.235 TST');
    expect(formatearPrecio(1234.5, 'TST', 3)).toBe('1.234,5 TST');
  });
});

describe('formato de fecha y hora de viajes', () => {
  it('aplica el formato único también a timestamps heredados del backend', () => {
    const referencia = new Date('2026-12-02T12:00:00.000Z');
    const instante = Date.parse('2026-12-02T15:27:00.000Z') / 1000;
    expect(formatearFecha(instante, referencia)).toBe('Hoy · 12:27');
    expect(formatearFecha(Number.NaN, referencia)).toBe('Fecha a confirmar');
  });

  it('usa hoy y mañana y una fecha breve con día sin cero inicial y reloj de 24 horas', () => {
    const referencia = new Date('2026-12-02T12:00:00.000Z'); // 09:00 en Córdoba.
    expect(formatearFechaHoraRuta('2026-12-02T15:27:00.000Z', referencia)).toBe('Hoy · 12:27');
    expect(formatearFechaHoraRuta('2026-12-03T12:00:00.000Z', referencia)).toBe('Mañana · 09:00');
    expect(formatearFechaHoraRuta('2026-12-05T22:45:00.000Z', referencia)).toMatch(/^Sáb 5 dic · 19:45$/);
    expect(formatearFechaHoraRuta('fecha inválida', referencia)).toBe('Fecha a confirmar');
  });
});

describe('fechas de calendario locales', () => {
  it('formatea la fecha de referencia usando el calendario local', () => {
    const referencia = new Date(2026, 9, 31, 23, 45, 0);
    expect(fechaLocalISO(referencia)).toBe('2026-10-31');
  });

  it('conserva la fecha civil sin desplazarla a UTC', () => {
    const referencia = new Date(2026, 9, 31, 23, 45, 0);
    expect(eventoVigenteEnFechaLocal('2026-10-31', referencia)).toBe(true);
    expect(eventoVigenteEnFechaLocal('2026-10-30', referencia)).toBe(false);
    expect(eventoVigenteEnFechaLocal('2026-11-01', referencia)).toBe(true);
  });

  it('usa el mismo día de calendario en el filtro y en la tarjeta del evento', () => {
    expect(fechaEventoCalendarioISO('2026-10-31')).toBe('2026-10-31');
    expect(interpretarFechaCalendarioLocal('2026-10-31')?.getDate()).toBe(31);
  });

  it('mantiene visibles fechas opcionales o inválidas en vez de ocultar eventos silenciosamente', () => {
    const referencia = new Date(2026, 9, 31, 12, 0, 0);
    expect(eventoVigenteEnFechaLocal(null, referencia)).toBe(true);
    expect(eventoVigenteEnFechaLocal('fecha-desconocida', referencia)).toBe(true);
    expect(eventoVigenteEnFechaLocal('2026-02-31', referencia)).toBe(true);
  });
});
