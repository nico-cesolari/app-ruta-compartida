// Archivo: mobile/src/data/datasources/viajesApi/dto/PerfilesDtos.ts
export interface VehiculoConductorDto {
  id: string;
  marca_modelo: string;
  marca?: string | null;
  modelo?: string | null;
  version?: string | null;
  tipo_vehiculo: 'auto' | 'colectivo' | 'trafic' | 'camion';
  asientos_pasajeros?: number;
  anio: number;
  patente: string;
  color: string;
  foto_vehiculo: string | null;
  estado: 'activo' | 'baja';
  /** Solo los vehículos con patente verificada pueden publicarse. */
  estado_patente?: 'verificada' | 'pendiente_verificacion';
  /** @deprecated Campo legado; la app no utiliza vehículos predeterminados. */
  es_principal?: boolean;
  creado: string;
  actualizado: string;
  revision: number;
}

export interface PerfilConductorDto {
  /** marca_modelo se conserva para compatibilidad con publicaciones y fichas históricas. */
  marca_modelo: string;
  marca?: string | null;
  modelo?: string | null;
  version?: string | null;
  tipo_vehiculo?: 'auto' | 'colectivo' | 'trafic' | 'camion';
  asientos_pasajeros?: number;
  anio: number;
  patente: string;
  color: string;
  foto_vehiculo: string;
  creado?: string;
  actualizado?: string;
}

export interface ResenaPublicaDto {
  comentario: string;
  puntaje: number;
  fecha: string;
  nombre: string;
}

export interface PerfilPublicoDto {
  usuario_id: string;
  nombre: string;
  foto?: string | null;
  ciudad?: string | null;
  bio?: string | null;
  miembro_desde?: string | null;
  conductor_desde?: string | null;
  conductor_desde_referencial?: boolean;
  es_conductor: boolean;
  conductor_verificado: boolean;
  viajes_finalizados: number;
  valoracion_promedio?: number | null;
  cantidad_calificaciones: number;
  resenas: ResenaPublicaDto[];
  mochilero?: {
    insignia_visible: boolean;
    destinos_visitados: { id: string; nombre: string; localidad: string; provincia: string }[];
  } | null;
  vehiculo?: {
    marca_modelo: string;
    version?: string | null;
    anio: number;
    color: string;
    foto_vehiculo?: string | null;
  } | null;
}

export interface EstadoLicenciaDto {
  estado: 'pendiente' | 'validada' | 'vencida' | 'rechazada';
  vencimiento: string | null;
  nombre_completo?: string | null;
  motivo: string;
  validada_en?: string;
  habilitado_conductor?: boolean;
  requiere_renovacion?: boolean;
}
