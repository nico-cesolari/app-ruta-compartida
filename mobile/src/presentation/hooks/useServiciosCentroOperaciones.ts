// Archivo: mobile/src/presentation/hooks/useServiciosCentroOperaciones.ts
import { useMemo } from 'react';
import { container } from '../../di/container';

/** Adapta las capacidades existentes de viajes, reservas y envíos al centro operativo. */
export function useServiciosCentroOperaciones() {
  return useMemo(() => ({
    obtenerSolicitudes: (viajeId: string) =>
      container.serviciosReservas.obtenerSolicitudes(viajeId),
    obtenerCobros: (viajeId: string) =>
      container.viajesApi.obtenerCobrosViaje(viajeId),
    obtenerPagosQr: (viajeId: string) =>
      container.viajesApi.listarPagosQrViaje(viajeId),
    obtenerConversaciones: () =>
      container.viajesApi.obtenerConversaciones(),
    enviarMensaje: (conversacionId: string, contenido: string, clientId: string) =>
      container.viajesApi.enviarMensaje(conversacionId, contenido, clientId),
    decidirSolicitud: (ids: string[], accion: 'aceptar' | 'rechazar') =>
      container.serviciosReservas.decidirSolicitudes(ids, accion),
    guardarPuntoEncuentro: (solicitudId: string, punto: string) =>
      container.serviciosReservas.guardarPuntoEncuentro(solicitudId, punto),
    obtenerParadas: (viajeId: string) =>
      container.viajesApi.obtenerParadasViaje(viajeId),
    agregarParada: (viajeId: string, nombre: string) =>
      container.viajesApi.agregarParadaViaje(viajeId, { nombre }),
    actualizarParada: (viajeId: string, paradaId: string) =>
      container.viajesApi.actualizarEstadoParada(viajeId, paradaId, 'completada'),
    obtenerSeguimiento: (viajeId: string) =>
      container.viajesApi.obtenerSeguimientoViaje(viajeId),
    obtenerEnviosRecibidosPagina: async (cursor: string | null, limite: number) => {
      if (container.serviciosReservas.obtenerPaquetesRecibidosPagina) {
        return container.serviciosReservas.obtenerPaquetesRecibidosPagina(cursor, limite);
      }
      return {
        paquetes: await container.serviciosReservas.obtenerPaquetesRecibidos(),
        siguienteCursor: null,
      };
    },
    actualizarEnvio: async (paqueteId: string, estado: 'aceptado' | 'entregado') => {
      if (container.serviciosReservas.actualizarEstadoPaqueteIndividual) {
        return container.serviciosReservas.actualizarEstadoPaqueteIndividual(paqueteId, estado);
      }
      const actualizados = await container.serviciosReservas.actualizarEstadoPaquete(paqueteId, estado);
      const actualizado = actualizados.find(paquete => paquete.id === paqueteId);
      if (!actualizado) throw new Error('No se recibió el envío actualizado desde el servidor.');
      return actualizado;
    },
  }), []);
}
