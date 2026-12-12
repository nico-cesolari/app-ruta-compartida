// Archivo: mobile/src/modules/eventos/application/ListarEventos.ts
import type { EventoRepository } from '../domain/EventoRepository';

/** Caso de uso de búsqueda y listado de eventos. */
export class ListarEventosUseCase {
  constructor(private readonly eventos: EventoRepository) {}

  ejecutar(busqueda?: string) {
    const consulta = busqueda?.trim();
    return this.eventos.listar(consulta || undefined);
  }
}
