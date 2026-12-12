// Archivo: mobile/src/modules/soporte/domain/AyudaSoporte.ts
/** Contratos y tipos propios del centro de ayuda. */
export type MotivoSoporte =
  | 'Problema con un viaje'
  | 'Pago'
  | 'Cuenta'
  | 'Seguridad'
  | 'Sugerencia'
  | 'Solicitud de mejora'
  | 'Reclamo'
  | 'Problema técnico';

export type VistaAyuda = 'inicio' | 'contacto' | 'reporte' | 'legales';

export interface ViajeReportable {
  id: string;
  titulo: string;
  fecha: string;
  estado: string;
  rol: 'Conductor' | 'Pasajero';
}

export interface PreguntaFrecuente {
  id: string;
  tema: string;
  pregunta: string;
  respuesta: string;
}

/** Campos mínimos de los DTO de Viajes que necesita el centro de ayuda. */
export interface ViajeSoporteFuente {
  id: string;
  origen: string;
  destino: string;
  fecha_salida: string;
  fecha_salida_local?: string | null;
  estado?: string | null;
}

export interface SolicitudSoporteFuente {
  viaje_id: string;
  origen?: string | null;
  destino?: string | null;
  fecha_salida?: string | null;
  creado: string;
  estado: string;
}

export interface UsuarioSoporteContexto {
  nombre?: string | null;
  email?: string | null;
  googleId?: string | null;
}
