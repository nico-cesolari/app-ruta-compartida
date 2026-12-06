// Archivo: mobile/src/modules/identidad/application/SolicitarRecuperacionContrasena.ts
// ¿Para qué sirve? Expone la solicitud de recuperación de una contraseña.
// ¿Qué hace? Delega el envío del correo al backend, que protege la respuesta para no revelar si una cuenta existe.

import type { AuthRepository } from '../domain/AuthRepository';

/** Coordina el envío de una solicitud de recuperación de contraseña. */
export class RequestPasswordRecoveryUseCase {
  constructor(private readonly auth: AuthRepository) {}

  /** Solicita al backend iniciar el flujo de recuperación para el correo recibido. */
  ejecutar(correo: string): Promise<void> {
    return this.auth.solicitarRecuperacionContrasena(correo);
  }
}
