/**
 * Archivo: mobile/src/core/http/AxiosHttpClient.ts
 * Responsabilidad: Abstrae capacidad transversal «axios http client».
 * Diseño de sistemas: Port and Adapter.
 * Principio SOLID: DIP: ocultar detalles de plataforma.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
import axios, { AxiosInstance } from 'axios';
import * as Crypto from 'expo-crypto';
import { AppError } from '../errors/AppError';
import { AppConfig } from '../config/AppConfig';
import { HttpClient, HttpRequestOptions } from './HttpClient';

type EntradaCache = { valor: unknown; venceEn: number; staleHasta: number };

const MAX_ENTRADAS_CACHE = 128;
const TTL_CACHE_NORMAL_MS = 45_000;
const TTL_CACHE_CAMBIANTE_MS = 8_000;
const TTL_CACHE_LISTADOS_MS = 18_000;
/** Tiempo adicional máximo para mostrar la última lectura si falla la red. */
const MAX_STALE_CACHE_MS = 120_000;
/** Reintentos automáticos solo para lecturas idempotentes y fallos transitorios. */
const MAX_REINTENTOS_GET = 2;
const RETRASO_INICIAL_REINTENTO_GET_MS = 250;

export class AxiosHttpClient implements HttpClient {
  /** Instancia de axios ya configurada con la URL base y el timeout. */
  private readonly instancia: AxiosInstance;

  /** Respuestas de lectura reutilizables durante la navegación. Solo viven en memoria. */
  private readonly cache = new Map<string, EntradaCache>();
  /** Evita repetir simultáneamente la misma lectura de un mismo usuario. */
  private readonly solicitudesEnCurso = new Map<string, Promise<unknown>>();
  private revisionCache = 0;

  /**
   * @param baseURL URL base del backend.
   * @param timeoutMs Tiempo máximo de espera por petición.
   */
  constructor(baseURL: string, timeoutMs: number) {
    this.instancia = axios.create({
      baseURL,
      timeout: timeoutMs,
      headers: {
        'X-App-Version': AppConfig.appVersion,
        'X-App-Platform': AppConfig.appPlatform,
      },
    });
  }

  /**
   * GET con caché por usuario y vencimiento corto para mantener las pantallas ágiles.
   * Las peticiones abortables no usan caché para respetar el ciclo de vida del llamador.
   */
  async get<T>(url: string, options?: HttpRequestOptions): Promise<T> {
    const peticion = () => this.ejecutarLectura<T>(
      () => this.instancia.get<T>(url, { headers: options?.headers, signal: options?.signal }),
      options?.signal,
    );

    if (options?.signal) return peticion();

    const clave = await this.claveCache(url, options?.headers ?? {});
    const ahora = Date.now();
    const existente = this.cache.get(clave);
    if (existente && existente.venceEn > ahora) {
      // LRU: la lectura reciente pasa al final del mapa.
      this.cache.delete(clave);
      this.cache.set(clave, existente);
      return Promise.resolve(existente.valor as T);
    }

    const enCurso = this.solicitudesEnCurso.get(clave);
    if (enCurso) return enCurso as Promise<T>;

    const revision = this.revisionCache;
    let tarea: Promise<T>;
    tarea = peticion()
      .then(valor => {
        // Una respuesta iniciada antes de una mutación no puede resembrar la caché.
        const ttl = this.ttlPara(url);
        if (revision === this.revisionCache && ttl > 0) this.guardarCache(clave, valor, ttl);
        return valor;
      })
      .catch((error: unknown) => {
        // Si solo se cayó la red, conservamos la última lectura en pantalla.
        // Nunca ocultamos fallos de autorización o errores funcionales con datos viejos.
        if (revision === this.revisionCache && existente && Date.now() <= existente.staleHasta
          && error instanceof AppError && error.code === 'RED') {
          return existente.valor as T;
        }
        throw error;
      })
      .finally(() => {
        if (this.solicitudesEnCurso.get(clave) === tarea) {
          this.solicitudesEnCurso.delete(clave);
        }
      });

    this.solicitudesEnCurso.set(clave, tarea);
    return tarea;
  }

  /** Descarta la caché después de acciones explícitas de actualización o cambio de sesión. */
  invalidarCache(): void {
    this.revisionCache += 1;
    this.cache.clear();
    this.solicitudesEnCurso.clear();
  }

  private async claveCache(url: string, cabeceras: Record<string, string>): Promise<string> {
    // Canonizamos para que el orden de las cabeceras no genere entradas duplicadas.
    // La huella criptográfica evita colisiones prácticas entre tokens de sesiones distintas.
    // Solo se conserva el digest en la clave de caché en memoria; nunca el token en texto plano.
    const representacion = Object.entries(cabeceras)
      .map(([nombre, valor]) => [nombre.toLocaleLowerCase(), String(valor).trim()] as const)
      .sort(([nombreA, valorA], [nombreB, valorB]) =>
        nombreA.localeCompare(nombreB) || valorA.localeCompare(valorB),
      )
      .map(([nombre, valor]) => `${nombre}:${valor}`)
      .join('\\n');
    const huella = await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      representacion,
    );
    return `${huella}:${url}`;
  }

  private ttlPara(url: string): number {
    const ruta = url.split('?')[0].toLocaleLowerCase();

    // GPS y seguimiento no se memorizan: su frescura es más importante que ahorrar una consulta.
    if (/\/(seguimiento|ubicacion|ubicacion-tiempo-real)(\/|$)/.test(ruta)) return 0;

    if (/\/(notificaciones|mensajes|conversaciones|ubicacion-tiempo-real|mis-solicitudes|estado-sena)(\/|$)|\/chat\//.test(ruta)) {
      return TTL_CACHE_CAMBIANTE_MS;
    }
    if (/\/mis-viajes-conductor(\/|$)/.test(ruta)) return TTL_CACHE_LISTADOS_MS;

    // Los detalles individuales pueden incluir asientos disponibles: vencen antes que los listados.
    if (/\/viajes\/[^/]+$/.test(ruta)) return 5_000;
    if (/\/(viajes|solicitudes|reservas|paquetes)(\/|$)/.test(ruta)) {
      return TTL_CACHE_LISTADOS_MS;
    }
    return TTL_CACHE_NORMAL_MS;
  }

  private guardarCache(clave: string, valor: unknown, ttl: number): void {
    this.cache.delete(clave);
    const venceEn = Date.now() + ttl;
    this.cache.set(clave, { valor, venceEn, staleHasta: venceEn + MAX_STALE_CACHE_MS });
    while (this.cache.size > MAX_ENTRADAS_CACHE) {
      const masAntigua = this.cache.keys().next().value;
      if (masAntigua === undefined) break;
      this.cache.delete(masAntigua);
    }
  }

  /** POST tipado con cuerpo JSON. Convierte cualquier fallo en AppError. */
  async post<T>(
    url: string,
    body?: unknown,
    options?: HttpRequestOptions,
  ): Promise<T> {
    const resultado = await this.ejecutar(() =>
      this.instancia.post<T>(url, body, { headers: options?.headers, signal: options?.signal, onUploadProgress: options?.onUploadProgress ? evento => options.onUploadProgress?.(evento.loaded, evento.total) : undefined }),
    );
    this.invalidarCache();
    return resultado;
  }

  /** PATCH tipado con cuerpo JSON. */
  async patch<T>(url: string, body?: unknown, options?: HttpRequestOptions): Promise<T> {
    const resultado = await this.ejecutar(() =>
      this.instancia.patch<T>(url, body, { headers: options?.headers, signal: options?.signal }),
    );
    this.invalidarCache();
    return resultado;
  }

  /** PUT tipado con cuerpo JSON. */
  async put<T>(url: string, body?: unknown, options?: HttpRequestOptions): Promise<T> {
    const resultado = await this.ejecutar(() =>
      this.instancia.put<T>(url, body, { headers: options?.headers, signal: options?.signal }),
    );
    this.invalidarCache();
    return resultado;
  }

  /** DELETE tipado. */
  async delete<T>(url: string, options?: HttpRequestOptions): Promise<T> {
    const resultado = await this.ejecutar(() =>
      this.instancia.delete<T>(url, { headers: options?.headers, signal: options?.signal }),
    );
    this.invalidarCache();
    return resultado;
  }

  /**
   * Reintenta GET ante cortes de red o errores 5xx transitorios.
   * No reintenta errores funcionales ni operaciones que puedan modificar datos.
   */
  private async ejecutarLectura<T>(
    peticion: () => Promise<{ data: T }>,
    signal?: AbortSignal,
  ): Promise<T> {
    let reintentos = 0;

    while (true) {
      try {
        return await this.ejecutar(peticion);
      } catch (error) {
        const reintentable = error instanceof AppError
          && (error.code === 'SERVIDOR' || error.code === 'RED');
        if (!reintentable || signal?.aborted || reintentos >= MAX_REINTENTOS_GET) {
          throw error;
        }

        const retraso = RETRASO_INICIAL_REINTENTO_GET_MS * (2 ** reintentos);
        await this.esperarReintento(retraso, signal);
        reintentos += 1;
      }
    }
  }

  /** Espera cancelable: al salir de pantalla no inicia otra petición de red. */
  private esperarReintento(retrasoMs: number, signal?: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
      if (signal?.aborted) {
        reject(new AppError('La consulta fue cancelada.', 'CANCELADO'));
        return;
      }

      let temporizador: ReturnType<typeof setTimeout>;
      const cancelar = () => {
        clearTimeout(temporizador);
        signal?.removeEventListener('abort', cancelar);
        reject(new AppError('La consulta fue cancelada.', 'CANCELADO'));
      };

      temporizador = setTimeout(() => {
        signal?.removeEventListener('abort', cancelar);
        resolve();
      }, retrasoMs);
      signal?.addEventListener('abort', cancelar, { once: true });
    });
  }

  /** Ejecuta la petición y traduce cualquier fallo a AppError (un solo lugar). */
  private async ejecutar<T>(peticion: () => Promise<{ data: T }>): Promise<T> {
    try {
      return (await peticion()).data;
    } catch (error) {
      throw this.traducirError(error);
    }
  }

  /**
   * Transforma un error de axios en un AppError con mensaje en español.
   * - Sin respuesta del servidor → problema de red.
   * - 401 → no autorizado.
   * - Los estados HTTP se traducen a mensajes seguros y localizados; nunca se muestra detail del servidor.
   */
  private traducirError(error: unknown): AppError {
    if (
      typeof error === 'object'
      && error !== null
      && 'code' in error
      && (error as { code?: unknown }).code === 'ERR_CANCELED'
    ) {
      return new AppError('La consulta fue cancelada.', 'CANCELADO');
    }
    if (!axios.isAxiosError(error)) {
      return new AppError('Ocurrió un error inesperado.');
    }
    if (!error.response) {
      if (__DEV__) console.warn('[HTTP] No se pudo conectar con el servidor.', {
        url: error.config?.url,
        baseURL: error.config?.baseURL,
        error: error.message,
      });
      return new AppError(
        'No pudimos conectar con el servicio. Revisá tu conexión e intentá nuevamente.',
        'RED',
      );
    }

    const estado = error.response.status;
    const ruta = error.config?.url ?? '';
    if (estado === 401 && __DEV__) {
      const cuerpo = error.response.data as { detail?: unknown } | undefined;
      const detalle = typeof cuerpo?.detail === 'string'
        ? cuerpo.detail.slice(0, 240)
        : undefined;
      console.warn('[HTTP] El servidor rechazó la sesión (401).', {
        endpoint: ruta,
        baseURL: error.config?.baseURL,
        detalle,
      });
    }
    if (estado === 428) {
      return new AppError(
        'Necesitamos confirmar tu edad antes de crear la cuenta.',
        'EDAD_REQUERIDA',
      );
    }
    if (estado === 400 || estado === 422) {
      return new AppError(
        'Revisá los datos ingresados e intentá nuevamente.',
        'VALIDACION',
      );
    }
    if (estado === 401) {
      let rutaNormalizada = ruta.split('?')[0];
      while (rutaNormalizada.endsWith('/')) {
        rutaNormalizada = rutaNormalizada.slice(0, -1);
      }
      const coincideRuta = (esperada: string) =>
        rutaNormalizada === esperada || rutaNormalizada.endsWith(esperada);

      // Un 401 durante el login no es una sesión vencida: todavía no hay sesión.
      if (coincideRuta('/auth/login')) {
        return new AppError(
          'El correo o la contraseña no son correctos.',
          'VALIDACION',
        );
      }
      if (coincideRuta('/auth/google') || coincideRuta('/auth/apple')) {
        const proveedor = coincideRuta('/auth/google') ? 'Google' : 'Apple';
        return new AppError(
          `No pudimos validar tu identidad con ${proveedor}. Revisá la configuración e intentá nuevamente.`,
          'VALIDACION',
        );
      }
      if (coincideRuta('/auth/register/confirmar')) {
        return new AppError(
          'El código de verificación no es válido o venció.',
          'VALIDACION',
        );
      }
      if (coincideRuta('/auth/password/reset')) {
        return new AppError(
          'El enlace de recuperación venció o ya fue utilizado.',
          'VALIDACION',
        );
      }
      return new AppError(
        'Tu sesión venció. Iniciá sesión de nuevo.',
        'NO_AUTORIZADO',
      );
    }
    if (estado === 403) {
      return new AppError(
        'No tenés permiso para realizar esta acción.',
        'PERMISO_DENEGADO',
      );
    }
    if (estado === 404) {
      return new AppError(
        'No encontramos la información que buscás. Actualizá e intentá nuevamente.',
        'NO_ENCONTRADO',
      );
    }
    if (estado === 409) {
      const rutaNormalizada = ruta.split('?')[0].replace(/\/+$/, '');
      const cuerpo = error.response.data as {
        detail?: unknown;
      } | undefined;
      const detalle = cuerpo?.detail;

      if (
        rutaNormalizada.endsWith('/roles')
        && typeof detalle === 'object'
        && detalle !== null
      ) {
        const datos = detalle as {
          codigo?: unknown;
          cantidad?: unknown;
        };

        if (
          datos.codigo === 'viajes_asociados'
          && typeof datos.cantidad === 'number'
          && Number.isSafeInteger(datos.cantidad)
          && datos.cantidad > 0
        ) {
          return new AppError(
            'No se pudo desactivar el rol Conductor.',
            'CONFLICTO',
            {
              codigo: 'viajes_asociados',
              cantidad: datos.cantidad,
            },
          );
        }
      }

      return new AppError(
        'Esta acción ya no está disponible porque la información cambió. Actualizá e intentá nuevamente.',
        'CONFLICTO',
      );
    }
    if (estado === 429) {
      const ruta = error.config?.url ?? '';
      if (/\/solicitudes-viaje(?:\?|$)/.test(ruta)) {
        return new AppError(
          'Ya alcanzaste el máximo de 3 alertas por día. Podés volver a publicar mañana.',
          'LIMITE',
        );
      }
      return new AppError(
        'Estás realizando demasiadas acciones. Esperá un momento e intentá nuevamente.',
        'LIMITE',
      );
    }
    if (estado >= 500) {
      let rutaNormalizada = ruta.split('?')[0];
      while (rutaNormalizada.endsWith('/')) {
        rutaNormalizada = rutaNormalizada.slice(0, -1);
      }
      if (estado === 503 && rutaNormalizada.endsWith('/viajes/rutas/alternativas')) {
        const cuerpo = error.response.data as { detail?: unknown } | undefined;
        const detalle = typeof cuerpo?.detail === 'string' ? cuerpo.detail.trim() : '';
        // Este endpoint solo devuelve mensajes fijos y seguros del adaptador de Google Routes.
        if (detalle && detalle.length <= 240) {
          return new AppError(detalle, 'SERVIDOR');
        }
      }
      if (__DEV__) console.warn('[HTTP] Error del servidor.', {
        url: error.config?.url,
        status: estado,
      });
      return new AppError(
        'Tuvimos un problema en el servidor. Intentá nuevamente en unos minutos.',
        'SERVIDOR',
      );
    }

    return new AppError('No pudimos completar la acción. Intentá nuevamente.');
  }
}
