// Archivo: mobile/src/core/utils/texto.ts
/** Normaliza texto libre para búsquedas tolerantes a acentos y diferencias de mayúsculas. */
export function normalizarTextoBusqueda(valor: string): string {
  return valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-AR').trim();
}

/** Comprueba si un texto contiene el término normalizado. */
export function coincideTextoBusqueda(texto: string, busqueda: string): boolean {
  const termino = normalizarTextoBusqueda(busqueda);
  return !termino || normalizarTextoBusqueda(texto).includes(termino);
}
