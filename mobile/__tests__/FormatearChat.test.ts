// Archivo: mobile/__tests__/FormatearChat.test.ts
import {
  etiquetaDiaChat,
  fechaHoraCorta,
  horaLista,
  normalizarTextoBusquedaChat,
} from '../src/presentation/utils/FormatearChat';

describe('FormatearChat', () => {
  it('normaliza tildes, mayúsculas y espacios para buscar', () => {
    expect(normalizarTextoBusquedaChat('  ÁNGELES   Gómez ')).toBe('angeles   gomez');
    expect(normalizarTextoBusquedaChat(null)).toBe('');
  });

  it('formatea horas relativas con un reloj controlado', () => {
    const ahora = new Date('2026-11-01T12:00:00');
    expect(horaLista('2026-11-01T11:55:00', ahora)).toBe('5 min');
    expect(horaLista('2026-11-01T10:00:00', ahora)).toBe('2 h');
    expect(horaLista('2026-11-01T12:00:30', ahora)).toBe('Ahora');
    expect(horaLista('fecha-inválida', ahora)).toBe('');
  });

  it('distingue hoy, ayer y fechas anteriores en separadores según Córdoba', () => {
    const ahora = new Date('2026-11-01T02:00:00.000Z'); // 23:00 del 31 de octubre en Córdoba.
    expect(etiquetaDiaChat('2026-11-01T02:30:00.000Z', ahora)).toBe('Hoy');
    expect(etiquetaDiaChat('2026-10-30T21:00:00.000Z', ahora)).toBe('Ayer');
    expect(etiquetaDiaChat('fecha-inválida', ahora)).toBe('');
  });

  it('formatea fecha y hora juntas con el reloj de Córdoba y tolera valores vacíos', () => {
    expect(fechaHoraCorta('2026-11-01T12:00:00.000Z', new Date('2026-11-01T11:00:00.000Z'))).toBe('Hoy · 09:00');
    expect(fechaHoraCorta(null)).toBe('');
  });
});
