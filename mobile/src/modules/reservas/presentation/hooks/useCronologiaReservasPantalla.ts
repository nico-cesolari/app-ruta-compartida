// Archivo: mobile/src/modules/reservas/presentation/hooks/useCronologiaReservasPantalla.ts
import { useCallback, useEffect, useMemo, type Dispatch, type SetStateAction } from 'react';
import { LayoutAnimation } from 'react-native';
import {
  useCronologiaActividades,
  type DetalleViajeActividad,
  type PaqueteActividad,
  type SolicitudActividad,
} from '../../../actividades';
import { useLimpiarHistorialReservas } from './useLimpiarHistorialReservas';
import { useEstadoActividadReservas } from './useEstadoActividadReservas';

interface OpcionesCronologiaReservasPantalla<
  TSolicitud extends SolicitudActividad,
  TPaquete extends PaqueteActividad,
  TDetalle extends DetalleViajeActividad,
> {
  reservaEntradaId?: string | null;
  solicitudes: TSolicitud[];
  paquetes: TPaquete[];
  detallesViajes: Record<string, TDetalle>;
  mostrarDatosDemo: boolean;
  actualizarSolicitudes: Dispatch<SetStateAction<TSolicitud[]>>;
  limpiarEnServidor: () => Promise<unknown>;
  invalidarCache: () => void;
  recargar: (mostrarIndicador?: boolean) => Promise<void>;
  establecerError: (mensaje: string | null) => void;
}

/**
 * Coordina la cronología del pasajero y la limpieza de reservas cerradas.
 * Mantiene la lógica de actividad fuera de la pantalla y del módulo de transporte.
 */
export function useCronologiaReservasPantalla<
  TSolicitud extends SolicitudActividad,
  TPaquete extends PaqueteActividad,
  TDetalle extends DetalleViajeActividad,
>({
  reservaEntradaId,
  solicitudes,
  paquetes,
  detallesViajes,
  mostrarDatosDemo,
  actualizarSolicitudes,
  limpiarEnServidor,
  invalidarCache,
  recargar,
  establecerError,
}: OpcionesCronologiaReservasPantalla<TSolicitud, TPaquete, TDetalle>) {
  const estadoActividad = useEstadoActividadReservas();

  useEffect(() => {
    if (!reservaEntradaId) return;
    // La reserva recién enviada pertenece a Próximas.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    estadoActividad.cambiarFiltroActividad('proximas');
    estadoActividad.setBusquedaActividad('');
  }, [reservaEntradaId, estadoActividad.cambiarFiltroActividad]);

  const {
    actividades,
    actividadPasada,
    actividadesFiltradas,
  } = useCronologiaActividades({
    solicitudes,
    paquetes,
    mostrarDatosDemo,
    busqueda: estadoActividad.busquedaActividad,
    filtro: estadoActividad.filtroActividad,
    detallesViajes,
    ahora: estadoActividad.ahora,
  });

  // El historial que se limpia pertenece al módulo Reservas: los envíos cancelados
  // no deben habilitar una acción que solamente elimina solicitudes de reserva.
  const hayReservasCerradasParaLimpiar = useMemo(
    () => solicitudes.some(solicitud => (
      (mostrarDatosDemo || !Boolean(solicitud.es_demo))
      && (solicitud.estado === 'cancelada' || solicitud.estado === 'rechazada')
    )),
    [mostrarDatosDemo, solicitudes],
  );

  const animarCambioHistorial = useCallback(
    () => LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut),
    [],
  );
  const { limpiandoHistorial, limpiarHistorialCerrado } = useLimpiarHistorialReservas({
    solicitudes,
    actualizarSolicitudes,
    hayReservasCerradas: hayReservasCerradasParaLimpiar,
    limpiarEnServidor,
    invalidarCache,
    recargar,
    establecerError,
    animarCambio: animarCambioHistorial,
  });

  return {
    ...estadoActividad,
    actividades,
    actividadPasada,
    actividadesFiltradas,
    hayReservasCerradasParaLimpiar,
    limpiandoHistorial,
    limpiarHistorialCerrado,
  };
}
