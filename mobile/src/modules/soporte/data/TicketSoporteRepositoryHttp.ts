// Archivo: mobile/src/modules/soporte/data/TicketSoporteRepositoryHttp.ts
import type { AuthorizedApi } from '../../../data/datasources/AuthorizedApi';
import type {
  NuevoTicketSoporte,
  TicketSoporteRegistrado,
  TicketSoporteRepository,
} from '../domain/TicketSoporte';

/** Adaptador HTTP del contrato de registro de soporte. */
export class TicketSoporteRepositoryHttp implements TicketSoporteRepository {
  constructor(private readonly api: AuthorizedApi) {}

  registrar(ticket: NuevoTicketSoporte): Promise<TicketSoporteRegistrado> {
    return this.api.post<TicketSoporteRegistrado>('/soporte/tickets', ticket);
  }
}
