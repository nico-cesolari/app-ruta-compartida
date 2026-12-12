// Archivo: mobile/src/presentation/hooks/useFlujoReservaInicio.ts
/**
 * Orquesta el ciclo de vida, la navegación y el envío de una reserva iniciada en Inicio.
 * La pantalla consume acciones de alto nivel sin coordinar hooks internos entre sí.
 */
import { useCallback } from 'react';
import type { User } from '../../modules/identidad';
import type { Ride } from '../../modules/viajes';
import type { EstadoSolicitudReserva, SolicitudCreada } from '../../modules/reservas';
import { LAYOUT_ASIENTOS_POR_DEFECTO, validarSeleccionAsientos } from '../components/SelectorAsientos';
import { useCicloSolicitudReserva } from './useCicloSolicitudReserva';
import { useEnvioSolicitudReserva } from './useEnvioSolicitudReserva';
import { useNavegacionSolicitudReserva } from './useNavegacionSolicitudReserva';
import { useSeleccionAsientosReserva } from './useSeleccionAsientosReserva';
import type { ServiciosInicio } from './useServiciosInicio';
import type { EstadoReservaInicio } from './useEstadoReservaInicio';

interface OpcionesFlujoReservaInicio {
  reserva: EstadoReservaInicio;
  usuario: User | null;
  reducirMovimiento: boolean | null;
  servicios: ServiciosInicio;
  recargar: () => Promise<unknown>;
  alConfirmar: (
    viaje: Ride,
    cantidad: number,
    estado: EstadoSolicitudReserva,
    solicitud: SolicitudCreada,
  ) => void;
}

export function useFlujoReservaInicio({
  reserva,
  usuario,
  reducirMovimiento,
  servicios,
  recargar,
  alConfirmar,
}: OpcionesFlujoReservaInicio) {
  const {
    dispatchReserva,
    enviandoReservaRef,
    setPasajerosReserva,
    pasajerosReserva,
    crearBorradorPasajero,
    seleccionarYoComoPasajero,
    viajeReserva,
    enviandoReserva,
    asientosSeleccionados,
    asientosDisponiblesReserva,
    cantidadSeleccionadaReserva,
    pasajerosListosParaEnviar,
  } = reserva;

  const ciclo = useCicloSolicitudReserva({
    dispatch: dispatchReserva,
    enviandoRef: enviandoReservaRef,
    reducirMovimiento,
    setPasajeros: setPasajerosReserva,
    obtenerPasajerosGuardados: servicios.obtenerPasajerosGuardadosReserva,
    obtenerAmigos: servicios.obtenerAmigosReserva,
    obtenerViaje: servicios.obtenerViajeReserva,
  });

  const { alCambiarAsientos } = useSeleccionAsientosReserva({
    pasajeros: pasajerosReserva,
    setPasajeros: setPasajerosReserva,
    dispatch: dispatchReserva,
    usuario,
    crearBorradorPasajero,
    seleccionarYo: seleccionarYoComoPasajero,
  });

  const limpiarPasajeros = useCallback(() => setPasajerosReserva([]), [setPasajerosReserva]);
  const { reservar: enviarSolicitudReserva } = useEnvioSolicitudReserva({
    dispatch: dispatchReserva,
    enviandoRef: enviandoReservaRef,
    validarAsientos: validarSeleccionAsientos,
    layoutPredeterminado: LAYOUT_ASIENTOS_POR_DEFECTO,
    solicitar: servicios.solicitarReserva,
    guardarPasajero: servicios.guardarPasajeroReserva,
    obtenerViaje: servicios.obtenerViajeReserva,
    recargar,
    animarCierre: ciclo.animarCierrePanelReserva,
    limpiarPasajeros,
    alConfirmar,
  });

  const reservar = useCallback(() => {
    if (!viajeReserva || enviandoReserva || enviandoReservaRef.current) return;
    void enviarSolicitudReserva({
      viaje: viajeReserva,
      asientosSeleccionados,
      asientosDisponibles: asientosDisponiblesReserva,
      pasajeros: pasajerosReserva,
      motivoViaje: ciclo.motivoViajeReserva,
      detalleMotivoViaje: ciclo.detalleMotivoViajeReserva,
      viajaConMascota: ciclo.viajaConMascotaReserva,
      detalleMascotas: ciclo.detalleMascotasReserva,
      viajaConBebe: ciclo.viajaConBebeReserva,
      detalleBebes: ciclo.detalleBebesReserva,
      confirmoCondicionesBebe: ciclo.confirmoCondicionesBebeReserva,
    });
  }, [
    viajeReserva,
    enviandoReserva,
    enviarSolicitudReserva,
    asientosSeleccionados,
    asientosDisponiblesReserva,
    pasajerosReserva,
    ciclo.motivoViajeReserva,
    ciclo.detalleMotivoViajeReserva,
    ciclo.viajaConMascotaReserva,
    ciclo.detalleMascotasReserva,
    ciclo.viajaConBebeReserva,
    ciclo.detalleBebesReserva,
    ciclo.confirmoCondicionesBebeReserva,
    enviandoReservaRef,
  ]);

  const navegacion = useNavegacionSolicitudReserva({
    paso: ciclo.pasoReserva,
    setPaso: ciclo.setPasoReserva,
    viaje: viajeReserva,
    cantidadSeleccionada: cantidadSeleccionadaReserva,
    asientosDisponibles: asientosDisponiblesReserva,
    asientosSeleccionados,
    viajaConMascota: ciclo.viajaConMascotaReserva,
    detalleMascotas: ciclo.detalleMascotasReserva,
    viajaConBebe: ciclo.viajaConBebeReserva,
    confirmoCondicionesBebe: ciclo.confirmoCondicionesBebeReserva,
    motivoViaje: ciclo.motivoViajeReserva,
    detalleMotivoViaje: ciclo.detalleMotivoViajeReserva,
    pasajerosListos: pasajerosListosParaEnviar,
    dispatch: dispatchReserva,
  });

  return {
    ...ciclo,
    alCambiarAsientos,
    reservar,
    volverPasoReserva: navegacion.volver,
    continuarPasoReserva: navegacion.continuar,
  };
}

export type FlujoReservaInicio = ReturnType<typeof useFlujoReservaInicio>;
