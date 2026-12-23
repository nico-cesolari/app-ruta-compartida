// Archivo: mobile/src/modules/viajes/data/ResumenConductorRepositoryHttp.ts
import type { ViajesApi } from '../../../data/datasources/ViajesApi';
import type {
  ResumenConductorRepository,
  SolicitudConductorResumen,
  ViajeConductorResumen,
} from '../domain/ResumenConductor';

/** Convierte la API de viajes al puerto de lectura del resumen de conductor. */
export class ResumenConductorRepositoryHttp implements ResumenConductorRepository {
  constructor(
    private readonly api: ViajesApi,
    private readonly obtenerSolicitudes: (viajeId: string) => Promise<Array<{ estado: string }>>,
  ) {}

  async listarViajes(): Promise<ViajeConductorResumen[]> {
    const viajes = await this.api.obtenerMisViajes();
    return viajes.map(viaje => ({
      id: viaje.id,
      estado: viaje.estado,
      origen: viaje.origen,
      destino: viaje.destino,
      fechaSalida: viaje.fecha_salida || viaje.fecha_salida_local || '',
    }));
  }

  async listarSolicitudes(viajeId: string): Promise<SolicitudConductorResumen[]> {
    const solicitudes = await this.obtenerSolicitudes(viajeId);
    return solicitudes.map(solicitud => ({ estado: solicitud.estado }));
  }

  async obtenerEstadoSeguimiento(viajeId: string): Promise<boolean> {
    const seguimiento = await this.api.obtenerUbicacionViaje(viajeId);
    return seguimiento.activo === true;
  }
}
