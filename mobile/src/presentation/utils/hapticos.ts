/**
 * Archivo: mobile/src/presentation/utils/hapticos.ts
 * Responsabilidad: Define configuración de herramienta «hapticos».
 * Diseño de sistemas: Configuración declarativa versionada.
 * Principio SOLID: SRP: un objetivo por archivo.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
import * as Haptics from 'expo-haptics';

/** Vibración de selección suave; si el dispositivo no ofrece haptics, no interrumpe el flujo. */
export function hapticoSeleccion(): void {
  void Haptics.selectionAsync().catch(() => undefined);
}
