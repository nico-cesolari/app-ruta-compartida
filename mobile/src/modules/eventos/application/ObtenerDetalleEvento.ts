// Archivo: mobile/src/modules/eventos/application/ObtenerDetalleEvento.ts
import type { EventoRepository } from '../domain/EventoRepository';

/** Caso de uso para consultar viajes asociados a un evento. */
export class ObtenerDetalleEventoUseCase {
  constructor(private readonly eventos: EventoRepository) {}

  ejecutar(eventoId: string) {
    const id = eventoId.trim();
    if (!id) return Promise.reject(new Error('El evento no es válido.'));
    return this.eventos.obtenerDetalle(id);
  }
}
