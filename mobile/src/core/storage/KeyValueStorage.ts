/**
 * Archivo: mobile/src/core/storage/KeyValueStorage.ts
 * Responsabilidad: Abstrae capacidad transversal «key value storage».
 * Diseño de sistemas: Port and Adapter.
 * Principio SOLID: DIP: ocultar detalles de plataforma.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
export interface KeyValueStorage {
  /** Devuelve el valor guardado para la clave, o null si no existe. */
  get(key: string): Promise<string | null>;
  /** Guarda (o reemplaza) el valor de la clave. */
  set(key: string, value: string): Promise<void>;
  /** Elimina la clave. */
  remove(key: string): Promise<void>;
}
