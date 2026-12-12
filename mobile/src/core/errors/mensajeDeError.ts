// Archivo: mobile/src/core/errors/mensajeDeError.ts
import { AppError } from './AppError';

/** Devuelve el mensaje de un error de dominio o un texto seguro de respaldo. */
export function mensajeDeError(error: unknown, porDefecto: string): string {
  return error instanceof AppError ? error.message : porDefecto;
}
