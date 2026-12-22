// Archivo: mobile/src/modules/mochileros/domain/Mochileros.ts
/** Contratos de perfil viajero, destinos y medallas. */
export type EstiloViaje = 'aventura' | 'tranquilo' | 'cultural' | 'naturaleza' | 'equilibrado';
export type VisibilidadMochilero = 'privado' | 'amigos' | 'publico';

export interface PerfilMochilero {
  estilo: EstiloViaje;
  descripcion: string;
  visibilidad: VisibilidadMochilero;
  activo: boolean;
  mostrar_insignia: boolean;
  mostrar_destinos_visitados: boolean;
  actualizado?: string;
}

export interface DestinoMochilero {
  id: string;
  nombre: string;
  localidad: string;
  provincia: string;
  visitado: boolean;
  visitado_en: string | null;
}

export interface MedallaMochilero {
  id: string;
  nombre: string;
  destino_id: string;
  desbloqueada: boolean;
  desbloqueada_en: string | null;
}

export interface EstadoMochileros {
  perfil: PerfilMochilero;
  destinos: DestinoMochilero[];
  medallas: MedallaMochilero[];
  destinos_visitados: number;
  total_destinos: number;
}

export interface UbicacionMochilero {
  latitud: number;
  longitud: number;
  precisionM: number;
}

export interface RespuestaSeguimiento {
  estado: 'en_progreso' | 'visitado';
  sesion_id?: string;
  segundos_requeridos?: number;
  segundos_transcurridos?: number;
  segundos_restantes?: number;
  destino_id?: string;
  confirmado_en?: string;
}

export interface MochilerosRepository {
  obtenerEstado(): Promise<EstadoMochileros>;
  actualizarPerfil(perfil: PerfilMochilero): Promise<void>;
  iniciarSeguimiento(destinoId: string, ubicacion: UbicacionMochilero): Promise<RespuestaSeguimiento>;
  registrarPulso(destinoId: string, ubicacion: UbicacionMochilero): Promise<RespuestaSeguimiento>;
  cancelarSeguimiento(destinoId: string): Promise<void>;
}
