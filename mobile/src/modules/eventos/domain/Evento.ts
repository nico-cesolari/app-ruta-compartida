// Archivo: mobile/src/modules/eventos/domain/Evento.ts
/** Entidades y contratos propios del módulo Eventos. No representan DTO HTTP. */
export interface Evento {
  id: string;
  nombre: string;
  ubicacion: string;
  fechaInicio?: string | null;
  descripcion: string;
  imagenUrl?: string | null;
  icono?: string | null;
  esDemo?: boolean | number;
}

export interface ViajeDeEvento {
  id: string;
  sentido: 'IDA' | 'VUELTA';
  precioPorAsiento: number;
  origen: string;
  destino: string;
  fechaSalida: string;
  asientosDisponibles: number;
  conductorNombre: string;
}

export interface DetalleEvento {
  evento: Evento;
  viajes: ViajeDeEvento[];
}

export interface NuevoEvento {
  nombre: string;
  ubicacion: string;
  fechaInicio?: string;
  descripcion?: string;
  imagenUrl?: string;
  icono?: string;
}
