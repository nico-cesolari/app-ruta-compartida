// Archivo: mobile/src/presentation/hooks/useServiciosInicio.ts
import { useCallback, useMemo } from 'react';
import { container } from '../../di/container';
import type { FiltrosViaje } from '../../modules/viajes';

/**
 * Adaptador de composición para Inicio.
 * La pantalla recibe operaciones explícitas y no conoce el contenedor global.
 */
export function useServiciosInicio() {
  const serviciosCargaViajes = useMemo(() => ({
    obtenerDisponibles: (filtros?: FiltrosViaje, signal?: AbortSignal) =>
      container.getAvailableRides.ejecutar(filtros, signal),
    obtenerDisponiblesPagina: (
      filtros?: FiltrosViaje,
      cursor?: string | null,
      limite?: number,
      signal?: AbortSignal,
    ) => container.getAvailableRides.ejecutarPagina(filtros, cursor, limite, signal),
    invalidarCache: () => container.viajesApi.invalidarCache(),
  }), []);

  const crearSolicitudViaje = useCallback(
    (solicitud: {
      origen: string;
      destino: string;
      fecha_salida: string;
      origen_latitud?: number | null;
      origen_longitud?: number | null;
      destino_latitud?: number | null;
      destino_longitud?: number | null;
      evento_id?: string | null;
    }) =>
      container.viajesApi.crearSolicitudViaje(solicitud),
    [],
  );

  const crearEnlaceCompartirViaje = useCallback(
    (viajeId: string) => container.viajesApi.crearEnlaceCompartirViaje(viajeId),
    [],
  );

  const obtenerSolicitudesUsuario = useCallback(
    () => container.reservas.obtenerMisSolicitudes(),
    [],
  );

  const obtenerAlertasRuta = useCallback(
    (modo: 'pasajero' | 'conductor') => container.viajesApi.obtenerSolicitudesViaje(modo),
    [],
  );
  const obtenerCalificacionesPendientes = useCallback(
    () => container.viajesApi.obtenerCalificacionesPendientes(),
    [],
  );
  const calificarViaje = useCallback(
    (viajeId: string, usuarioId: string, puntaje: number, comentario: string) =>
      container.viajesApi.calificar(viajeId, usuarioId, puntaje, comentario),
    [],
  );
  const obtenerNotificaciones = useCallback(
    () => container.viajesApi.obtenerResumenNotificaciones(),
    [],
  );
  const listarEventosInicio = useCallback(() => container.eventos.listar.ejecutar(), []);
  const obtenerPasajerosGuardadosReserva = useCallback(
    () => container.reservas.obtenerPasajerosGuardados(),
    [],
  );
  const obtenerAmigosReserva = useCallback(
    async () => (await container.amigos.obtenerAmigos()).map(amigo => ({
      google_id: amigo.id,
      nombre: amigo.nombre,
      email: amigo.email,
      foto: amigo.foto,
    })),
    [],
  );
  const solicitarReserva = useCallback(
    (
      datos: Parameters<typeof container.reservas.solicitar.ejecutar>[0],
      claveIdempotencia?: string,
    ) => claveIdempotencia
      ? container.reservas.solicitar.ejecutar(datos, claveIdempotencia)
      : container.reservas.solicitar.ejecutar(datos),
    [],
  );
  const guardarPasajeroReserva = useCallback(
    (pasajero: Parameters<typeof container.reservas.guardarPasajero.ejecutar>[0]) =>
      container.reservas.guardarPasajero.ejecutar(pasajero),
    [],
  );
  const obtenerViajeReserva = useCallback(
    (viajeId: string) => container.viajesApi.obtenerViaje(viajeId),
    [],
  );
  const obtenerResumenConductor = useCallback(
    () => container.obtenerResumenConductor.ejecutar(),
    [],
  );

  const obtenerEstadoSeguimiento = useCallback(
    async (viajeId: string) => (await container.viajesApi.obtenerUbicacionViaje(viajeId)).activo === true,
    [],
  );
  const consultarPermisoUbicacion = useCallback(
    () => container.permisos.ubicacion(),
    [],
  );
  const pedirPermisoUbicacion = useCallback(
    () => container.permisos.pedirUbicacion(),
    [],
  );

  return {
    serviciosCargaViajes,
    crearSolicitudViaje,
    crearEnlaceCompartirViaje,
    obtenerSolicitudesUsuario,
    obtenerAlertasRuta,
    obtenerCalificacionesPendientes,
    calificarViaje,
    obtenerNotificaciones,
    listarEventosInicio,
    obtenerPasajerosGuardadosReserva,
    obtenerAmigosReserva,
    solicitarReserva,
    guardarPasajeroReserva,
    obtenerViajeReserva,
    obtenerResumenConductor,
    obtenerEstadoSeguimiento,
    consultarPermisoUbicacion,
    pedirPermisoUbicacion,
  };
}

export type ServiciosInicio = ReturnType<typeof useServiciosInicio>;
