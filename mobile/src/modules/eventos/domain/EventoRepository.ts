// Archivo: mobile/src/modules/eventos/domain/EventoRepository.ts
import type { DetalleEvento, Evento, NuevoEvento } from './Evento';

/** Puerto de persistencia y consulta del módulo Eventos. */
export interface EventoRepository {
  listar(busqueda?: string): Promise<Evento[]>;
  obtenerDetalle(eventoId: string): Promise<DetalleEvento>;
  crear(evento: NuevoEvento): Promise<Evento>;
}
