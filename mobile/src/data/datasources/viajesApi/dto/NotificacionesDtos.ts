// Archivo: mobile/src/data/datasources/viajesApi/dto/NotificacionesDtos.ts
export interface NotificacionDto {
  id: string;
  tipo: string;
  titulo: string;
  cuerpo: string;
  referencia_tipo: string;
  referencia_id: string;
  creado: string;
  leida: number;
  /** Datos de la persona y asientos asociados a las notificaciones de reservas. */
  actor_nombre?: string | null;
  cantidad_asientos?: number | null;
  /** Datos del grupo cuando la referencia corresponde a un mensaje de chat. */
  chat_conversacion_id?: string | null;
  chat_tipo?: 'viaje' | 'amigo' | null;
  cantidad_agrupada?: number;
  cantidad_no_leidas?: number;
  vista_previa?: string | null;
}

export interface ActividadDto {
  id: string;
  tipo: string;
  titulo: string;
  detalle: string;
  referencia_id?: string | null;
  creado: string;
}


/** Página de la bandeja; el cursor continúa después de la última fila recibida. */
export interface RespuestaNotificacionesDto {
  no_leidas: number;
  notificaciones: NotificacionDto[];
  siguiente_cursor: string | null;
}
