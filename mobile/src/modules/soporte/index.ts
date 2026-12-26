// Archivo: mobile/src/modules/soporte/index.ts
/** API pública del módulo Soporte. */
export type {
  MotivoSoporte,
  PreguntaFrecuente,
  VistaAyuda,
  ViajeReportable,
  UsuarioSoporteContexto,
  ViajeSoporteFuente,
  SolicitudSoporteFuente,
} from './domain/AyudaSoporte';
export type {
  NuevoTicketSoporte,
  TicketSoporteRegistrado,
  TicketSoporteRepository,
  TipoTicketSoporte,
} from './domain/TicketSoporte';
export { RegistrarTicketSoporteUseCase } from './application/RegistrarTicketSoporte';
export { construirMensajeSoporte } from './application/ConstruirMensajeSoporte';
export { prepararViajesReportables } from './application/PrepararViajesReportables';
export {
  MOTIVOS,
  PREGUNTAS,
  fechaLegible,
  tipoTicketDesdeMotivo,
} from './application/CatalogoAyuda';
export { filaDesdeSolicitud, filaDesdeViaje } from './application/MapearViajeReportable';
export { TicketSoporteRepositoryHttp } from './data/TicketSoporteRepositoryHttp';

export { useReporteAyudaSoporte } from './presentation/useReporteAyudaSoporte';
