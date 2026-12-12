// Archivo: mobile/src/modules/reservas/presentation/hooks/useEstadoActividadReservas.ts
import { useCallback, useEffect, useState } from 'react';

export type FiltroActividadReservas = 'proximas' | 'pasadas' | 'canceladas';

const ESPERA_MONTAJE_ACTIVIDADES_MS = 250;

/**
 * Estado de presentación y montaje diferido de la cronología de reservas.
 * No consulta servicios ni conoce entidades de infraestructura.
 */
export function useEstadoActividadReservas() {
  const [filtroActividad, setFiltroActividad] = useState<FiltroActividadReservas>('proximas');
  const [busquedaActividad, setBusquedaActividad] = useState('');
  const [ahora, setAhora] = useState(() => Date.now());
  const [montajeActividadesListo, setMontajeActividadesListo] = useState(true);

  const cambiarFiltroActividad = useCallback((nuevoFiltro: FiltroActividadReservas) => {
    if (nuevoFiltro === filtroActividad) return;
    setMontajeActividadesListo(false);
    setFiltroActividad(nuevoFiltro);
  }, [filtroActividad]);

  useEffect(() => {
    if (montajeActividadesListo) return;
    // La lista se monta cuando el hilo queda ocioso, con un límite para evitar bloqueos.
    const completarMontaje = () => setMontajeActividadesListo(true);
    const hayPlanificadorIdle = typeof globalThis.requestIdleCallback === 'function';
    const tarea = hayPlanificadorIdle
      ? globalThis.requestIdleCallback(
        completarMontaje,
        { timeout: ESPERA_MONTAJE_ACTIVIDADES_MS },
      )
      : setTimeout(completarMontaje, 0);

    return () => {
      if (hayPlanificadorIdle) {
        // Algunas plataformas exponen requestIdleCallback antes que su cancelador.
        if (typeof globalThis.cancelIdleCallback === 'function') {
          globalThis.cancelIdleCallback(tarea as number);
        }
      } else {
        clearTimeout(tarea as ReturnType<typeof setTimeout>);
      }
    };
  }, [filtroActividad, montajeActividadesListo]);

  useEffect(() => {
    const intervalo = setInterval(() => setAhora(Date.now()), 60_000);
    return () => clearInterval(intervalo);
  }, []);

  return {
    filtroActividad,
    setFiltroActividad,
    busquedaActividad,
    setBusquedaActividad,
    ahora,
    montajeActividadesListo,
    cambiarFiltroActividad,
  };
}
