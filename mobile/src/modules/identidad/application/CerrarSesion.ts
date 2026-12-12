// Archivo: mobile/src/modules/identidad/application/CerrarSesion.ts
import type { AuthRepository } from '../domain/AuthRepository';
import type { IdentityProvider } from '../domain/IdentityProvider';

export class SignOutUseCase {
  constructor(
    private readonly identidad: IdentityProvider,
    private readonly auth: AuthRepository,
  ) {}

  async ejecutar(): Promise<void> {
    await this.auth.cerrarSesion();
    try {
      await this.identidad.cerrarSesion();
    } catch {
      // La sesión local ya está cerrada: el proveedor externo es mejor esfuerzo.
    }
  }
}
