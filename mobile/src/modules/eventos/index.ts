// Archivo: mobile/src/modules/eventos/index.ts
/** API pública del módulo Eventos: entidades, casos de uso y pantalla. */
export type { Evento, DetalleEvento, ViajeDeEvento, NuevoEvento } from './domain/Evento';
export type { EventoRepository } from './domain/EventoRepository';
export { ListarEventosUseCase } from './application/ListarEventos';
export { ObtenerDetalleEventoUseCase } from './application/ObtenerDetalleEvento';
export { CrearEventoUseCase } from './application/CrearEvento';
export { EventosScreen } from './presentation/EventosScreen';
export type { ServiciosEventos } from './presentation/EventosScreen';

/** Adaptador HTTP del módulo para la raíz de composición. */
export { EventoRepositoryHttp } from './data/EventoRepositoryHttp';
