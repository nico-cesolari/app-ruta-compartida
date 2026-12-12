// Archivo: mobile/src/modules/soporte/application/RegistrarTicketSoporte.test.ts
import { RegistrarTicketSoporteUseCase } from './RegistrarTicketSoporte';
import type { NuevoTicketSoporte, TicketSoporteRepository } from '../domain/TicketSoporte';

describe('RegistrarTicketSoporteUseCase', () => {
  it('delega el registro al repositorio y devuelve el identificador generado', async () => {
    const ticket: NuevoTicketSoporte = {
      nombre: 'Ana Pérez',
      email: 'ana@example.com',
      tipo: 'viaje',
      asunto: 'Problema con mi viaje',
      descripcion: 'El viaje no aparece en mis reservas.',
      origen: 'mobile',
    };
    const repository: TicketSoporteRepository = {
      registrar: jest.fn().mockResolvedValue({ id: 'ticket-123' }),
    };
    const casoDeUso = new RegistrarTicketSoporteUseCase(repository);

    await expect(casoDeUso.execute(ticket)).resolves.toEqual({ id: 'ticket-123' });
    expect(repository.registrar).toHaveBeenCalledWith(ticket);
  });
});
