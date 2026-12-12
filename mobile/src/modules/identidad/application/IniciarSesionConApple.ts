// Archivo: mobile/src/modules/identidad/application/IniciarSesionConApple.ts
import { AppError } from '../../../core/errors/AppError';
import type { Session } from '../domain/Session';
import type { AuthRepository } from '../domain/AuthRepository';
import type { IdentityProvider } from '../domain/IdentityProvider';

const VIGENCIA_TOKEN_PENDIENTE_MS = 5 * 60 * 1000;

export class SignInWithAppleUseCase {
  private tokenPendiente: { valor: string; venceEn: number } | null = null;

  constructor(
    private readonly identidad: IdentityProvider,
    private readonly auth: AuthRepository,
  ) {}

  async ejecutar(fechaNacimiento?: string): Promise<Session> {
    const token = this.obtenerTokenPendiente() ?? await this.identidad.iniciarSesion();
    try {
      const sesion = fechaNacimiento
        ? await this.auth.iniciarSesionConApple(token, fechaNacimiento)
        : await this.auth.iniciarSesionConApple(token);
      this.cancelarPendiente();
      return sesion;
    } catch (error) {
      if (error instanceof AppError && error.code === 'EDAD_REQUERIDA') {
        this.tokenPendiente = {
          valor: token,
          venceEn: Date.now() + VIGENCIA_TOKEN_PENDIENTE_MS,
        };
      } else {
        this.cancelarPendiente();
      }
      throw error;
    }
  }

  cancelarPendiente(): void {
    this.tokenPendiente = null;
  }

  private obtenerTokenPendiente(): string | null {
    if (!this.tokenPendiente) return null;
    if (this.tokenPendiente.venceEn <= Date.now()) {
      this.cancelarPendiente();
      return null;
    }
    return this.tokenPendiente.valor;
  }
}
