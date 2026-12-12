// Archivo: mobile/src/modules/identidad/data/AuthRemoteDataSource.ts
/**
 * Archivo: mobile/src/data/datasources/AuthRemoteDataSource.ts
 * Responsabilidad: Integra fuente externa «auth remote data source».
 * Diseño de sistemas: Gateway / Adapter.
 * Principio SOLID: DIP: encapsular detalles externos.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
import { HttpClient } from '../../../core/http/HttpClient';
import { Session } from '../domain/Session';
import { User } from '../domain/User';

/** Forma del usuario tal como lo devuelve el backend (snake_case). */
interface UsuarioDto {
  google_id: string;
  email: string;
  nombre: string;
  foto?: string | null;
  telefono?: string | null;
  ciudad?: string | null;
  bio?: string | null;
  nombre_confirmado?: boolean | number;
  fecha_nacimiento?: string | null;
}

/** Respuesta de POST /auth/google. */
interface AuthResponseDto {
  token: string;
  refresh_token: string;
  expires_in: number;
  usuario: UsuarioDto;
}

/** Convierte el DTO del backend (snake_case) en la entidad User (camelCase). */
export function usuarioDesdeDto(dto: UsuarioDto): User {
  return {
    googleId: dto.google_id,
    email: dto.email,
    nombre: dto.nombre,
    foto: dto.foto ?? undefined,
    telefono: dto.telefono ?? undefined,
    ciudad: dto.ciudad ?? undefined,
    bio: dto.bio ?? undefined,
    nombreConfirmado: Boolean(dto.nombre_confirmado),
    fechaNacimiento: dto.fecha_nacimiento ?? undefined,
  };
}

export type { UsuarioDto };

export class AuthRemoteDataSource {
  /** @param http Cliente HTTP (interfaz, no axios directamente). */
  constructor(private readonly http: HttpClient) {}

  /** Canjea el id_token de Google por un JWT propio y los datos del usuario. */
  autenticarConGoogle(idToken: string, fechaNacimiento?: string): Promise<Session> {
    return this.autenticar('/auth/google', {
      id_token: idToken,
      ...(fechaNacimiento ? { fecha_nacimiento: fechaNacimiento } : {}),
    });
  }
  /** Canjea el identityToken de Apple por un JWT propio (POST /auth/apple). */
  autenticarConApple(identityToken: string, fechaNacimiento?: string): Promise<Session> {
    return this.autenticar('/auth/apple', {
      identity_token: identityToken,
      ...(fechaNacimiento ? { fecha_nacimiento: fechaNacimiento } : {}),
    });
  }
  /** Solicita un código por correo; aún no crea la sesión. */
  async registrarConCorreo(
    correo: string, contrasena: string, fechaNacimiento: string,
  ): Promise<void> {
    await this.http.post<{ ok: boolean }>('/auth/register', {
      email: correo,
      password: contrasena,
      fecha_nacimiento: fechaNacimiento,
    });
  }
  /** Confirma el código recibido y persiste la sesión en quien llama. */
  confirmarRegistroConCorreo(correo: string, codigo: string): Promise<Session> {
    return this.autenticar('/auth/register/confirmar', { email: correo, codigo });
  }
  async reenviarCodigoRegistro(correo: string): Promise<void> {
    await this.http.post<{ ok: boolean }>('/auth/register/reenviar', { email: correo });
  }
  /** Inicia sesión con correo y contraseña (POST /auth/login). */
  iniciarSesionConCorreo(
    correo: string, contrasena: string, fechaNacimiento?: string,
  ): Promise<Session> {
    return this.autenticar('/auth/login', {
      email: correo,
      password: contrasena,
      ...(fechaNacimiento ? { fecha_nacimiento: fechaNacimiento } : {}),
    });
  }
  /** Solicita recuperación sin revelar si el correo pertenece a una cuenta. */
  async solicitarRecuperacionContrasena(correo: string): Promise<void> {
    await this.http.post<{ ok: boolean }>('/auth/password/recovery', { email: correo.trim() });
  }

  /** Consume el enlace de un solo uso y establece una nueva contraseña. */
  async restablecerContrasena(token: string, contrasena: string): Promise<void> {
    await this.http.post<{ ok: boolean }>('/auth/password/reset', {
      token,
      password: contrasena,
    });
  }

  /** Rota el refresh token de un solo uso y entrega una sesión renovada. */
  refrescarSesion(refreshToken: string): Promise<Session> {
    return this.autenticar('/auth/refresh', { refresh_token: refreshToken });
  }

  /** Revoca una familia si el access token ya venció. */
  revocarRefreshToken(refreshToken: string): Promise<void> {
    return this.http.post('/auth/refresh/revoke', { refresh_token: refreshToken });
  }

  /** Cierra todas las sesiones o, si el access venció, al menos este dispositivo. */
  async cerrarSesion(token: string | null, refreshToken: string | null): Promise<void> {
    if (!token) {
      if (refreshToken) await this.revocarRefreshToken(refreshToken);
      return;
    }
    try {
      await this.http.post<{ ok: boolean }>('/auth/logout', {}, {
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch (error) {
      if (!refreshToken) throw error;
      await this.revocarRefreshToken(refreshToken);
    }
  }

  /** Consulta GET /me con el JWT para validar la sesión y traer el usuario. */
  async obtenerUsuarioActual(token: string): Promise<User> {
    const dto = await this.http.get<UsuarioDto>('/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    return usuarioDesdeDto(dto);
  }
  /** Todas las rutas de autenticación responden con la misma forma. */
  private async autenticar(ruta: string, cuerpo: unknown): Promise<Session> {
    const dto = await this.http.post<AuthResponseDto>(ruta, cuerpo);
    return {
      token: dto.token,
      refreshToken: dto.refresh_token,
      usuario: usuarioDesdeDto(dto.usuario),
    };
  }
}
