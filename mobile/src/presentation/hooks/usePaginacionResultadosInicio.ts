// Archivo: mobile/src/presentation/hooks/usePaginacionResultadosInicio.ts
/** Coordina la paginación visible y la carga incremental de resultados de Inicio. */
import { useCallback, useMemo, type Dispatch, type SetStateAction } from 'react';
import { obtenerElementosDePagina } from '../utils/Paginacion';

interface Props<T> {
  elementos: T[];
  paginaActual: number;
  setPaginaActual: Dispatch<SetStateAction<number>>;
  elementosPorPagina: number;
  hayMas: boolean;
  cargandoMas: boolean;
  cargarMas: () => Promise<boolean>;
  desplazarAResultados: () => void;
}

/** Mantiene fuera de la pantalla la lógica de páginas y paginación del backend. */
export function usePaginacionResultadosInicio<T>({
  elementos,
  paginaActual,
  setPaginaActual,
  elementosPorPagina,
  hayMas,
  cargandoMas,
  cargarMas,
  desplazarAResultados,
}: Props<T>) {
  const cantidadPaginasViajes = Math.max(
    1,
    Math.ceil(elementos.length / elementosPorPagina),
  );
  const paginaViajesSegura = Math.min(paginaActual, cantidadPaginasViajes);

  const viajesPaginaActual = useMemo(
    () => obtenerElementosDePagina(elementos, paginaViajesSegura, elementosPorPagina),
    [elementos, elementosPorPagina, paginaViajesSegura],
  );

  const primerViajeVisible = elementos.length === 0
    ? 0
    : (paginaViajesSegura - 1) * elementosPorPagina + 1;
  const ultimoViajeVisible = Math.min(
    paginaViajesSegura * elementosPorPagina,
    elementos.length,
  );

  const paginasViajesVisibles = useMemo(() => {
    const maximo = 5;
    const mitad = Math.floor(maximo / 2);
    let inicio = Math.max(1, paginaViajesSegura - mitad);
    const fin = Math.min(cantidadPaginasViajes, inicio + maximo - 1);
    inicio = Math.max(1, fin - maximo + 1);
    return Array.from({ length: fin - inicio + 1 }, (_, indice) => inicio + indice);
  }, [cantidadPaginasViajes, paginaViajesSegura]);

  const navegarPaginaViajes = useCallback(async (pagina: number) => {
    const destino = Math.max(1, pagina);
    if (destino <= cantidadPaginasViajes) {
      setPaginaActual(destino);
      desplazarAResultados();
      return;
    }

    if (destino !== cantidadPaginasViajes + 1 || !hayMas || cargandoMas) return;

    const seCargoSiguienteBloque = await cargarMas();
    if (seCargoSiguienteBloque) {
      setPaginaActual(destino);
      desplazarAResultados();
    }
  }, [
    cantidadPaginasViajes,
    hayMas,
    cargandoMas,
    cargarMas,
    desplazarAResultados,
    setPaginaActual,
  ]);

  return {
    cantidadPaginasViajes,
    paginaViajesSegura,
    viajesPaginaActual,
    primerViajeVisible,
    ultimoViajeVisible,
    paginasViajesVisibles,
    navegarPaginaViajes,
  };
}
