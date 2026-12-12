// Archivo: mobile/src/modules/soporte/application/RegistrarTicketSoporte.ts
import type {
  NuevoTicketSoporte,
  TicketSoporteRegistrado,
  TicketSoporteRepository,
} from '../domain/TicketSoporte';

/** Caso de uso para registrar un reclamo o consulta de una persona usuaria. */
export class RegistrarTicketSoporteUseCase {
  constructor(private readonly repository: TicketSoporteRepository) {}

  execute(ticket: NuevoTicketSoporte): Promise<TicketSoporteRegistrado> {
    return this.repository.registrar(ticket);
  }
}
