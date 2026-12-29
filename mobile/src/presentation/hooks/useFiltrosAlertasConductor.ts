// Archivo: mobile/src/presentation/hooks/useFiltrosAlertasConductor.ts
/** Estado y reglas de filtrado de alertas recibidas por el conductor. */
import { useMemo, useState } from 'react';
import type { AlertaRuta } from '../utils/TiposSolicitudesViaje';
import {
  agruparAlertasPorDemanda,
  claveDesdeFecha,
  fechaDesdeClave,
  filtrarAlertasPorBusquedaYFecha,
} from '../utils/SolicitudesViaje.utils';

export type CampoFechaFiltro = 'desde' | 'hasta';

interface Props {
  alertas: AlertaRuta[];
  esConductor: boolean;
}

/** Mantiene búsqueda, rango inclusivo y agrupación fuera del JSX de la pantalla. */
export function useFiltrosAlertasConductor({ alertas, esConductor }: Props) {
  const [busqueda, setBusqueda] = useState('');
  const [fechaDesdeFiltro, setFechaDesdeFiltro] = useState('');
  const [fechaHastaFiltro, setFechaHastaFiltro] = useState('');
  const [campoFechaFiltro, setCampoFechaFiltro] = useState<CampoFechaFiltro | null>(null);
  const [fechaTemporalFiltro, setFechaTemporalFiltro] = useState(() => new Date());

  const alertasFiltradas = useMemo(() => (
    esConductor
      ? filtrarAlertasPorBusquedaYFecha(alertas, busqueda, fechaDesdeFiltro, fechaHastaFiltro)
      : []
  ), [alertas, busqueda, esConductor, fechaDesdeFiltro, fechaHastaFiltro]);

  const gruposAlertas = useMemo(
    () => agruparAlertasPorDemanda(alertasFiltradas),
    [alertasFiltradas],
  );

  const abrirSelectorFechaFiltro = (campo: CampoFechaFiltro) => {
    const actual = campo === 'desde' ? fechaDesdeFiltro : fechaHastaFiltro;
    setFechaTemporalFiltro(actual ? fechaDesdeClave(actual) : new Date());
    setCampoFechaFiltro(campo);
  };

  const confirmarFechaFiltro = () => {
    if (!campoFechaFiltro) return;

    const seleccion = claveDesdeFecha(fechaTemporalFiltro);
    if (campoFechaFiltro === 'desde') {
      setFechaDesdeFiltro(seleccion);
      if (fechaHastaFiltro && seleccion > fechaHastaFiltro) setFechaHastaFiltro(seleccion);
    } else {
      setFechaHastaFiltro(seleccion);
      if (fechaDesdeFiltro && seleccion < fechaDesdeFiltro) setFechaDesdeFiltro(seleccion);
    }
    setCampoFechaFiltro(null);
  };

  const limpiarFiltrosAlertas = () => {
    setBusqueda('');
    setFechaDesdeFiltro('');
    setFechaHastaFiltro('');
  };

  return {
    busqueda,
    setBusqueda,
    fechaDesdeFiltro,
    fechaHastaFiltro,
    campoFechaFiltro,
    setCampoFechaFiltro,
    fechaTemporalFiltro,
    setFechaTemporalFiltro,
    alertasFiltradas,
    gruposAlertas,
    filtrosActivos: Boolean(busqueda || fechaDesdeFiltro || fechaHastaFiltro),
    abrirSelectorFechaFiltro,
    confirmarFechaFiltro,
    limpiarFiltrosAlertas,
  };
}
