// Archivo: mobile/src/data/datasources/AuthorizedApi.ts
/** Cliente HTTP autenticado con renovación concurrente de credenciales. */
import { AppError } from '../../core/errors/AppError';
import { HttpClient, HttpRequestOptions } from '../../core/http/HttpClient';
import { KeyValueStorage } from '../../core/storage/KeyValueStorage';

interface RefreshResponse {
  token: string;
  refresh_token: string;
}

export class AuthorizedApi {
  private refreshEnCurso: Promise<string | null> | null = null;

  constructor(
    private readonly http: HttpClient,
    private readonly storage: KeyValueStorage,
    private readonly claveToken: string,
    private readonly claveRefreshToken: string = 'refresh_token_sesion',
  ) {}

  /** Borra lecturas cacheadas al cerrar sesión o renovar credenciales. */
  invalidarCache(): void {
    this.http.invalidarCache?.();
  }

  /** Consulta recursos que el backend publica explícitamente sin sesión, como los viajes compartidos. */
  getPublic<T>(url: string): Promise<T> {
    return this.http.get<T>(url, {
      headers: { Accept: 'application/json' },
    });
  }

  /** Ejecuta GET autenticado sin cache compartida cuando la llamada es cancelable. */
  get<T>(url: string, options?: HttpRequestOptions): Promise<T> {
    return this.ejecutarAutorizado(token => this.http.get<T>(url, {
      ...options,
      headers: { ...options?.headers, ...this.cabeceras(token) },
    }), options?.signal);
  }

  post<T>(url: string, body?: unknown, options?: HttpRequestOptions): Promise<T> {
    return this.ejecutarAutorizado(token =>
      this.http.post<T>(url, body, {
        ...options,
        headers: { ...options?.headers, ...this.cabeceras(token) },
      }),
    );
  }

  patch<T>(url: string, body?: unknown): Promise<T> {
    return this.ejecutarAutorizado(token =>
      this.http.patch<T>(url, body, { headers: this.cabeceras(token) }),
    );
  }

  put<T>(url: string, body?: unknown): Promise<T> {
    return this.ejecutarAutorizado(token =>
      this.http.put<T>(url, body, { headers: this.cabeceras(token) }),
    );
  }

  delete<T>(url: string): Promise<T> {
    return this.ejecutarAutorizado(token =>
      this.http.delete<T>(url, { headers: this.cabeceras(token) }),
    );
  }

  /** Ejecuta una sola renovación compartida y repite la petición original una vez. */
  private async ejecutarAutorizado<T>(
    peticion: (token: string) => Promise<T>,
    signal?: AbortSignal,
  ): Promise<T> {
    this.verificarConsultaActiva(signal);
    const token = await this.storage.get(this.claveToken);
    this.verificarConsultaActiva(signal);
    if (!token) {
      if (__DEV__) {
        console.warn('[AUTH] No se encontró el token de acceso en SecureStore.', {
          clave: this.claveToken,
        });
      }
      throw new AppError('Tu sesión venció. Iniciá sesión de nuevo.', 'NO_AUTORIZADO');
    }
    try {
      return await peticion(token);
    } catch (error) {
      this.verificarConsultaActiva(signal);
      if (!(error instanceof AppError) || error.code !== 'NO_AUTORIZADO') {
        throw error;
      }
      const tokenActual = await this.storage.get(this.claveToken);
      this.verificarConsultaActiva(signal);
      if (tokenActual && tokenActual !== token) {
        return peticion(tokenActual);
      }
      const nuevoToken = await this.renovarToken();
      this.verificarConsultaActiva(signal);
      if (!nuevoToken) throw error;
      return peticion(nuevoToken);
    }
  }

  /** Impide que una petición cancelada continúe después de esperar la credencial. */
  private verificarConsultaActiva(signal?: AbortSignal): void {
    if (signal?.aborted) {
      throw new AppError('La consulta fue cancelada.', 'CANCELADO');
    }
  }

  /** Comparte el refresh entre todas las solicitudes que vencen en paralelo. */
  private renovarToken(): Promise<string | null> {
    if (!this.refreshEnCurso) {
      this.refreshEnCurso = this.renovarUnaVez().finally(() => {
        this.refreshEnCurso = null;
      });
    }
    return this.refreshEnCurso;
  }

  /** Rota credenciales de forma atómica desde el punto de vista del cliente. */
  private async renovarUnaVez(): Promise<string | null> {
    const refreshToken = await this.storage.get(this.claveRefreshToken);
    if (!refreshToken) return null;

    try {
      const respuesta = await this.http.post<RefreshResponse>(
        '/auth/refresh',
        { refresh_token: refreshToken },
      );
      const refreshActual = await this.storage.get(this.claveRefreshToken);
      if (refreshActual !== refreshToken) {
        return this.storage.get(this.claveToken);
      }
      await this.storage.set(this.claveRefreshToken, respuesta.refresh_token);
      await this.storage.set(this.claveToken, respuesta.token);
      this.invalidarCache();
      return respuesta.token;
    } catch (error) {
      if (!(error instanceof AppError) || error.code !== 'NO_AUTORIZADO') {
        throw error;
      }
      await Promise.all([
        this.storage.remove(this.claveToken),
        this.storage.remove(this.claveRefreshToken),
      ]);
      this.invalidarCache();
      return null;
    }
  }

  private cabeceras(token: string): Record<string, string> {
    return { Authorization: `Bearer ${token}` };
  }
}
