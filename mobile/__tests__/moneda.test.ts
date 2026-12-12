// Archivo: mobile/__tests__/moneda.test.ts
import {
  formatearImporte,
  obtenerAdaptadorMoneda,
  registrarAdaptadorMoneda,
} from '../src/core/utils/moneda';
import { formatearPrecio } from '../src/core/utils/formato';

describe('adaptadores de presentación monetaria', () => {
  it('mantiene ARS como formato predeterminado', () => {
    expect(formatearImporte(1500)).toBe('$1.500');
    expect(obtenerAdaptadorMoneda().codigo).toBe('ARS');
    expect(obtenerAdaptadorMoneda().decimales).toBe(2);
  });

  it('permite registrar una moneda sin decimales y usarla por código ISO', () => {
    registrarAdaptadorMoneda({
      codigo: 'tst',
      decimales: 0,
      formatear(importe) {
        const numero = new Intl.NumberFormat('en-US', {
          maximumFractionDigits: 0,
        }).format(importe);
        return 'T$ ' + numero;
      },
    });

    expect(formatearImporte(1250.4, 'TST')).toBe('T$ 1,250');
    expect(obtenerAdaptadorMoneda(' tst ').codigo).toBe('TST');
    expect(obtenerAdaptadorMoneda('TST').decimales).toBe(0);
  });

  it('permite registrar un adapter con dos decimales sin cambiar ARS', () => {
    registrarAdaptadorMoneda({
      codigo: 'USD',
      decimales: 2,
      formatear(importe) {
        return new Intl.NumberFormat('en-US', {
          style: 'currency',
          currency: 'USD',
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }).format(importe);
      },
    });

    expect(formatearImporte(12.5, 'USD')).toBe('$12.50');
    expect(formatearImporte(12.5, 'ARS')).toBe('$12,5');
  });

  it('muestra el código ISO sin símbolo inventado cuando falta el adapter móvil', () => {
    expect(formatearPrecio(1500, 'XYZ', 0)).toBe('1.500 XYZ');
    expect(formatearPrecio(1500.5, 'XYZ', 2)).toBe('1.500,5 XYZ');
  });

  it('rechaza códigos que no son ISO de tres letras', () => {
    expect(() => registrarAdaptadorMoneda({
      codigo: 'US',
      decimales: 2,
      formatear: importe => String(importe),
    })).toThrow('tres letras ISO 4217');
  });

  it('rechaza precisiones fuera del rango admitido', () => {
    expect(() => registrarAdaptadorMoneda({
      codigo: 'BAD',
      decimales: 7,
      formatear: importe => String(importe),
    })).toThrow('entero entre 0 y 4');
  });

  it('expone el símbolo y el incremento sugerido del adapter ARS', () => {
    expect(obtenerAdaptadorMoneda('ARS')).toMatchObject({
      codigo: 'ARS',
      nombre: 'Peso argentino',
      simbolo: '$',
      decimales: 2,
      incrementoSugerido: 500,
    });
  });

  it('rechaza incrementos sugeridos no positivos o no finitos', () => {
    expect(() => registrarAdaptadorMoneda({
      codigo: 'BAD',
      decimales: 2,
      incrementoSugerido: 0,
      formatear: importe => String(importe),
    })).toThrow('incremento sugerido');

    expect(() => registrarAdaptadorMoneda({
      codigo: 'BAD',
      decimales: 2,
      incrementoSugerido: Number.NaN,
      formatear: importe => String(importe),
    })).toThrow('incremento sugerido');
  });

  it('falla explícitamente cuando un adapter histórico no está registrado', () => {
    expect(() => formatearImporte(100, 'XYZ')).toThrow(
      'No hay un adaptador de presentación para la moneda XYZ.',
    );
  });
});
