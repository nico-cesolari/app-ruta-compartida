// Archivo: mobile/src/modules/identidad/application/RestablecerContrasena.ts
// ¿Para qué sirve? Expone el cambio de contraseña mediante un enlace de recuperación.
// ¿Qué hace? Envía el token y la nueva contraseña al backend, que valida su vigencia y los requisitos.

import type { AuthRepository } from '../domain/AuthRepository';

/** Coordina el restablecimiento de una contraseña. */
export class ResetPasswordUseCase {
  constructor(private readonly auth: AuthRepository) {}

  /** Delega el restablecimiento al servidor y propaga su resultado. */
  ejecutar(token: string, contrasena: string): Promise<void> {
    return this.auth.restablecerContrasena(token, contrasena);
  }
}
