// Archivo: mobile/src/modules/mochileros/data/MochilerosRepositoryHttp.ts
/** Adaptador HTTP del dominio Mochileros. */
import type { AuthorizedApi } from '../../../data/datasources/AuthorizedApi';
import type {
  EstadoMochileros,
  MochilerosRepository,
  PerfilMochilero,
  RespuestaSeguimiento,
  UbicacionMochilero,
} from '../domain/Mochileros';

interface UbicacionHttp {
  latitud: number;
  longitud: number;
  precision_m: number;
}

export class MochilerosRepositoryHttp implements MochilerosRepository {
  constructor(private readonly api: AuthorizedApi) {}

  obtenerEstado(): Promise<EstadoMochileros> {
    return this.api.get<EstadoMochileros>('/mochileros/estado');
  }

  async actualizarPerfil(perfil: PerfilMochilero): Promise<void> {
    await this.api.put('/mochileros/perfil', {
      estilo: perfil.estilo,
      descripcion: perfil.descripcion,
      visibilidad: perfil.visibilidad,
      activo: perfil.activo,
      mostrar_insignia: perfil.mostrar_insignia,
      mostrar_destinos_visitados: perfil.mostrar_destinos_visitados,
    });
  }

  iniciarSeguimiento(destinoId: string, ubicacion: UbicacionMochilero): Promise<RespuestaSeguimiento> {
    return this.api.post<RespuestaSeguimiento>(
      `/mochileros/destinos/${encodeURIComponent(destinoId)}/seguimiento/iniciar`,
      this.aHttp(ubicacion),
    );
  }

  registrarPulso(destinoId: string, ubicacion: UbicacionMochilero): Promise<RespuestaSeguimiento> {
    return this.api.post<RespuestaSeguimiento>(
      `/mochileros/destinos/${encodeURIComponent(destinoId)}/seguimiento/pulso`,
      this.aHttp(ubicacion),
    );
  }

  async cancelarSeguimiento(destinoId: string): Promise<void> {
    await this.api.delete(`/mochileros/destinos/${encodeURIComponent(destinoId)}/seguimiento`);
  }

  private aHttp(ubicacion: UbicacionMochilero): UbicacionHttp {
    return {
      latitud: ubicacion.latitud,
      longitud: ubicacion.longitud,
      precision_m: ubicacion.precisionM,
    };
  }
}
