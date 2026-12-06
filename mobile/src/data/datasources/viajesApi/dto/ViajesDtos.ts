// Archivo: mobile/src/data/datasources/viajesApi/dto/ViajesDtos.ts
// ¿Para qué sirve? Mantiene compatibilidad con los imports históricos del gateway de viajes.
// ¿Qué hace? Reexporta los contratos HTTP que ahora pertenecen al módulo Viajes.

export * from '../../../../modules/viajes/data/dto/ViajesDtos';
export type { EstadoSolicitudReserva as EstadoSolicitud } from '../../../../modules/reservas';
