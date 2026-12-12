// Archivo: mobile/src/presentation/utils/Paginacion.ts
/** Utilidades comunes para dividir resultados en páginas visibles. */
export function obtenerElementosDePagina<T>(
  elementos: T[],
  pagina: number,
  elementosPorPagina = 10,
): T[] {
  const tamanoSolicitado = Number.isFinite(elementosPorPagina) && elementosPorPagina > 0
    ? Math.floor(elementosPorPagina)
    : 10;
  const tamano = Math.max(1, tamanoSolicitado);
  const paginaNormalizada = Number.isFinite(pagina)
    ? Math.max(1, Math.floor(pagina))
    : 1;
  const inicio = (paginaNormalizada - 1) * tamano;
  return elementos.slice(inicio, inicio + tamano);
}
