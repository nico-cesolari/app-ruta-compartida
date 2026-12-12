// Archivo: mobile/src/presentation/components/asientos/SeleccionAsientos.ts
/**
 * Responsabilidad: aplica reglas de selección, límites y totales de plazas.
 */
export function alternarAsientoSeleccionado(
  seleccionados: string[],
  id: string,
  maximo: number,
  noDisponibles: ReadonlySet<string> = new Set<string>(),
): string[] {
  if (seleccionados.includes(id)) return seleccionados.filter(actual => actual !== id);
  if (noDisponibles.has(id) || seleccionados.length >= Math.max(0, maximo)) return seleccionados;
  return [...seleccionados, id];
}

export function calcularTotalAsientos(cantidad: number, precioPorAsiento: number): number {
  const cantidadValida = Number.isFinite(cantidad) ? Math.max(0, Math.floor(cantidad)) : 0;
  const precioValido = Number.isFinite(precioPorAsiento) ? Math.max(0, precioPorAsiento) : 0;
  return cantidadValida * precioValido;
}

export function validarSeleccionAsientos(seleccionados: string[], maximo: number): string | null {
  if (seleccionados.length === 0) return 'Elegí al menos un asiento.';
  if (seleccionados.length > maximo) return `Podés elegir hasta ${maximo} asientos.`;
  return null;
}
