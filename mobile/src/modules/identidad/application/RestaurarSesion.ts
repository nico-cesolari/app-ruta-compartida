// Archivo: mobile/src/modules/identidad/application/RestaurarSesion.ts
import type { Session } from '../domain/Session';
import type { AuthRepository } from '../domain/AuthRepository';

export class RestoreSessionUseCase {
  constructor(private readonly auth: AuthRepository) {}
  async ejecutar(): Promise<Session | null> {
    return this.auth.restaurarSesion();
  }
}
