// Archivo: mobile/src/modules/identidad/data/AuthRepositoryImpl.ts
/** Implementa la persistencia local y la renovación de sesiones remotas. */
import { AppError } from '../../../core/errors/AppError';
import { KeyValueStorage } from '../../../core/storage/KeyValueStorage';
import { Session } from '../domain/Session';
import { AuthRepository } from '../domain/AuthRepository';
import { AuthRemoteDataSource } from './AuthRemoteDataSource';

export class AuthRepositoryImpl implements AuthRepository {
  constructor(
    private readonly remoto: AuthRemoteDataSource,
    private readonly storage: KeyValueStorage,
    private readonly claveToken: string,
    private readonly claveRefreshToken: string,
  ) {}

  async iniciarSesionConGoogle(idToken: string, fechaNacimiento?: string): Promise<Session> {
    return this.persistir(await this.remoto.autenticarConGoogle(idToken, fechaNacimiento));
  }

  async iniciarSesionConApple(idToken: string, fechaNacimiento?: string): Promise<Session> {
    return this.persistir(await this.remoto.autenticarConApple(idToken, fechaNacimiento));
  }

  async iniciarSesionConCorreo(
    correo: string, contrasena: string, fechaNacimiento?: string,
  ): Promise<Session> {
    return this.persistir(
      await this.remoto.iniciarSesionConCorreo(correo, contrasena, fechaNacimiento),
    );
  }

  registrarConCorreo(correo: string, contrasena: string, fechaNacimiento: string): Promise<void> {
    return this.remoto.registrarConCorreo(correo, contrasena, fechaNacimiento);
  }

  async confirmarRegistroConCorreo(correo: string, codigo: string): Promise<Session> {
    return this.persistir(await this.remoto.confirmarRegistroConCorreo(correo, codigo));
  }

  reenviarCodigoRegistro(correo: string): Promise<void> {
    return this.remoto.reenviarCodigoRegistro(correo);
  }

  solicitarRecuperacionContrasena(correo: string): Promise<void> {
    return this.remoto.solicitarRecuperacionContrasena(correo);
  }

  restablecerContrasena(token: string, contrasena: string): Promise<void> {
    return this.remoto.restablecerContrasena(token, contrasena);
  }

  /** Valida el access token y lo renueva si venció sin perder sesiones de red válidas. */
  async restaurarSesion(): Promise<Session | null> {
    const token = await this.storage.get(this.claveToken);
    const refreshToken = await this.storage.get(this.claveRefreshToken);
    if (!token && !refreshToken) return null;

    if (token) {
      try {
        const usuario = await this.remoto.obtenerUsuarioActual(token);
        return { token, refreshToken: refreshToken ?? undefined, usuario };
      } catch (error) {
        if (!(error instanceof AppError) || error.code !== 'NO_AUTORIZADO') {
          throw error;
        }
      }
    }

    if (!refreshToken) {
      await this.limpiarCredenciales();
      return null;
    }
    try {
      return await this.persistir(await this.remoto.refrescarSesion(refreshToken));
    } catch (error) {
      if (!(error instanceof AppError) || error.code !== 'NO_AUTORIZADO') {
        throw error;
      }
      await this.limpiarCredenciales();
      return null;
    }
  }

  /** Revoca sesiones remotas cuando es posible y siempre limpia ambos secretos locales. */
  async cerrarSesion(): Promise<void> {
    try {
      const [token, refreshToken] = await Promise.all([
        this.storage.get(this.claveToken),
        this.storage.get(this.claveRefreshToken),
      ]);
      if (token || refreshToken) {
        await this.remoto.cerrarSesion(token, refreshToken);
      }
    } catch {
      // Un fallo de lectura segura o de red nunca debe saltar la limpieza local.
    } finally {
      await this.limpiarCredenciales();
    }
  }

  /** Guarda ambos secretos en el almacenamiento seguro del dispositivo. */
  private async persistir(sesion: Session): Promise<Session> {
    if (sesion.refreshToken) {
      await this.storage.set(this.claveRefreshToken, sesion.refreshToken);
    } else {
      await this.storage.remove(this.claveRefreshToken);
    }
    await this.storage.set(this.claveToken, sesion.token);
    return sesion;
  }

  /** Elimina access y refresh tokens, incluidos los almacenamientos legados. */
  private async limpiarCredenciales(): Promise<void> {
    await Promise.all([
      this.storage.remove(this.claveToken),
      this.storage.remove(this.claveRefreshToken),
    ]);
  }
}
