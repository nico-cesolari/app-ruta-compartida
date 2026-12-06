/**
 * Archivo: mobile/src/core/utils/versiones.ts
 * Responsabilidad: Abstrae capacidad transversal («versiones»).
 * Diseño de sistemas: Port and Adapter.
 * Principio SOLID: DIP: esconder SDK concretos detrás de contratos.
 * @ruta-compartida-doc:v1:start
 * Diseño: Utilidad pura: compara versiones sin depender del componente que toma la decisión de actualización.
 * Diseño: Separación de política y mecanismo: esta función compara valores; el flujo de actualización decide qué hacer con el resultado.
 * Diseño: Pruebas unitarias: no requiere SDK ni UI y permite cubrir casos límite con entradas deterministas.
 * @ruta-compartida-doc:v1:end
 */
/**
 * Compara versiones numéricas separadas por puntos.
 * Los sufijos prerelease/build se ignoran para conservar la política actual de la app.
 */
export function compararVersiones(a: string, b: string): number {
  const parsear = (version: string) => version.trim().split(/[+-]/, 1)[0].split('.')
    .map(parte => Number.parseInt(parte, 10) || 0);
  const versionA = parsear(a);
  const versionB = parsear(b);
  for (let i = 0; i < Math.max(versionA.length, versionB.length, 3); i += 1) {
    const diferencia = (versionA[i] ?? 0) - (versionB[i] ?? 0);
    if (diferencia !== 0) return diferencia > 0 ? 1 : -1;
  }
  return 0;
}
