// Archivo: mobile/src/modules/reservas/presentation/hooks/useLimpiarHistorialReservas.ts
import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';

interface OpcionesLimpiarHistorial<TSolicitud extends { estado: string }> {
  solicitudes: TSolicitud[];
  actualizarSolicitudes: Dispatch<SetStateAction<TSolicitud[]>>;
  hayReservasCerradas: boolean;
  limpiarEnServidor: () => Promise<unknown>;
  invalidarCache: () => void;
  recargar: (mostrarIndicador?: boolean) => Promise<void>;
  establecerError: (mensaje: string | null) => void;
  animarCambio: () => void;
}

/** Ejecuta la limpieza del historial con actualización optimista y rollback ante fallos. */
export function useLimpiarHistorialReservas<TSolicitud extends { estado: string }>({
  solicitudes,
  actualizarSolicitudes,
  hayReservasCerradas,
  limpiarEnServidor,
  invalidarCache,
  recargar,
  establecerError,
  animarCambio,
}: OpcionesLimpiarHistorial<TSolicitud>) {
  const [limpiandoHistorial, setLimpiandoHistorial] = useState(false);
  const operacionActivaRef = useRef(false);
  const montadoRef = useRef(true);

  useEffect(() => {
    montadoRef.current = true;
    return () => { montadoRef.current = false; };
  }, []);

  const limpiarHistorialCerrado = useCallback(async () => {
    if (!montadoRef.current || operacionActivaRef.current || !hayReservasCerradas) return;
    operacionActivaRef.current = true;
    setLimpiandoHistorial(true);
    establecerError(null);
    const solicitudesAnteriores = solicitudes;
    animarCambio();
    actualizarSolicitudes(actuales =>
      actuales.filter(solicitud => !['cancelada', 'rechazada'].includes(solicitud.estado)),
    );
    try {
      try {
        await limpiarEnServidor();
      } catch (error) {
        if (montadoRef.current) {
          animarCambio();
          actualizarSolicitudes(solicitudesAnteriores);
          establecerError(error instanceof Error
            ? error.message
            : 'No se pudo limpiar el historial. Intentá nuevamente.');
        }
        return;
      }

      // El servidor ya eliminó el historial: un fallo de recarga no debe restaurarlo.
      invalidarCache();
      if (montadoRef.current) {
        animarCambio();
        try {
          await recargar(true);
        } catch {
          if (montadoRef.current) {
            establecerError('El historial se limpió, pero no pudimos actualizar la pantalla. Deslizá para actualizar.');
          }
        }
      }
    } finally {
      operacionActivaRef.current = false;
      if (montadoRef.current) setLimpiandoHistorial(false);
    }
  }, [
    actualizarSolicitudes, animarCambio, establecerError, hayReservasCerradas,
    invalidarCache, limpiarEnServidor, recargar, solicitudes,
  ]);

  return { limpiandoHistorial, limpiarHistorialCerrado };
}
