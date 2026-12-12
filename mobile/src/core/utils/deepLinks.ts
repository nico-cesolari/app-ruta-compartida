// Archivo: mobile/src/core/utils/deepLinks.ts
/**
 * Decodifica un segmento de un enlace profundo sin permitir que una secuencia
 * porcentual mal formada interrumpa la navegación de toda la aplicación.
 */
export function decodificarSegmentoDeepLink(valor: string): string | null {
  if (!valor) return null;
  try {
    const decodificado = decodeURIComponent(valor);
    return decodificado.length > 0 ? decodificado : null;
  } catch {
    return null;
  }
}
