// Archivo: mobile/src/modules/actividades/presentation/hooks/useCronologiaActividades.ts
import { useCallback, useMemo } from 'react';
import {
  actividadEstaCancelada,
  actividadEstaPasada,
  filtrarActividades,
} from '../../application/FiltrarActividades';
import { prepararCronologiaActividades } from '../../application/PrepararCronologiaActividades';
import type {
  ActividadCronologica,
  DetalleViajeActividad,
  FiltroActividad,
  PaqueteActividad,
  SolicitudActividad,
} from '../../application/TiposActividad';

export interface OpcionesCronologiaActividades<
  TSolicitud extends SolicitudActividad,
  TPaquete extends PaqueteActividad,
> {
  solicitudes: TSolicitud[];
  paquetes: TPaquete[];
  mostrarDatosDemo: boolean;
  busqueda: string;
  filtro: FiltroActividad;
  detallesViajes: Record<string, DetalleViajeActividad>;
  ahora: number;
}

/** Deriva la cronología de lectura, sus filtros y los estados temporales de cada actividad. */
export function useCronologiaActividades<
  TSolicitud extends SolicitudActividad,
  TPaquete extends PaqueteActividad,
>({
  solicitudes,
  paquetes,
  mostrarDatosDemo,
  busqueda,
  filtro,
  detallesViajes,
  ahora,
}: OpcionesCronologiaActividades<TSolicitud, TPaquete>) {
  const actividades = useMemo(
    () => prepararCronologiaActividades(solicitudes, paquetes, mostrarDatosDemo),
    [solicitudes, paquetes, mostrarDatosDemo],
  );
  const actividadPasada = useCallback(
    (actividad: ActividadCronologica<TSolicitud, TPaquete>) => actividadEstaPasada(actividad, ahora),
    [ahora],
  );
  const actividadesFiltradas = useMemo(() => filtrarActividades(
    actividades,
    { busqueda, filtro, detallesViajes, ahora },
  ), [actividades, busqueda, filtro, detallesViajes, ahora]);
  const hayActividadesCerradas = actividadesFiltradas.some(actividad =>
    actividadEstaCancelada(actividad),
  );

  return { actividades, actividadPasada, actividadesFiltradas, hayActividadesCerradas };
}
