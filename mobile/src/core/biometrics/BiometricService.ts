/**
 * Archivo: mobile/src/core/biometrics/BiometricService.ts
 * Responsabilidad: Abstrae capacidad transversal «biometric service».
 * Diseño de sistemas: Port and Adapter.
 * Principio SOLID: DIP: ocultar detalles de plataforma.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
// Contrato de autenticación biométrica (Face ID / huella).
export interface BiometricService {
  /** true si el dispositivo tiene biometría configurada. */
  disponible(): Promise<boolean>;
  /** Muestra el prompt; true si el usuario se autenticó. */
  autenticar(motivo: string): Promise<boolean>;
}