// Archivo: mobile/src/modules/reservas/data/dto/ReservasDtos.ts
import type {
  EstadoSolicitudReserva,
  MotivoViajeReserva,
  PasajeroReserva,
} from '../../domain/SolicitudReserva';

/** Contratos HTTP del módulo para solicitudes y pasajeros guardados. */
export interface PasajeroReservaDto extends PasajeroReserva {
  nombre_completo?: string;
}

export interface PasajeroGuardadoDto extends PasajeroReservaDto {
  id: string;
  creado?: string;
  actualizado?: string;
}

export interface SolicitudDto {
  id: string;
  viaje_id: string;
  pasajero_id: string;
  conductor_id?: string;
  cantidad_asientos: number;
  motivo_viaje?: MotivoViajeReserva;
  detalle_motivo_viaje?: string;
  estado: EstadoSolicitudReserva;
  creado: string;
  actualizado: string;
  fecha_salida?: string;
  origen?: string;
  origen_tipo?: 'lugar' | 'evento';
  origen_evento_id?: string | null;
  destino?: string;
  destino_tipo?: 'lugar' | 'evento';
  destino_evento_id?: string | null;
  estado_viaje?: string;
  es_demo?: boolean | number;
  precio_por_asiento?: number;
  conductor_nombre?: string;
  conductor_foto?: string | null;
  /** Solo se entrega al pasajero cuando el conductor acepta la reserva. */
  conductor_telefono?: string | null;
  pasajero_nombre?: string;
  pasajero_foto?: string | null;
  punto_encuentro?: string | null;
  punto_encuentro_actualizado?: string | null;
  punto_encuentro_latitud?: number | null;
  punto_encuentro_longitud?: number | null;
  aviso_cercania_disponible?: boolean;
  metodo_pago?: string | null;
  asientos_ids?: string[] | null;
  pasajeros?: PasajeroReservaDto[];
  viaja_con_mascota?: boolean;
  cantidad_mascotas?: number;
  detalle_mascotas?: string;
  viaja_con_bebe?: boolean;
  cantidad_bebes?: number;
  detalle_bebes?: string;
  confirmo_condiciones_bebe?: boolean;
}

export type AccionSolicitud = 'aceptar' | 'rechazar';

export interface ResultadoDecision {
  resultados: { solicitud_id: string; ok: boolean; estado?: string; motivo?: string }[];
}
