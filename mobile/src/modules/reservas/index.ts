// Archivo: mobile/src/modules/reservas/index.ts
/**
 * API pública del módulo Reservas.
 * Expone el modelo de estados del flujo; el transporte se inyecta desde la raíz de composición.
 */
export {
  ESTADO_RESERVA_VIAJE_INICIAL,
  reducirEstadoReservaViaje,
} from './application/EstadoReservaViaje';
export type {
  EstadoReservaViaje,
  AccionEstadoReservaViaje,
} from './application/EstadoReservaViaje';

export type {
  EstadoSolicitudReserva,
  MotivoViajeReserva,
  PasajeroReserva,
  AcompanantesReserva,
  SolicitudReservaDatos,
  SolicitudCreada,
} from './domain/SolicitudReserva';
export type { ReservaRepository } from './domain/ReservaRepository';
export { SolicitarReservaUseCase } from './application/SolicitarReserva';

export {
  construirHtmlComprobanteReserva,
} from './application/ConstruirHtmlComprobanteReserva';
export type {
  DatosComprobanteReserva,
  PasajeroComprobanteReserva,
  ExtraComprobanteReserva,
} from './application/ConstruirHtmlComprobanteReserva';

/** Adaptador HTTP y repositorio del módulo para la raíz de composición. */
export { ReservaRepositoryImpl } from './data/ReservaRepositoryImpl';
export { crearReservasEndpoints } from './data/ReservasEndpoints';
export type { OperacionesReservas } from './data/ReservasEndpoints';

export {
  prepararSolicitudesRecibidas,
} from './application/PrepararSolicitudesRecibidas';
export type {
  FiltroSolicitudesRecibidas,
  ResultadoSolicitudesRecibidas,
  SolicitudRecibidaFiltrable,
} from './application/PrepararSolicitudesRecibidas';

export {
  cargarDatosReservas,
} from './application/CargarDatosReservas';
export type {
  DatosReservas,
  ServiciosCargaReservas,
} from './application/CargarDatosReservas';

export { formatearFechaHoraReserva } from './application/FormatearFechaHoraReserva';

export {
  separarNombreCompleto,
  fechaNacimientoAFechaVisible,
  fechaVisibleAFechaNacimiento,
  validarFechaNacimientoVisible,
  claveIdentidadPasajero,
  identidadPasajeroBorrador,
  identidadPasajeroDto,
  pasajeroReservaCompleto,
} from './application/PasajerosReserva';
export type {
  PasajeroReservaBorrador,
  PasajeroIdentificable,
} from './application/PasajerosReserva';

export {
  prepararDatosSolicitudReserva,
} from './application/PrepararDatosSolicitudReserva';
export type {
  EntradaPrepararDatosSolicitudReserva,
  ResultadoPrepararDatosSolicitudReserva,
} from './application/PrepararDatosSolicitudReserva';

export { ModificarSolicitudReservaUseCase } from './application/ModificarSolicitudReserva';
export { DecidirSolicitudesReservaUseCase } from './application/DecidirSolicitudesReserva';
export { CancelarSolicitudReservaUseCase } from './application/CancelarSolicitudReserva';
export { GuardarPuntoEncuentroReservaUseCase } from './application/GuardarPuntoEncuentroReserva';
export { GuardarPasajeroReservaUseCase } from './application/GuardarPasajeroReserva';
export type {
  DatosModificarSolicitudReserva,
  ResultadoDecisionReserva,
  ResultadoCancelacionReserva,
  ResultadoPuntoEncuentroReserva,
  PasajeroGuardadoReserva,
} from './domain/SolicitudReserva';

export { useReservasDatos } from './presentation/hooks/useReservasDatos';

export type {
  AccionSolicitud,
  PasajeroReservaDto,
  PasajeroGuardadoDto,
  SolicitudDto,
  ResultadoDecision,
  EncuentroPasajeroBodyDto,
  EncuentroPasajeroDto,
  ResultadoEncuentrosPasajerosDto,
  DecisionSolicitudConductorDto,
  ResultadoDecisionIndividualDto,
  PropuestaParcialSolicitudBodyDto,
  RespuestaPropuestaParcialBodyDto,
  ResultadoPropuestaParcialDto,
  ResultadoCancelacionConductorDto,
} from './data/dto/ReservasDtos';

export {
  useDecisionSolicitudesRecibidas,
  useEditorSolicitudReserva,
  useCancelacionSolicitudReserva,
  usePuntoEncuentroReserva,
  useReservasServicios,
  useLimpiarHistorialReservas,
  useCompartirComprobanteReserva,
  useEstadoBandejaReservas,
  useSeleccionSolicitudesRecibidas,
  useEstadoActividadReservas,
  useTransicionEntradaReserva,
  useScrollReservas,
} from './presentation/hooks';
export type {
  VistaReservas,
  FiltroSolicitudesReservas,
  FiltroActividadReservas,
} from './presentation/hooks';

export {
  BarraAccionesSolicitudesRecibidas,
  ContenidoSolicitudesRecibidas,
  CabeceraReservas,
  PanelActividadPasajero,
  BusquedaReservas,
  EditorSolicitudReservaModal,
  EditorPuntoEncuentroSolicitud,
  PanelFiltroSolicitudesRecibidas,
  SolicitudRecibidaCard,
} from './presentation/components';

export { styles as reservasStyles } from './presentation/styles/Reservas.styles';

export { ReservasScreen } from './presentation/screens/ReservasScreen';

export type { ServiciosReservasPantalla } from './presentation/ServiciosReservasPantalla';
