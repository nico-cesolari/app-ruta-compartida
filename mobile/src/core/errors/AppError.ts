/**
 * Archivo: mobile/src/core/errors/AppError.ts
 * Responsabilidad: Abstrae capacidad transversal «app error».
 * Diseño de sistemas: Port and Adapter.
 * Principio SOLID: DIP: ocultar detalles de plataforma.
 */
/** Códigos que identifican el tipo de error. */
export type AppErrorCode =
  | 'CANCELADO'
  | 'EN_PROGRESO'
  | 'RED'
  | 'NO_AUTORIZADO'
  | 'EDAD_REQUERIDA'
  | 'VALIDACION'
  | 'PERMISO_DENEGADO'
  | 'NO_ENCONTRADO'
  | 'CONFLICTO'
  | 'LIMITE'
  | 'SERVIDOR'
  | 'DESCONOCIDO';

/** Error de aplicación con código, mensaje legible y datos opcionales. */
export class AppError extends Error {
  readonly code: AppErrorCode;
  readonly detalles?: unknown;

  constructor(
    message: string,
    code: AppErrorCode = 'DESCONOCIDO',
    detalles?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.detalles = detalles;
  }
}