// Archivo: mobile/src/modules/reservas/presentation/hooks/useCancelacionSolicitudReserva.ts
import { useCallback, useState, type MutableRefObject } from 'react';
import type { SolicitudDto } from '../../data/dto/ReservasDtos';

interface OpcionesCancelacionSolicitud {
  solicitudesEnProcesoRef: MutableRefObject<Set<string>>;
  estaMontada: () => boolean;
  cancelarSolicitud: (solicitudId: string) => Promise<unknown>;
  recargar: () => Promise<unknown>;
}

/** Aísla la confirmación, el bloqueo anti doble envío y la actualización tras cancelar. */
export function useCancelacionSolicitudReserva({
  solicitudesEnProcesoRef,
  estaMontada,
  cancelarSolicitud,
  recargar,
}: OpcionesCancelacionSolicitud) {
  const [solicitudCancelando, setSolicitudCancelando] = useState<SolicitudDto | null>(null);
  const [cancelandoReserva, setCancelandoReserva] = useState(false);
  const [errorCancelacion, setErrorCancelacion] = useState<string | null>(null);

  const cancelar = useCallback((solicitud: SolicitudDto) => {
    if (solicitud.estado !== 'pendiente' && solicitud.estado !== 'aceptada') return;
    if (solicitudesEnProcesoRef.current.has(solicitud.id)) return;
    setErrorCancelacion(null);
    setSolicitudCancelando(solicitud);
  }, [solicitudesEnProcesoRef]);

  const confirmarCancelacion = useCallback(async () => {
    const solicitud = solicitudCancelando;
    if (!solicitud || cancelandoReserva || solicitudesEnProcesoRef.current.has(solicitud.id)) return;
    if (solicitud.estado !== 'pendiente' && solicitud.estado !== 'aceptada') return;

    solicitudesEnProcesoRef.current.add(solicitud.id);
    setCancelandoReserva(true);
    setErrorCancelacion(null);
    try {
      await cancelarSolicitud(solicitud.id);
    } catch (error) {
      if (estaMontada()) {
        setErrorCancelacion(error instanceof Error
          ? error.message
          : 'No se pudo cancelar la reserva. Intentá de nuevo.');
      }
      solicitudesEnProcesoRef.current.delete(solicitud.id);
      if (estaMontada()) setCancelandoReserva(false);
      return;
    }

    if (!estaMontada()) {
      solicitudesEnProcesoRef.current.delete(solicitud.id);
      return;
    }
    // La cancelación ya fue confirmada por el servidor: un fallo de refresco
    // no debe presentarse como si la cancelación hubiera fallado.
    setSolicitudCancelando(null);
    try {
      await recargar();
    } catch {
      if (estaMontada()) {
        setErrorCancelacion('La reserva se canceló, pero no pudimos actualizar el listado. Deslizá para actualizar.');
      }
    } finally {
      solicitudesEnProcesoRef.current.delete(solicitud.id);
      if (estaMontada()) setCancelandoReserva(false);
    }
  }, [
    cancelarSolicitud, cancelandoReserva, estaMontada, recargar,
    solicitudCancelando, solicitudesEnProcesoRef,
  ]);

  return {
    solicitudCancelando,
    cancelandoReserva,
    errorCancelacion,
    setSolicitudCancelando,
    setErrorCancelacion,
    cancelar,
    confirmarCancelacion,
  };
}
