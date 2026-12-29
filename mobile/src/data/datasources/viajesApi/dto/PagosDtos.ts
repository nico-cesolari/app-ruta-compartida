// Archivo: mobile/src/data/datasources/viajesApi/dto/PagosDtos.ts
// ¿Para qué sirve? Mantiene compatibilidad con los imports históricos del gateway de viajes.
// ¿Qué hace? Reexporta los contratos de cobro que ahora pertenecen al módulo Viajes.

export type {
  EstadoOperacionQr,
  CuentaMercadoPagoDto,
  InicioConexionMercadoPagoDto,
  ResultadoQrPago,
  ResultadoEstadoPagoQr,
  PagoQrViajeDto,
  RespuestaPagosQrViajeDto,
  ResultadoQrCobro,
  ResultadoConfirmacionCobro,
  ConfirmacionCobroViajeDto,
  RespuestaCobrosViajeDto,
  MovimientoPagoDto,
  ComprobantePagoDto,
  RespuestaMovimientosPagoDto,
} from '../../../../modules/viajes';
