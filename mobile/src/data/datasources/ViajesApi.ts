// Archivo: mobile/src/data/datasources/ViajesApi.ts
/**
 * Fachada de compatibilidad para los gateways HTTP de la aplicación.
 * Cada grupo de endpoints vive en un módulo con una única responsabilidad.
 */
import type { AuthorizedApi } from './AuthorizedApi';
import {
  crearViajesEndpoints,
} from './viajesApi/endpoints/ViajesEndpoints';
import {
  crearPagosEndpoints,
} from './viajesApi/endpoints/PagosEndpoints';
import {
  crearIdentidadEndpoints,
} from './viajesApi/endpoints/IdentidadEndpoints';
import {
  crearCalificacionesEndpoints,
} from './viajesApi/endpoints/CalificacionesEndpoints';
import {
  crearMensajeriaEndpoints,
} from './viajesApi/endpoints/MensajeriaEndpoints';
import {
  crearNotificacionesEndpoints,
} from './viajesApi/endpoints/NotificacionesEndpoints';

export * from './viajesApi/dto';
export type { FiltrosViaje } from '../../domain/value-objects/FiltrosViaje';

export type ViajesApi =
  & ReturnType<typeof crearViajesEndpoints>
  & ReturnType<typeof crearPagosEndpoints>
  & ReturnType<typeof crearIdentidadEndpoints>
  & ReturnType<typeof crearCalificacionesEndpoints>
  & ReturnType<typeof crearMensajeriaEndpoints>
  & ReturnType<typeof crearNotificacionesEndpoints>
  & { invalidarCache(): void };

/**
 * Mantiene el contrato histórico de container.viajesApi.
 * La instancia solo compone métodos de los adaptadores especializados.
 */
class ViajesApiFacade {
  private readonly api: AuthorizedApi;

  constructor(api: AuthorizedApi) {
    this.api = api;
    Object.assign(
      this,
      crearViajesEndpoints(api),
      crearPagosEndpoints(api),
      crearIdentidadEndpoints(api),
      crearCalificacionesEndpoints(api),
      crearMensajeriaEndpoints(api),
      crearNotificacionesEndpoints(api),
    );
  }

  invalidarCache(): void {
    this.api.invalidarCache();
  }
}

export const ViajesApi = ViajesApiFacade as unknown as {
  new (api: AuthorizedApi): ViajesApi;
};
