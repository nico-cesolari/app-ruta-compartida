// Archivo: mobile/src/data/datasources/viajesApi/dto/ViajesDtos.ts
// ¿Para qué sirve? Mantiene compatibilidad con los imports históricos del gateway de viajes.
// ¿Qué hace? Reexporta los contratos HTTP que ahora pertenecen al módulo Viajes.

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
} from '../../../../modules/viajes';
export type { EstadoSolicitudReserva as EstadoSolicitud } from '../../../../modules/reservas';
