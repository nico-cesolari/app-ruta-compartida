/**
 * Archivo: mobile/src/core/media/ImagePickerService.ts
 * Responsabilidad: Abstrae capacidad transversal «image picker service».
 * Diseño de sistemas: Port and Adapter.
 * Principio SOLID: DIP: ocultar detalles de plataforma.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
export interface ImagePickerService {
  /**
   * Abre la galería y devuelve la foto elegida como data URI
   * ("data:image/jpeg;base64,..."), ya reducida de tamaño.
   * Devuelve null si el usuario cancela.
   */
  elegirFoto(): Promise<string | null>;
  /** Abre el selector de imágenes con mayor resolución para leer una licencia. */
  elegirDocumento(): Promise<string | null>;
}
