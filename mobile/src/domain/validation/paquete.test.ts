// Archivo: mobile/src/domain/validation/paquete.test.ts
// ¿Para qué sirve? Comprueba las validaciones visuales del formulario de paquetes.
// ¿Qué hace? Verifica el peso positivo y que el máximo se tome de la configuración del backend.

import { validarPaquete } from './paquete';

const datosValidos = {
  descripcion: 'Caja de libros',
  pesoKg: '2,5',
  destinatario: 'Persona receptora',
  telefono: '351 555 1234',
};

describe('validarPaquete', () => {
  it('acepta el peso máximo informado por el backend', () => {
    expect(validarPaquete({ ...datosValidos, pesoKg: '50' }, 50).pesoKg).toBeUndefined();
  });

  it('muestra el límite recibido cuando el peso lo supera', () => {
    expect(validarPaquete({ ...datosValidos, pesoKg: '50,1' }, 50).pesoKg)
      .toBe('El peso máximo permitido es de 50 kg.');
  });

  it('no inventa un límite cuando la configuración todavía no está disponible', () => {
    expect(validarPaquete({ ...datosValidos, pesoKg: '51' }, null).pesoKg).toBeUndefined();
  });

  it('rechaza pesos vacíos o no positivos como ayuda inmediata del formulario', () => {
    expect(validarPaquete({ ...datosValidos, pesoKg: '0' }, 50).pesoKg)
      .toBe('Ingresá un peso válido.');
  });
});
