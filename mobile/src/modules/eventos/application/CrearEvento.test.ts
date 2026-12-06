// Archivo: mobile/src/modules/eventos/application/CrearEvento.test.ts
// ¿Para qué sirve? Verifica que la creación de eventos delegue sus reglas al backend.
// ¿Qué hace? Comprueba que el caso de uso transmite el borrador sin validaciones de negocio locales.

import { CrearEventoUseCase } from './CrearEvento';
import type { EventoRepository } from '../domain/EventoRepository';

describe('CrearEventoUseCase', () => {
  it('delega la creación sin validar nombre o ubicación en el cliente', async () => {
    const crear = jest.fn().mockResolvedValue({ id: 'evento-1' });
    const caso = new CrearEventoUseCase({ crear } as unknown as EventoRepository);
    const evento = {
      nombre: ' ',
      ubicacion: '',
      fechaInicio: 'fecha-invalida',
      descripcion: '',
      imagenUrl: '',
      icono: '',
    } as never;

    await caso.ejecutar(evento);

    expect(crear).toHaveBeenCalledWith(evento);
  });
});
