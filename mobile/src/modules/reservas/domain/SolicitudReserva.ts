// Archivo: mobile/src/modules/reservas/domain/SolicitudReserva.ts
export type MotivoViajeReserva = 'trabajo' | 'deporte' | 'conciertos' | 'estudiantes' | 'visitas' | 'vacaciones' | 'medico' | 'otro';

export type EstadoSolicitudReserva = 'pendiente' | 'aceptada' | 'rechazada' | 'cancelada';

export interface PasajeroReserva {
  usuario_id?: string | null;
  nombre: string;
  apellido: string;
  fecha_nacimiento?: string | null;
  nacionalidad?: string | null;
  genero?: string | null;
  tiene_cuenta?: boolean;
  metodo_pago?: 'efectivo' | 'transferencia' | 'mercadopago' | null;
}

export interface AcompanantesReserva {
  viaja_con_mascota: boolean;
  cantidad_mascotas: number;
  detalle_mascotas: string;
  viaja_con_bebe: boolean;
  cantidad_bebes: number;
  detalle_bebes: string;
  confirmo_condiciones_bebe: boolean;
}

export interface SolicitudReservaDatos {
  viajeId: string;
  cantidadAsientos: number;
  motivoViaje: MotivoViajeReserva;
  detalleMotivoViaje: string;
  metodoPago?: string;
  asientosIds: string[];
  pasajeros: PasajeroReserva[];
  acompanantes: AcompanantesReserva;
}

/** Resultado de negocio de una solicitud creada; no expone el DTO entero del backend. */
export interface SolicitudCreada {
  id: string;
  estado: EstadoSolicitudReserva;
  cantidad_asientos: number;
  fecha_salida?: string;
  punto_encuentro?: string | null;
  precio_por_asiento?: number;
  metodo_pago?: string | null;
}

export interface DatosModificarSolicitudReserva {
  cantidadAsientos: number;
  metodoPago: 'efectivo' | 'transferencia' | 'mercadopago';
  asientosIds: string[];
}

export interface ResultadoDecisionReserva {
  resultados: { solicitudId: string; ok: boolean; estado?: string; motivo?: string }[];
}

export interface ResultadoCancelacionReserva {
  ok: boolean;
  estado: string;
}

export interface CoordenadasPuntoEncuentro {
  latitud: number;
  longitud: number;
}

export interface ResultadoPuntoEncuentroReserva {
  ok: boolean;
  puntoEncuentro: string;
  puntoEncuentroActualizado: string;
  puntoEncuentroLatitud?: number | null;
  puntoEncuentroLongitud?: number | null;
  avisoCercaniaDisponible?: boolean;
}

export interface PasajeroGuardadoReserva extends PasajeroReserva {
  id: string;
  creado?: string;
  actualizado?: string;
}
