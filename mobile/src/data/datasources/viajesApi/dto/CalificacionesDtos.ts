// Archivo: mobile/src/data/datasources/viajesApi/dto/CalificacionesDtos.ts
/** Contratos HTTP de las calificaciones pendientes. */
export interface CalificacionPendienteDto {
  viaje_id: string;
  origen: string;
  destino: string;
  fecha_salida: string;
  usuario_id: string;
  nombre?: string | null;
  foto?: string | null;
  rol: 'conductor' | 'pasajero';
}
