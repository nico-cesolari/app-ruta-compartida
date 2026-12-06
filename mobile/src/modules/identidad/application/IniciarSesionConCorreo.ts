// Archivo: mobile/src/modules/identidad/application/IniciarSesionConCorreo.ts
// ¿Para qué sirve? Expone el inicio de sesión con correo y contraseña.
// ¿Qué hace? Delega las credenciales al backend a través del repositorio y devuelve la sesión emitida.

import type { Session } from '../domain/Session';
import type { AuthRepository } from '../domain/AuthRepository';

/** Coordina el inicio de sesión mediante correo electrónico. */
export class SignInWithEmailUseCase {
  constructor(private readonly auth: AuthRepository) {}

  /** Envía las credenciales al servidor y devuelve la sesión autenticada. */
  ejecutar(correo: string, contrasena: string, fechaNacimiento?: string): Promise<Session> {
    return fechaNacimiento
      ? this.auth.iniciarSesionConCorreo(correo, contrasena, fechaNacimiento)
      : this.auth.iniciarSesionConCorreo(correo, contrasena);
  }
}
