// Archivo: mobile/src/modules/reservas/presentation/hooks/useEditorSolicitudReserva.ts
import { useCallback, useRef, useState, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import type { ViajeDto } from '../../../viajes';
import type { SolicitudCreada } from '../../domain/SolicitudReserva';
import type { SolicitudDto } from '../../data/dto/ReservasDtos';

type MetodoPagoSolicitud = 'efectivo' | 'transferencia' | 'mercadopago';

interface OpcionesEditorSolicitud {
  detallesViajes: Record<string, ViajeDto>;
  setDetallesViajes: Dispatch<SetStateAction<Record<string, ViajeDto>>>;
  setMisSolicitudes: Dispatch<SetStateAction<SolicitudDto[]>>;
  solicitudesEnProcesoRef: MutableRefObject<Set<string>>;
  estaMontada: () => boolean;
  obtenerViaje: (viajeId: string) => Promise<ViajeDto>;
  modificarSolicitud: (
    solicitudId: string,
    cantidadAsientos: number,
    metodoPago: MetodoPagoSolicitud,
    asientosIds: string[],
  ) => Promise<SolicitudCreada>;
  recargar: () => Promise<unknown>;
}

/**
 * Mantiene aislado el ciclo de edición de una reserva: carga protegida contra
 * respuestas obsoletas, validación, persistencia y sincronización tras el cambio.
 */
export function useEditorSolicitudReserva({
  detallesViajes,
  setDetallesViajes,
  setMisSolicitudes,
  solicitudesEnProcesoRef,
  estaMontada,
  obtenerViaje,
  modificarSolicitud,
  recargar,
}: OpcionesEditorSolicitud) {
  const [solicitud, setSolicitud] = useState<SolicitudDto | null>(null);
  const [viaje, setViaje] = useState<ViajeDto | null>(null);
  const [asientos, setAsientos] = useState<string[]>([]);
  const [metodoPago, setMetodoPago] = useState<MetodoPagoSolicitud>('efectivo');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const consultaRef = useRef(0);

  const invalidarConsulta = useCallback(() => {
    consultaRef.current += 1;
  }, []);

  const cerrar = useCallback(() => {
    invalidarConsulta();
    setSolicitud(null);
    setViaje(null);
    setError(null);
  }, [invalidarConsulta]);

  const abrir = useCallback(async (nuevaSolicitud: SolicitudDto) => {
    if (!estaMontada() || nuevaSolicitud.estado !== 'pendiente'
      || solicitudesEnProcesoRef.current.has(nuevaSolicitud.id)) return;

    const consulta = ++consultaRef.current;
    setSolicitud(nuevaSolicitud);
    setAsientos(nuevaSolicitud.asientos_ids ?? []);
    setMetodoPago(
      nuevaSolicitud.metodo_pago === 'transferencia' || nuevaSolicitud.metodo_pago === 'mercadopago'
        ? nuevaSolicitud.metodo_pago
        : 'efectivo',
    );
    setError(null);

    const almacenado = detallesViajes[nuevaSolicitud.viaje_id];
    setViaje(almacenado ?? null);
    if (almacenado) return;

    try {
      const detalle = await obtenerViaje(nuevaSolicitud.viaje_id);
      if (!estaMontada() || consulta !== consultaRef.current) return;
      setViaje(detalle);
      setDetallesViajes(actuales => ({ ...actuales, [nuevaSolicitud.viaje_id]: detalle }));
    } catch {
      if (estaMontada() && consulta === consultaRef.current) {
        setError('No pudimos cargar los asientos del viaje. Cerrá esta ventana e intentá de nuevo.');
      }
    }
  }, [detallesViajes, estaMontada, obtenerViaje, setDetallesViajes, solicitudesEnProcesoRef]);

  const guardar = useCallback(async () => {
    const solicitudActual = solicitud;
    if (!solicitudActual || solicitudActual.estado !== 'pendiente' || guardando
      || solicitudesEnProcesoRef.current.has(solicitudActual.id)) return;

    const asientosNormalizados = asientos.map(id => id.trim());
    if (asientosNormalizados.some(id => !id) || new Set(asientosNormalizados).size !== asientosNormalizados.length) {
      setError('Hay asientos repetidos o inválidos. Revisá tu selección antes de guardar.');
      return;
    }
    if (asientosNormalizados.length === 0) {
      setError('Elegí al menos un asiento para continuar.');
      return;
    }
    if (!viaje) {
      setError('Esperá a que carguen los datos del viaje antes de guardar.');
      return;
    }

    const layout = viaje.layout_asientos ?? [];
    if (layout.length > 0) {
      const asientosPasajero = new Set(layout
        .filter(asiento => asiento.rol === 'pasajero')
        .map(asiento => asiento.id.trim())
        .filter(Boolean));
      if (asientosNormalizados.some(id => !asientosPasajero.has(id))) {
        setError('Uno o más asientos ya no pertenecen al vehículo de este viaje. Volvé a seleccionar los lugares.');
        return;
      }
    }

    const asientosOriginales = new Set((solicitudActual.asientos_ids ?? []).map(id => id.trim()));
    const asientosNoDisponibles = new Set([
      ...(viaje.asientos_ocupados ?? []),
      ...(viaje.asientos_ocupados_conductor ?? []),
      ...(viaje.asientos_no_disponibles ?? []),
      ...(viaje.asientos_reservados ?? []),
      ...(viaje.asientos_reservados_pendientes ?? []),
      ...(viaje.asientos_bloqueados ?? []),
    ].map(id => id.trim()).filter(Boolean));
    if (asientosNormalizados.some(id => asientosNoDisponibles.has(id) && !asientosOriginales.has(id))) {
      setError('Uno o más asientos ya fueron ocupados o bloqueados. Actualizá el viaje y elegí otros lugares.');
      return;
    }

    solicitudesEnProcesoRef.current.add(solicitudActual.id);
    setGuardando(true);
    setError(null);
    try {
      const actualizada = await modificarSolicitud(
        solicitudActual.id,
        asientosNormalizados.length,
        metodoPago,
        asientosNormalizados,
      );
      if (!estaMontada()) return;

      // La respuesta resumida del caso de uso no incluye necesariamente los IDs de asiento.
      // La selección enviada solo se aplica localmente después de confirmar el guardado remoto.
      setMisSolicitudes(actuales => actuales.map(actual =>
        actual.id === solicitudActual.id
          ? {
              ...actual,
              ...actualizada,
              asientos_ids: [...asientosNormalizados],
              cantidad_asientos: asientosNormalizados.length,
              metodo_pago: metodoPago,
            }
          : actual,
      ));

      // El detalle guardado contiene el mapa y la disponibilidad anteriores a la modificación.
      // Se elimina para forzar una lectura fresca si el usuario vuelve a abrir el selector.
      setDetallesViajes(actuales => {
        if (!(solicitudActual.viaje_id in actuales)) return actuales;
        const siguientes = { ...actuales };
        delete siguientes[solicitudActual.viaje_id];
        return siguientes;
      });

      cerrar();
      // El refresco completa la reconciliación de solicitudes y detalles sin demorar el cierre.
      void recargar().catch(() => undefined);
    } catch (e) {
      if (estaMontada()) setError(e instanceof Error ? e.message : 'No se pudo modificar la solicitud.');
    } finally {
      solicitudesEnProcesoRef.current.delete(solicitudActual.id);
      if (estaMontada()) setGuardando(false);
    }
  }, [
    asientos, cerrar, estaMontada, guardando, metodoPago, modificarSolicitud,
    recargar, setDetallesViajes, setMisSolicitudes, solicitud, solicitudesEnProcesoRef, viaje,
  ]);

  return {
    solicitud,
    viaje,
    asientos,
    metodoPago,
    guardando,
    error,
    setAsientos,
    setMetodoPago,
    setError,
    abrir,
    guardar,
    cerrar,
    invalidarConsulta,
  };
}
