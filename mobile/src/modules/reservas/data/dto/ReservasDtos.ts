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
  encuentros?: EncuentroPasajeroDto[];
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
  propuesta_cantidad_asientos?: number | null;
  propuesta_asientos_ids?: string[] | null;
  propuesta_vencimiento?: string | null;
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

// Encuentros individuales de los pasajeros de una reserva.

export interface EncuentroPasajeroBodyDto {
  pasajero_indice: number;
  punto_encuentro: string;
  hora_encuentro: string;
  latitud?: number | null;
  longitud?: number | null;
}

export interface EncuentroPasajeroDto extends EncuentroPasajeroBodyDto {
  solicitud_id: string;
  actualizado: string;
  latitud: number | null;
  longitud: number | null;
}

export interface ResultadoEncuentrosPasajerosDto {
  ok: boolean;
  encuentros: EncuentroPasajeroDto[];
}

// Decisión individual del conductor.

export interface DecisionSolicitudConductorDto {
  accion: AccionSolicitud;
  motivo?: string;
  encuentros?: EncuentroPasajeroBodyDto[];
}

export interface ResultadoDecisionIndividualDto {
  solicitud_id: string;
  ok: boolean;
  estado?: EstadoSolicitudReserva;
  motivo?: string;
}

// Propuestas parciales de reservas grupales.

export interface PropuestaParcialSolicitudBodyDto {
  cantidad_asientos: number;
}

export interface RespuestaPropuestaParcialBodyDto {
  accion: 'aceptar' | 'rechazar';
  pasajeros_indices?: number[];
}

export interface ResultadoPropuestaParcialDto {
  solicitud_id: string;
  ok: boolean;
  estado?: EstadoSolicitudReserva;
  propuesta_cantidad_asientos?: number;
  propuesta_asientos_ids?: string[];
  propuesta_vencimiento?: string;
  cantidad_asientos?: number;
  pasajeros?: PasajeroReservaDto[];
  motivo?: string;
}

// Cancelación realizada por el conductor.

export interface ResultadoCancelacionConductorDto {
  ok: boolean;
  estado: 'cancelada';
}