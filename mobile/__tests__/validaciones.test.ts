/**
 * Archivo: mobile/__tests__/validaciones.test.ts
 * Responsabilidad: Verifica comportamiento «validaciones.test».
 * Diseño de sistemas: Test Pyramid / Arrange-Act-Assert.
 * Principio SOLID: SRP: un escenario observable por prueba.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
import { analizarTarjeta, formatearNumeroTarjeta } from '../src/modules/pagos/domain/validarTarjeta';
import { parsearPeso, validarPaquete } from '../src/domain/validation/paquete';
import { formatearPrecio } from '../src/core/utils/formato';

describe('analizarTarjeta', () => {
  it('acepta una Visa válida y devuelve solo marca y últimos 4', () => {
    expect(analizarTarjeta('4242 4242 4242 4242')).toEqual({
      valida: true,
      ultimos4: '4242',
      marca: 'Visa',
    });
  });
  it('detecta Mastercard y rechaza números mal tipeados', () => {
    expect(analizarTarjeta('5555555555554444').marca).toBe('Mastercard');
    expect(analizarTarjeta('4242424242424241').valida).toBe(false);
    expect(analizarTarjeta('123').valida).toBe(false);
  });
  it('formatea en grupos de 4', () => {
    expect(formatearNumeroTarjeta('4242424242424242')).toBe('4242 4242 4242 4242');
  });
});

describe('validarPaquete', () => {
  const ok = { descripcion: 'Caja de libros', pesoKg: '2,5', destinatario: 'Juan', telefono: '3815551234' };
  it('no marca errores con datos correctos', () => {
    expect(validarPaquete(ok, 10)).toEqual({});
    expect(parsearPeso('2,5')).toBe(2.5);
  });
  it('marca cada campo inválido', () => {
    const e = validarPaquete({ descripcion: '', pesoKg: 'abc', destinatario: '', telefono: '12' }, 10);
    expect(Object.keys(e).sort()).toEqual(['descripcion', 'destinatario', 'pesoKg', 'telefono']);
  });
  it('respeta el peso máximo del conductor', () => {
    expect(validarPaquete({ ...ok, pesoKg: '11' }, 10).pesoKg).toContain('10 kg');
  });
});

describe('formatearPrecio', () => {
  it('usa punto como separador de miles', () => {
    expect(formatearPrecio(1500)).toBe('$1.500');
    expect(formatearPrecio(950)).toBe('$950');
  });
});
