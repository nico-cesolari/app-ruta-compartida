// Archivo: mobile/__tests__/mensajeDeError.test.ts
import { AppError } from '../src/core/errors/AppError';
import { mensajeDeError } from '../src/core/errors/mensajeDeError';

describe('mensajeDeError', () => {
  it('prioriza el mensaje seguro de un AppError', () => {
    expect(mensajeDeError(new AppError('La sesión venció.', 'NO_AUTORIZADO'), 'Error inesperado.'))
      .toBe('La sesión venció.');
  });

  it('usa el mensaje de respaldo para errores desconocidos', () => {
    expect(mensajeDeError(new Error('detalle interno'), 'No se pudo completar la operación.'))
      .toBe('No se pudo completar la operación.');
  });

  it('usa el mensaje de respaldo para valores que no son errores', () => {
    expect(mensajeDeError(null, 'Ocurrió un error.')).toBe('Ocurrió un error.');
  });
});
