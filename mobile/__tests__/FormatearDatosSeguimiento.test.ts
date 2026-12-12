// Archivo: mobile/__tests__/FormatearDatosSeguimiento.test.ts
import {
  formatoDistancia,
  formatoEta,
  formatoPesos,
  horaSalida,
} from '../src/presentation/utils/FormatearDatosSeguimiento';

describe('FormatearDatosSeguimiento', () => {
  describe('formatoEta', () => {
    it.each([undefined, null, Number.NaN, Number.POSITIVE_INFINITY, -1])(
      'muestra un estado de cálculo cuando los segundos son %s',
      (segundos) => {
        expect(formatoEta(segundos)).toBe('Calculando llegada…');
      },
    );

    it('redondea los tiempos menores a una hora a minutos', () => {
      expect(formatoEta(0)).toBe('Menos de 1 min');
      expect(formatoEta(59)).toBe('Menos de 1 min');
      expect(formatoEta(60)).toBe('1 min');
      expect(formatoEta(89)).toBe('1 min');
      expect(formatoEta(90)).toBe('2 min');
    });

    it('presenta horas y minutos sin mostrar minutos en cero', () => {
      expect(formatoEta(3600)).toBe('1 h');
      expect(formatoEta(3660)).toBe('1 h 1 min');
      expect(formatoEta(7200)).toBe('2 h');
    });
  });

  describe('formatoDistancia', () => {
    it.each([undefined, null, Number.NaN, Number.POSITIVE_INFINITY, -1])(
      'indica que la distancia no está disponible cuando los metros son %s',
      (metros) => {
        expect(formatoDistancia(metros)).toBe('Distancia no disponible');
      },
    );

    it('usa metros para distancias menores a un kilómetro', () => {
      expect(formatoDistancia(0)).toBe('0 m');
      expect(formatoDistancia(999)).toBe('999 m');
    });

    it('usa kilómetros con hasta un decimal para distancias largas', () => {
      expect(formatoDistancia(1000)).toContain('1 km');
      expect(formatoDistancia(1250)).toContain('1,3 km');
      expect(formatoDistancia(12500)).toContain('12,5 km');
    });
  });

  describe('formatoPesos', () => {
    it('formatea importes en pesos argentinos con dos decimales', () => {
      const resultado = formatoPesos(1234.5);

      expect(resultado).toContain('$');
      expect(resultado).toContain('1.234,50');
    });

    it('formatea importes nulos como cero', () => {
      expect(formatoPesos(0)).toContain('0,00');
    });
  });

  describe('horaSalida', () => {
    it('formatea una fecha válida como hora y minutos', () => {
      const resultado = horaSalida({
        fecha_salida: '2026-10-31T12:05:00.000Z',
      });
      expect(resultado).toMatch(/^\d{2}:\d{2}$/);
    });

    it('prioriza la fecha local informada por el backend', () => {
      const resultado = horaSalida({
        fecha_salida: 'fecha-invalida',
        fecha_salida_local: '2026-10-31T12:05:00.000Z',
      });
      expect(resultado).toMatch(/^\d{2}:\d{2}$/);
    });

    it('usa la fecha UTC cuando la fecha local informada es inválida', () => {
      const resultado = horaSalida({
        fecha_salida: '2026-10-31T12:05:00.000Z',
        fecha_salida_local: 'fecha-local-invalida',
      });
      expect(resultado).toMatch(/^\d{2}:\d{2}$/);
    });

    it('devuelve un texto vacío cuando la fecha de salida no es válida', () => {
      expect(horaSalida({
        fecha_salida: 'fecha-invalida',
        fecha_salida_local: 'también-inválida',
      })).toBe('');
    });
  });
});
