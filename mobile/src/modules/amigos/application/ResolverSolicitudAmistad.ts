// Archivo: mobile/src/modules/amigos/application/ResolverSolicitudAmistad.ts
// ¿Para qué sirve? Expone las acciones para responder solicitudes de amistad recibidas.
// ¿Qué hace? Delega la aceptación o el rechazo al backend, que comprueba la solicitud y los permisos del usuario.

import type { AmigosRepository } from '../domain/AmigosRepository';

/** Coordina la resolución de una solicitud de amistad. */
export class ResolverSolicitudAmistadUseCase {
  constructor(private readonly repositorio: AmigosRepository) {}

  /** Solicita al backend aceptar la solicitud de amistad. */
  aceptar(id: string): Promise<void> {
    return this.repositorio.aceptarSolicitud(id);
  }

  /** Solicita al backend rechazar la solicitud de amistad. */
  rechazar(id: string): Promise<void> {
    return this.repositorio.rechazarSolicitud(id);
  }
}
