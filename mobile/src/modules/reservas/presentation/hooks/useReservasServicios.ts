// Archivo: mobile/src/modules/reservas/presentation/hooks/useReservasServicios.ts
import { useMemo } from 'react';
import { localidadVisible } from '../../../../core/utils/localidad';
import type { ServiciosReservasPantalla } from '../ServiciosReservasPantalla';

/** Adapta las operaciones inyectadas al formato que consumen los hooks de presentación. */
export function useReservasServicios(servicios: ServiciosReservasPantalla) {
  const serviciosCargaReservas = useMemo(() => ({
    obtenerRoles: servicios.obtenerRoles,
    esConductor: (roles: string[]) => roles.includes('conductor'),
    esPasajero: (roles: string[]) => roles.includes('pasajero'),
    obtenerMisViajes: servicios.obtenerMisViajes,
    obtenerMisSolicitudes: servicios.obtenerMisSolicitudes,
    obtenerDetalleViaje: servicios.obtenerDetalleViaje,
    obtenerDetallesViajes: servicios.obtenerDetallesViajes,
    decidirSolicitudIndividual: servicios.decidirSolicitudIndividual,
    guardarEncuentrosPasajeros: servicios.guardarEncuentrosPasajeros,
    cancelarSolicitudConductor: servicios.cancelarSolicitudConductor,
    obtenerSolicitudes: (viaje: { id: string }) => servicios.obtenerSolicitudes(viaje.id),
    resumenViaje: (viaje: { origen: string; destino: string }) =>
      `${localidadVisible(viaje.origen)} → ${localidadVisible(viaje.destino)}`,
  }), [servicios]);

  const serviciosPaquetes = useMemo(() => ({
    obtenerMios: servicios.obtenerPaquetes,
    cancelar: servicios.cancelarPaquete,
    cancelarIndividual: servicios.cancelarPaqueteIndividual,
  }), [servicios]);

  const serviciosPaquetesRecibidos = useMemo(() => ({
    obtenerRecibidos: servicios.obtenerPaquetesRecibidos,
    obtenerRecibidosPagina: servicios.obtenerPaquetesRecibidosPagina,
  }), [servicios]);

  return {
    serviciosCargaReservas,
    serviciosPaquetes,
    serviciosPaquetesRecibidos,
    decidirSolicitudes: servicios.decidirSolicitudes,
    iniciarCheckoutSena: servicios.iniciarCheckoutSena,
    consultarEstadoSena: servicios.consultarEstadoSena,
    actualizarEstadoPaquete: servicios.actualizarEstadoPaquete,
    actualizarEstadoPaqueteIndividual: servicios.actualizarEstadoPaqueteIndividual,
    obtenerViajeParaEditar: servicios.obtenerDetalleViaje,
    modificarSolicitud: servicios.modificarSolicitud,
    cancelarSolicitud: servicios.cancelarSolicitud,
    guardarPuntoEncuentro: servicios.guardarPuntoEncuentro,
    limpiarHistorial: servicios.limpiarHistorial,
    invalidarCache: servicios.invalidarCache,
  };
}
