/**
 * Archivo: mobile/src/core/errors/AppError.ts
 * Responsabilidad: Abstrae capacidad transversal «app error».
 * Diseño de sistemas: Port and Adapter.
 * Principio SOLID: DIP: ocultar detalles de plataforma.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
/** Códigos que identifican el tipo de error. */
export type AppErrorCode =
  | 'CANCELADO' // la operación fue cancelada explícitamente
  | 'EN_PROGRESO' // ya hay una operación corriendo
  | 'RED' // no hay conexión / backend caído
  | 'NO_AUTORIZADO' // token inválido o vencido
  | 'EDAD_REQUERIDA' // verificar edad antes de crear una cuenta social
  | 'VALIDACION' // datos ingresados inválidos
  | 'PERMISO_DENEGADO' // el usuario no tiene permiso para esta acción
  | 'NO_ENCONTRADO' // el recurso solicitado ya no existe
  | 'CONFLICTO' // la operación no coincide con el estado actual
  | 'LIMITE' // se alcanzó un límite de uso o frecuencia
  | 'SERVIDOR' // fallo inesperado del servicio remoto
  | 'DESCONOCIDO';

/** Error de aplicación con código y mensaje legible. */
export class AppError extends Error {
  /** Código para que el código decida qué hacer según el tipo de error. */
  readonly code: AppErrorCode;

  /**
   * @param message Texto para mostrar al usuario.
   * @param code Tipo de error (por defecto DESCONOCIDO).
   */
  constructor(message: string, code: AppErrorCode = 'DESCONOCIDO') {
    super(message);
    this.name = 'AppError';
    this.code = code;
  }
}
