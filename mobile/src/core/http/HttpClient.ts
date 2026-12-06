/**
 * Archivo: mobile/src/core/http/HttpClient.ts
 * Responsabilidad: Abstrae capacidad transversal «http client».
 * Diseño de sistemas: Port and Adapter.
 * Principio SOLID: DIP: ocultar detalles de plataforma.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
/** Opciones opcionales por petición. */
export interface HttpRequestOptions {
  /** Cabeceras extra, por ejemplo Authorization. */
  headers?: Record<string, string>;
  /** Progreso real de cargas multipart (0..loaded/total), cuando el transporte lo admite. */
  onUploadProgress?: (loaded: number, total?: number) => void;
  signal?: AbortSignal;
}

/** Operaciones HTTP que la app necesita. */
export interface HttpClient {
  /** Invalida respuestas GET memorizadas si el adaptador implementa caché. */
  invalidarCache?(): void;
  /** Hace un GET y devuelve el cuerpo de la respuesta tipado como T. */
  get<T>(url: string, options?: HttpRequestOptions): Promise<T>;
  /** Hace un POST con un cuerpo JSON y devuelve la respuesta tipada como T. */
  post<T>(
    url: string,
    body?: unknown,
    options?: HttpRequestOptions,
  ): Promise<T>;
  /** Hace un PATCH con un cuerpo JSON y devuelve la respuesta tipada como T. */
  patch<T>(url: string, body?: unknown, options?: HttpRequestOptions): Promise<T>;
  /** Hace un PUT con un cuerpo JSON y devuelve la respuesta tipada como T. */
  put<T>(url: string, body?: unknown, options?: HttpRequestOptions): Promise<T>;
  /** Hace un DELETE y devuelve la respuesta tipada como T. */
  delete<T>(url: string, options?: HttpRequestOptions): Promise<T>;
}
