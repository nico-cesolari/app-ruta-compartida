// Archivo: mobile/src/modules/viajes/index.ts
// ¿Para qué sirve? Define la API pública del módulo Viajes.
// ¿Qué hace? Expone contratos, casos de uso, presentación y adaptadores permitidos sin revelar rutas internas.

export type { Ride, LayoutAsiento } from './domain/Ride';
export type {
  RolViajes,
  TipoVehiculo,
  EventoDto,
  EventoViajesDto,
  LayoutAsientoDto,
  ViajeCompartidoPublicoDto,
  ViajeDto,
  ParadaViajeDto,
  RutaAlternativaPublicacionDto,
  SugerenciaUbicacionPublicacionDto,
  UbicacionPublicacionDto,
  CrearViaje,
  SeguimientoViajeDto,
  ConfirmacionPrevencionViajeDto,
} from './data/dto/ViajesDtos';
export type { NotificacionDto, ActividadDto, RespuestaNotificacionesDto } from '../../data/datasources/viajesApi/dto/NotificacionesDtos';
export type {
  ResultadoQrCobro,
  ResultadoConfirmacionCobro,
  EstadoOperacionQr,
  CuentaMercadoPagoDto,
  InicioConexionMercadoPagoDto,
  ResultadoQrPago,
  ResultadoEstadoPagoQr,
  PagoQrViajeDto,
  RespuestaPagosQrViajeDto,
  ConfirmacionCobroViajeDto,
  RespuestaCobrosViajeDto,
  MovimientoPagoDto,
  RespuestaMovimientosPagoDto,
  ComprobantePagoDto,
} from './data/dto/PagosDtos';
export type { FiltrosViaje, FiltroViajePolimorfico, FranjaHorarioSalida, TipoVehiculoFiltro } from './domain/FiltrosViaje';
export { resolverFechaSalidaAlerta } from './application/ResolverFechaSalidaAlerta';
export type { FranjaSalidaAlerta } from './application/ResolverFechaSalidaAlerta';
export {
  FiltroAsientosDisponibles,
  FiltroPrecioMaximo,
  FiltroFranjaHorario,
  FiltroTipoVehiculo,
  FiltroAceptaMascotas,
  FiltroAceptaPaquetes,
  aplicarFiltrosPolimorficos,
} from './domain/FiltrosViaje';
export type { RideRepository } from './domain/RideRepository';
export { GetAvailableRidesUseCase } from './application/ObtenerViajesDisponibles';
export { buscarCombinacionViajesPasajeros } from './application/CombinarViajesPorPasajeros';
export type { AlternativaViajesPasajeros, AsignacionViajePasajeros } from './application/CombinarViajesPorPasajeros';
export { obtenerCoordenadasMapaViaje } from './application/ObtenerCoordenadasMapaViaje';
export type { CoordenadasMapaViaje } from './application/ObtenerCoordenadasMapaViaje';
export {
  ESTADO_CARGA_VIAJES_INICIAL,
  reducirEstadoCargaViajes,
} from './application/EstadoCargaViajes';
export type {
  EstadoCargaViajes,
  AccionCargaViajes,
} from './application/EstadoCargaViajes';
export { useRides } from './presentation/useRides';
export type { ServiciosCargaViajes } from './presentation/useRides';
export { TripCard, TripCardSkeleton } from './presentation/TripCard';
export type { TripCardProps } from './presentation/TripCard';

export { AccionBusquedaViajes } from './presentation/AccionBusquedaViajes';

export { prepararViajesParaListado } from './application/PrepararViajesParaListado';
export type { CriterioOrdenamientoViaje, DireccionOrdenamientoViaje } from './application/PrepararViajesParaListado';
export { SelectorModoViaje } from './presentation/SelectorModoViaje';
export type { ModoViaje } from './presentation/SelectorModoViaje';

export { PanelInicioConductor } from './presentation/PanelInicioConductor';
export type { PanelInicioConductorProps } from './presentation/PanelInicioConductor';

export { ObtenerResumenConductorUseCase } from './application/ObtenerResumenConductor';
export type { ResumenConductor, ViajeProximoConductor, ResumenConductorRepository } from './domain/ResumenConductor';

export {
  calcularRumbo,
  calcularRumboRuta,
  calcularRumboVehiculo,
  decodificarPolyline,
  rumboAngularCorto,
} from './application/GeometriaSeguimiento';
export type { CoordenadaMapa } from './application/GeometriaSeguimiento';

export {
  construirPasajerosCobro,
  prepararEstadosPago,
} from './application/PrepararEstadoCobro';
export type {
  SolicitudCobroInput,
  PasajeroCobro,
  EstadoPagoPasajero,
} from './application/PrepararEstadoCobro';

export { prepararPuntosRuta, calcularRegionMapa } from './application/PrepararGeometriaMapa';
export type { RegionMapaSeguimiento, DatosGeometriaMapa } from './application/PrepararGeometriaMapa';

/** Adaptadores y utilidades compartidas del módulo Viajes. */
export { mapearViaje } from './data/RideMapper';
export { TRIP_CARD_COLORS, TRIP_SOON_THRESHOLD_MINUTES } from './presentation/TripCard';

/** Adaptadores de persistencia del módulo para la raíz de composición. */
export { RideRepositoryImpl } from './data/RideRepositoryImpl';
export { ResumenConductorRepositoryHttp } from './data/ResumenConductorRepositoryHttp';
export type { FuenteLecturaViajes } from './data/RideRepositoryImpl';

export { obtenerUbicacionActual, mensajeUbicacionLegible } from './data/UbicacionActualGateway';

/**
 * Exportación de compatibilidad para bundles antiguos que aún importan el catálogo desde Viajes.
 * El catálogo pertenece al módulo Localidades; se mantiene este alias para evitar undefined.find
 * durante la transición de cachés de Metro, sin reintroducir búsqueda por voz.
 */
export { CIUDADES_FRECUENTES } from '../localidades';

export { prepararSugerenciasLocalidadInicio, localidadDesdeEtiqueta } from './application/PrepararSugerenciasLocalidadInicio';
export type { CampoLocalidadInicio, SugerenciaLocalidadConCantidad } from './application/PrepararSugerenciasLocalidadInicio';

export type { BusquedaReciente } from './domain/BusquedaReciente';
