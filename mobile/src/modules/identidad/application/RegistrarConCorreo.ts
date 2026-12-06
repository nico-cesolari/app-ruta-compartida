// Archivo: mobile/src/modules/identidad/application/RegistrarConCorreo.ts
// ¿Para qué sirve? Expone el registro y la verificación de cuentas mediante correo.
// ¿Qué hace? Delega el registro, la confirmación del código y su reenvío al backend.

import type { AuthRepository } from '../domain/AuthRepository';
import type { Session } from '../domain/Session';

/** Coordina el registro de una cuenta mediante correo electrónico. */
export class RegisterWithEmailUseCase {
  constructor(private readonly auth: AuthRepository) {}

  /** Solicita al backend iniciar el registro y enviar el código de verificación. */
  ejecutar(correo: string, contrasena: string, fechaNacimiento: string): Promise<void> {
    return this.auth.registrarConCorreo(correo, contrasena, fechaNacimiento);
  }

  /** Delega la confirmación del código y devuelve la sesión creada. */
  confirmar(correo: string, codigo: string): Promise<Session> {
    return this.auth.confirmarRegistroConCorreo(correo, codigo);
  }

  /** Solicita al backend reenviar el código del registro pendiente. */
  reenviar(correo: string): Promise<void> {
    return this.auth.reenviarCodigoRegistro(correo);
  }
}
