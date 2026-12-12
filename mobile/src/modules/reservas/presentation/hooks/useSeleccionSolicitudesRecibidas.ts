// Archivo: mobile/src/modules/reservas/presentation/hooks/useSeleccionSolicitudesRecibidas.ts
import { useCallback, useMemo, useState } from 'react';

type FiltroSolicitudes = 'pendientes' | 'confirmadas' | 'cerradas';

interface OpcionesSeleccion {
  filtro: FiltroSolicitudes;
  cambiarFiltro: (filtro: FiltroSolicitudes) => void;
  alSeleccionar?: () => void;
}

/** Centraliza selección individual, masiva y limpieza al cambiar el filtro. */
export function useSeleccionSolicitudesRecibidas({
  filtro,
  cambiarFiltro,
  alSeleccionar,
}: OpcionesSeleccion) {
  const [seleccionadas, setSeleccionadas] = useState<string[]>([]);

  const limpiarSeleccion = useCallback(() => setSeleccionadas([]), []);

  const sincronizarSeleccion = useCallback((idsDisponibles: readonly string[]) => {
    const disponibles = new Set(idsDisponibles.filter(id => typeof id === 'string' && id.trim()).map(id => id.trim()));
    setSeleccionadas(actuales => {
      const siguientes = actuales.filter(id => disponibles.has(id));
      return siguientes.length === actuales.length ? actuales : siguientes;
    });
  }, []);

  const cambiarSeleccion = useCallback((id: string) => {
    const idNormalizado = typeof id === 'string' ? id.trim() : '';
    if (!idNormalizado) return;
    alSeleccionar?.();
    setSeleccionadas(actuales =>
      actuales.includes(idNormalizado)
        ? actuales.filter(item => item !== idNormalizado)
        : [...actuales, idNormalizado],
    );
  }, [alSeleccionar]);

  const elegirFiltroSolicitudes = useCallback((nuevoFiltro: FiltroSolicitudes) => {
    if (nuevoFiltro === filtro) return;
    alSeleccionar?.();
    cambiarFiltro(nuevoFiltro);
    limpiarSeleccion();
  }, [alSeleccionar, cambiarFiltro, filtro, limpiarSeleccion]);

  const alternarSeleccionMasiva = useCallback((idsPendientes: string[]) => {
    const idsUnicos = Array.from(new Set(idsPendientes
      .filter(id => typeof id === 'string')
      .map(id => id.trim())
      .filter(Boolean)));
    if (idsUnicos.length === 0) return;
    alSeleccionar?.();
    setSeleccionadas(actuales => {
      const todasSeleccionadas = idsUnicos.every(id => actuales.includes(id));
      return todasSeleccionadas
        ? actuales.filter(id => !idsUnicos.includes(id))
        : Array.from(new Set([...actuales, ...idsUnicos]));
    });
  }, [alSeleccionar]);

  const idsSeleccionados = useMemo(() => new Set(seleccionadas), [seleccionadas]);

  return {
    seleccionadas,
    idsSeleccionados,
    limpiarSeleccion,
    sincronizarSeleccion,
    cambiarSeleccion,
    elegirFiltroSolicitudes,
    alternarSeleccionMasiva,
  };
}
