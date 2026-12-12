// Archivo: mobile/src/modules/viajes/domain/ResumenConductor.ts
/** Modelo de lectura del resumen operativo del conductor. */
export interface ViajeProximoConductor {
  id?: string;
  origen: string;
  destino: string;
  fechaSalida: string;
  /** Indica si el GPS del recorrido está activo según el servidor. */
  enCurso?: boolean;
}

export interface ResumenConductor {
  proximoViaje: ViajeProximoConductor | null;
  solicitudesPendientes: number;
  /** Indica si se pudieron consultar las solicitudes de todos los viajes activos. */
  solicitudesPendientesCompleto: boolean;
}

export interface ViajeConductorResumen {
  id: string;
  estado: string;
  origen: string;
  destino: string;
  fechaSalida: string;
}

export interface SolicitudConductorResumen {
  estado: string;
}

/** Puerto específico para reunir el resumen del conductor sin acoplar la aplicación al HTTP. */
export interface ResumenConductorRepository {
  listarViajes(): Promise<ViajeConductorResumen[]>;
  listarSolicitudes(viajeId: string): Promise<SolicitudConductorResumen[]>;
  obtenerEstadoSeguimiento?(viajeId: string): Promise<boolean>;
}
