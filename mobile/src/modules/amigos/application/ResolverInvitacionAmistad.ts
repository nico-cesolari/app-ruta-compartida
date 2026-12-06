// Archivo: mobile/src/modules/amigos/application/ResolverInvitacionAmistad.ts
// ¿Para qué sirve? Expone las acciones para responder una invitación de amistad.
// ¿Qué hace? Delega la aceptación o el rechazo al backend, que verifica vigencia, identidad y estado de la invitación.

import type { AmigosRepository } from '../domain/AmigosRepository';
import type { ResultadoAceptarInvitacion } from '../domain/Amistad';

/** Coordina la resolución de una invitación de amistad. */
export class ResolverInvitacionAmistadUseCase {
  constructor(private readonly repositorio: AmigosRepository) {}

  /** Solicita al backend aceptar la invitación y devuelve el resultado de la operación. */
  aceptar(codigo: string): Promise<ResultadoAceptarInvitacion> {
    return this.repositorio.aceptarInvitacion(codigo);
  }

  /** Solicita al backend rechazar la invitación. */
  rechazar(codigo: string): Promise<void> {
    return this.repositorio.rechazarInvitacion(codigo);
  }
}
