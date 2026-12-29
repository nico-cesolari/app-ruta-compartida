// Archivo: mobile/src/modules/viajes/data/dto/ViajesDtos.ts
// ¿Para qué sirve? Define los contratos de datos que el módulo Viajes recibe y envía a la API.
// ¿Qué hace? Agrupa los DTO de viajes, eventos, asientos, publicación y seguimiento.
export type RolViajes = 'conductor' | 'pasajero';


export type TipoVehiculo = 'auto' | 'colectivo' | 'trafic' | 'camion';


export interface EventoDto {
  id: string;
  nombre: string;
  ubicacion: string;
  fecha_inicio?: string | null;
  descripcion: string;
  imagen_url?: string | null;
  icono?: string | null;
  es_demo?: boolean | number;
}

export interface EventoViajesDto {
  evento: EventoDto;
  viajes: (ViajeDto & { sentido_evento: 'IDA' | 'VUELTA' })[];
}

export interface LayoutAsientoDto {
  id: string;
  etiqueta: string;
  rol: 'conductor' | 'pasajero';
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ViajeCompartidoPublicoDto {
  id: string;
  origen: string;
  destino: string;
  fecha_salida: string;
  fecha_salida_local?: string | null;
  asientos_totales: number;
  asientos_disponibles: number;
  precio_por_asiento: number;
  moneda_codigo?: string;
  moneda_simbolo?: string;
  moneda_decimales?: number;
  descripcion?: string;
  acepta_paquetes?: boolean | number;
  acepta_equipaje?: boolean | number;
  acepta_mascotas?: boolean | number;
  condiciones_mascotas?: string | null;
  acepta_bebes?: boolean | number;
  condiciones_bebes?: string | null;
  estado: 'publicado' | 'completo';
  conductor_nombre: string;
  conductor_foto?: string | null;
  conductor_viajes?: number;
  conductor_verificado?: boolean | number;
  valoracion?: number | null;
  conductor_calificaciones?: number;
  vehiculo_marca_modelo?: string | null;
  tipo_vehiculo?: TipoVehiculo | null;
  vehiculo_anio?: number | null;
  vehiculo_color?: string | null;
  vehiculo_version?: string | null;
  vehiculo_foto?: string | null;
  origen_evento_ubicacion?: string | null;
  destino_evento_ubicacion?: string | null;
}

export interface ViajeDto {
  id: string;
  conductor_id: string;
  conductor_nombre: string;
  conductor_foto?: string | null;
  fecha_salida: string;
  fecha_salida_local?: string | null;
  origen_tipo: 'lugar' | 'evento';
  origen: string;
  origen_evento_id?: string | null;
  origen_evento_ubicacion?: string | null;
  destino_tipo: 'lugar' | 'evento';
  destino: string;
  destino_evento_id?: string | null;
  destino_evento_ubicacion?: string | null;
  origen_evento_icono?: string | null;
  destino_evento_icono?: string | null;
  vehiculo_patente?: string | null;
  asientos_totales: number;
  asientos_disponibles: number;
  precio_por_asiento: number;
  moneda_codigo?: string;
  moneda_simbolo?: string;
  moneda_decimales?: number;
  precio_envio?: number | null;
  descripcion: string;
  acepta_paquetes: boolean | number;
  acepta_equipaje?: boolean | number;
  acepta_mascotas?: boolean | number;
  condiciones_mascotas?: string | null;
  acepta_bebes?: boolean | number;
  condiciones_bebes?: string | null;
  estado: string;
  valoracion?: number | null;
  conductor_calificaciones?: number;
  es_demo?: boolean | number;
  /** Duración aproximada en minutos; es opcional hasta que el backend la publique. */
  duracion_minutos?: number | null;
  conductor_viajes?: number;
  conductor_verificado?: boolean | number;
  vehiculo_marca_modelo?: string | null;
  tipo_vehiculo?: TipoVehiculo | null;
  vehiculo_anio?: number | null;
  vehiculo_color?: string | null;
  /** Versión capturada al publicar; no cambia al editar el vehículo del conductor. */
  vehiculo_version?: string | null;
  vehiculo_foto?: string | null;
  metodo_pago?: string | null;
  metodos_pago?: string[];
  layout_asientos?: LayoutAsientoDto[] | null;
  asientos_ocupados?: string[];
  asientos_ocupados_conductor?: string[];
  asientos_no_disponibles?: string[];
  asientos_reservados?: string[];
  asientos_reservados_pendientes?: string[];
  asientos_bloqueados?: string[];
  sentido_evento?: 'IDA' | 'VUELTA';
  origen_latitud?: number | null;
  origen_longitud?: number | null;
  destino_latitud?: number | null;
  destino_longitud?: number | null;
  reserva_automatica?: boolean | number;
  polyline_ruta?: string | null;
  paradas?: string[];
}

export interface RutaAlternativaPublicacionDto {
  id: string;
  etiqueta: string;
  distancia_metros: number;
  duracion_segundos: number;
  polyline: string;
  es_demo?: boolean;
}

export interface SugerenciaUbicacionPublicacionDto {
  place_id: string;
  titulo: string;
  detalle: string;
  texto: string;
}

export interface UbicacionPublicacionDto {
  id: string;
  nombre: string;
  provincia: string;
  etiqueta: string;
  direccion: string;
  direccion_completa: string;
  latitud: number;
  longitud: number;
}

export interface ParadaViajeDto {
  id: string;
  viaje_id: string;
  conductor_id: string;
  orden: number;
  nombre: string;
  latitud?: number | null;
  longitud?: number | null;
  estado: 'pendiente' | 'completada';
  creado: string;
  actualizado: string;
}

export interface CrearViaje {
  fecha_salida: string;
  /** Moneda que el usuario vio al cargar el precio; evita publicar con una configuración ya cambiada. */
  moneda_codigo?: string;
  tipo_vehiculo?: TipoVehiculo;
  /** Vehículo propio seleccionado para esta publicación. */
  vehiculo_id?: string;
  origen_tipo: 'lugar' | 'evento';
  origen?: string;
  origen_evento_id?: string;
  destino_tipo: 'lugar' | 'evento';
  destino?: string;
  destino_evento_id?: string;
  asientos_totales: number;
  precio_por_asiento: number;
  descripcion?: string;
  acepta_paquetes?: boolean;
  acepta_equipaje?: boolean;
  acepta_mascotas?: boolean;
  condiciones_mascotas?: string;
  acepta_bebes?: boolean;
  condiciones_bebes?: string;
  metodos_pago?: ('efectivo' | 'transferencia' | 'mercadopago')[];
  layout_asientos?: LayoutAsientoDto[];
  asientos_no_disponibles?: string[];
  asientos_ocupados_conductor?: string[];
  origen_latitud?: number;
  origen_longitud?: number;
  destino_latitud?: number;
  destino_longitud?: number;
  /** Paradas planificadas para el viaje. */
  paradas?: string[];
  reserva_automatica?: boolean;
  polyline_ruta?: string;
}

export interface SeguimientoViajeDto {
  viaje_id: string;
  activo: boolean;
  latitud?: number | null;
  longitud?: number | null;
  rumbo?: number | null;
  velocidad?: number | null;
  precision_m?: number | null;
  actualizado?: string | null;
  iniciado?: string | null;
  finalizado?: string | null;
  eta_segundos?: number | null;
  distancia_restante_m?: number | null;
  polyline?: string | null;
  fuente_eta?: string;
  destino_latitud?: number | null;
  destino_longitud?: number | null;
  estado_viaje: string;
}


/** Confirmaciones obligatorias del conductor antes de iniciar el seguimiento GPS. */
export interface ConfirmacionPrevencionViajeDto {
  cinturones: boolean;
  documentacion: boolean;
  luces: boolean;
  alcohol: boolean;
  menores: boolean;
  capacidad: boolean;
  velocidad: boolean;
  atencion: boolean;
  vehiculo: boolean;
}
