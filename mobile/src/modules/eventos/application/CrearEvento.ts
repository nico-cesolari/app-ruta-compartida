// Archivo: mobile/src/modules/eventos/application/CrearEvento.ts
// ¿Para qué sirve? Expone la creación de eventos desde el módulo Eventos.
// ¿Qué hace? Delega los datos al repositorio; el backend valida los campos y registra el evento.

import type { Evento, NuevoEvento } from '../domain/Evento';
import type { EventoRepository } from '../domain/EventoRepository';

/** Coordina la creación de un evento. */
export class CrearEventoUseCase {
  constructor(private readonly eventos: EventoRepository) {}

  /** Envía el borrador de evento al backend y devuelve el registro creado. */
  ejecutar(evento: NuevoEvento): Promise<Evento> {
    return this.eventos.crear(evento);
  }
}
