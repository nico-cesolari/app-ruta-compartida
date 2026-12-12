// Archivo: mobile/src/modules/actividades/application/TiposActividad.ts
/** Define los datos mínimos para construir una cronología de actividades de distintos módulos. */
export interface SolicitudActividad {
  id: string;
  creado: string;
  es_demo?: boolean | number;
  estado: string;
  fecha_salida?: string | null;
  viaje_id: string;
  origen?: string | null;
  destino?: string | null;
  conductor_nombre?: string | null;
  pasajero_nombre?: string | null;
}

export interface PaqueteActividad {
  id: string;
  creado: number;
  esDemo?: boolean | number;
  estado: string;
  viajeResumen?: string | null;
  descripcion?: string | null;
  destinatario?: string | null;
  tamano?: string | null;
}

export type ActividadCronologica<TSolicitud extends SolicitudActividad, TPaquete extends PaqueteActividad> =
  | { tipo: 'reserva'; fecha: number; solicitud: TSolicitud }
  | { tipo: 'envio'; fecha: number; paquete: TPaquete };

export interface DetalleViajeActividad {
  origen?: string | null;
  destino?: string | null;
  conductor_nombre?: string | null;
}

export type FiltroActividad = 'proximas' | 'pasadas' | 'canceladas';
