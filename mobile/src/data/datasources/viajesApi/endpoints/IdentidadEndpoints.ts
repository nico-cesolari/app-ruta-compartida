// Archivo: mobile/src/data/datasources/viajesApi/endpoints/IdentidadEndpoints.ts
import type { AuthorizedApi } from '../../AuthorizedApi';
import type * as DTO from '../dto';

export function crearIdentidadEndpoints(api: AuthorizedApi) {
  return {
    async obtenerPerfilPublico(usuarioId: string): Promise<DTO.PerfilPublicoDto> {
      return api.get<DTO.PerfilPublicoDto>(
        `/usuarios/${encodeURIComponent(usuarioId)}/perfil-publico`,
      );
    },

    async eliminarCuenta(): Promise<{ ok: boolean; mensaje?: string }> {
      return api.delete<{ ok: boolean; mensaje?: string }>('/me');
    },

    registrarTokenPush(token: string, plataforma: 'ios' | 'android'): Promise<{ ok: boolean }> {
      return api.post('/me/push-token', { token, plataforma });
    },

    darDeBajaTokenPush(token: string): Promise<{ ok: boolean }> {
      return api.post('/me/push-token/baja', { token });
    },

    obtenerPerfilConductor(): Promise<DTO.PerfilConductorDto | null> {
      return api.get<DTO.PerfilConductorDto | null>('/me/perfil-conductor');
    },

    async guardarPerfilConductor(perfil: DTO.PerfilConductorDto): Promise<DTO.PerfilConductorDto> {
      const respuesta = await api.put<DTO.PerfilConductorDto>('/me/perfil-conductor', perfil);
      api.invalidarCache();
      return respuesta;
    },

    async listarVehiculosConductor(): Promise<DTO.VehiculoConductorDto[]> {
      const respuesta = await api.get<{ vehiculos: DTO.VehiculoConductorDto[] }>('/me/vehiculos');
      return respuesta.vehiculos;
    },

    async crearVehiculoConductor(datos: DTO.PerfilConductorDto): Promise<DTO.VehiculoConductorDto> {
      const respuesta = await api.post<DTO.VehiculoConductorDto>('/me/vehiculos', datos);
      api.invalidarCache();
      return respuesta;
    },

    async actualizarVehiculoConductor(
      vehiculoId: string,
      datos: Omit<DTO.PerfilConductorDto, 'foto_vehiculo'> & { foto_vehiculo?: string; revision: number },
    ): Promise<DTO.VehiculoConductorDto> {
      const respuesta = await api.put<DTO.VehiculoConductorDto>(
        `/me/vehiculos/${encodeURIComponent(vehiculoId)}`, datos,
      );
      api.invalidarCache();
      return respuesta;
    },

    async darDeBajaVehiculoConductor(vehiculoId: string): Promise<{ ok: boolean; estado: string }> {
      const respuesta = await api.delete<{ ok: boolean; estado: string }>(
        `/me/vehiculos/${encodeURIComponent(vehiculoId)}`,
      );
      api.invalidarCache();
      return respuesta;
    },

    async establecerVehiculoPrincipal(vehiculoId: string): Promise<DTO.VehiculoConductorDto> {
      const respuesta = await api.post<DTO.VehiculoConductorDto>(
        `/me/vehiculos/${encodeURIComponent(vehiculoId)}/principal`, {},
      );
      api.invalidarCache();
      return respuesta;
    },

    async reactivarVehiculoConductor(vehiculoId: string): Promise<DTO.VehiculoConductorDto> {
      const respuesta = await api.post<DTO.VehiculoConductorDto>(
        `/me/vehiculos/${encodeURIComponent(vehiculoId)}/reactivar`, {},
      );
      api.invalidarCache();
      return respuesta;
    },

    validarLicenciaConducir(imagen: string, consentimientoAnalisisIA: boolean): Promise<DTO.EstadoLicenciaDto> {
      return api.post<DTO.EstadoLicenciaDto>('/me/licencia-conducir', {
        imagen,
        consentimiento_analisis_ia: consentimientoAnalisisIA,
      });
    },

    obtenerLicenciaConducir(): Promise<DTO.EstadoLicenciaDto | null> {
      // La recuperación de una subida ambigua debe leer estado fresco, no una respuesta cacheada.
      api.invalidarCache();
      return api.get<DTO.EstadoLicenciaDto | null>('/me/licencia-conducir');
    },

    async obtenerRoles(): Promise<DTO.RolViajes[]> {
      const respuesta = await api.get<{ roles: DTO.RolViajes[] }>('/roles');
      return respuesta.roles;
    },

    async guardarRoles(roles: DTO.RolViajes[]): Promise<DTO.RolViajes[]> {
      const respuesta = await api.put<{ roles: DTO.RolViajes[] }>('/roles', { roles });
      return respuesta.roles;
    },
  };
}
