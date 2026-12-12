// Archivo: mobile/src/modules/reservas/presentation/hooks/useGestionBandejaReservas.ts
import { useCallback, useEffect, useRef, type Dispatch, type SetStateAction } from 'react';
import type { SolicitudDto } from '../../data/dto/ReservasDtos';
import type { ViajeDto } from '../../../viajes';
import {
  useEstadoBandejaReservas,
  type VistaReservas,
} from './useEstadoBandejaReservas';
import { useSeleccionSolicitudesRecibidas } from './useSeleccionSolicitudesRecibidas';
import { useDecisionSolicitudesRecibidas } from './useDecisionSolicitudesRecibidas';
import { useEditorSolicitudReserva } from './useEditorSolicitudReserva';
import { useCancelacionSolicitudReserva } from './useCancelacionSolicitudReserva';
import { usePuntoEncuentroReserva } from './usePuntoEncuentroReserva';
import type { useReservasServicios } from './useReservasServicios';

type SolicitudConResumen = SolicitudDto & { viajeResumen: string };
type ServiciosGestionReservas = Pick<
  ReturnType<typeof useReservasServicios>,
  | 'decidirSolicitudes'
  | 'obtenerViajeParaEditar'
  | 'modificarSolicitud'
  | 'cancelarSolicitud'
  | 'guardarPuntoEncuentro'
>;

interface OpcionesGestionBandejaReservas {
  reservaEntradaId?: string | null;
  vistaInicial: VistaReservas;
  viajeIdInicial?: string | null;
  navegacionId?: number;
  setMisSolicitudes: Dispatch<SetStateAction<SolicitudDto[]>>;
  solicitudesRecibidas: SolicitudConResumen[];
  setSolicitudesRecibidas: Dispatch<SetStateAction<SolicitudConResumen[]>>;
  detallesViajes: Record<string, ViajeDto>;
  setDetallesViajes: Dispatch<SetStateAction<Record<string, ViajeDto>>>;
  servicios: ServiciosGestionReservas;
  cargar: () => Promise<unknown>;
  mostrarFeedback: (titulo: string, mensaje: string) => void;
  mostrarToast: (mensaje: string) => void;
  emitirHapticaSeleccion: () => void;
}

/**
 * Compone los flujos de gestión de la bandeja del conductor y del pasajero.
 * Comparte el bloqueo por solicitud para evitar operaciones simultáneas incompatibles.
 */
export function useGestionBandejaReservas({
  reservaEntradaId,
  vistaInicial,
  viajeIdInicial,
  navegacionId,
  setMisSolicitudes,
  solicitudesRecibidas,
  setSolicitudesRecibidas,
  detallesViajes,
  setDetallesViajes,
  servicios,
  cargar,
  mostrarFeedback,
  mostrarToast,
  emitirHapticaSeleccion,
}: OpcionesGestionBandejaReservas) {
  const montadaRef = useRef(true);
  const estaMontada = useCallback(() => montadaRef.current, []);
  const bandeja = useEstadoBandejaReservas({ reservaEntradaId, vistaInicial, viajeIdInicial, navegacionId });
  const seleccion = useSeleccionSolicitudesRecibidas({
    filtro: bandeja.filtroSolicitudesRecibidas,
    cambiarFiltro: bandeja.setFiltroSolicitudesRecibidas,
    alSeleccionar: emitirHapticaSeleccion,
  });

  useEffect(() => {
    if (!reservaEntradaId) return;
    // La selección anterior ya no corresponde a la reserva recién creada.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    seleccion.limpiarSeleccion();
  }, [reservaEntradaId, seleccion.limpiarSeleccion]);

  useEffect(() => {
    // Si una solicitud deja de estar pendiente o desaparece del servidor,
    // también debe desaparecer de la selección visible y de las acciones masivas.
    seleccion.sincronizarSeleccion(
      solicitudesRecibidas
        .filter(solicitud => solicitud.estado === 'pendiente')
        .map(solicitud => solicitud.id),
    );
  }, [seleccion.sincronizarSeleccion, solicitudesRecibidas]);

  const decisiones = useDecisionSolicitudesRecibidas({
    solicitudes: solicitudesRecibidas,
    seleccionadas: seleccion.seleccionadas,
    decidirSolicitudes: servicios.decidirSolicitudes,
    estaMontada,
    cargar,
    mostrarFeedback,
    mostrarToast,
  });

  const editor = useEditorSolicitudReserva({
    detallesViajes,
    setDetallesViajes,
    setMisSolicitudes,
    solicitudesEnProcesoRef: decisiones.solicitudesEnProcesoRef,
    estaMontada,
    obtenerViaje: servicios.obtenerViajeParaEditar,
    modificarSolicitud: servicios.modificarSolicitud,
    recargar: cargar,
  });

  const cancelacion = useCancelacionSolicitudReserva({
    solicitudesEnProcesoRef: decisiones.solicitudesEnProcesoRef,
    estaMontada,
    cancelarSolicitud: servicios.cancelarSolicitud,
    recargar: cargar,
  });

  const puntoEncuentro = usePuntoEncuentroReserva({
    solicitudesEnProcesoRef: decisiones.solicitudesEnProcesoRef,
    estaMontada,
    guardarEnServidor: servicios.guardarPuntoEncuentro,
    actualizarSolicitudes: setSolicitudesRecibidas,
    mostrarFeedback,
    mostrarToast,
  });

  useEffect(() => {
    montadaRef.current = true;
    return () => {
      montadaRef.current = false;
      editor.invalidarConsulta();
    };
  }, [editor.invalidarConsulta]);

  return {
    bandeja,
    seleccion,
    decisiones,
    editor,
    cancelacion,
    puntoEncuentro,
  };
}
