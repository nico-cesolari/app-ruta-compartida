// Archivo: mobile/src/presentation/hooks/useEstadoSolicitudesViajes.ts
import { useEffect, useRef, useState } from 'react';

interface SolicitudViaje {
  estado: string;
  viaje_id: string;
  fecha_salida?: string | null;
  estado_viaje?: string;
}

interface OpcionesEstadoSolicitudes {
  activa: boolean;
  usuarioId?: string | null;
  obtenerSolicitudes: () => Promise<SolicitudViaje[]>;
  obtenerEstadoSeguimiento?: (viajeId: string) => Promise<boolean>;
  intervaloMs?: number;
}

/** Mantiene sincronizados los viajes reservados o pendientes para evitar ofrecerlos como disponibles. */
export function useEstadoSolicitudesViajes({
  activa,
  usuarioId,
  obtenerSolicitudes,
  obtenerEstadoSeguimiento,
  intervaloMs = 30_000,
}: OpcionesEstadoSolicitudes) {
  const [reservasAceptadas, setReservasAceptadas] = useState<string[]>([]);
  const [reservasProximas, setReservasProximas] = useState<string[]>([]);
  const [solicitudesEnviadas, setSolicitudesEnviadas] = useState<string[]>([]);
  const [viajeEnCursoId, setViajeEnCursoId] = useState<string | null>(null);
  const [cargandoInicial, setCargandoInicial] = useState(true);
  const [usuarioDatosId, setUsuarioDatosId] = useState<string | null | undefined>(undefined);
  const usuarioDatosIdRef = useRef<string | null | undefined>(undefined);
  const consultaRef = useRef(0);

  useEffect(() => {
    if (!activa || !usuarioId) return;
    let vigente = true;

    const cargar = async () => {
      const consulta = ++consultaRef.current;
      try {
        const solicitudes = await obtenerSolicitudes();
        if (!vigente || consulta !== consultaRef.current) return;
        if (usuarioDatosIdRef.current !== usuarioId) {
          setViajeEnCursoId(null);
          setCargandoInicial(true);
        }
        const ahora = Date.now();
        const aceptadas = solicitudes.filter(solicitud => solicitud.estado === 'aceptada');
        setReservasAceptadas(aceptadas.map(solicitud => solicitud.viaje_id));
        setReservasProximas(aceptadas
          .filter(solicitud => {
            if (!solicitud.fecha_salida) return false;
            const salida = Date.parse(solicitud.fecha_salida);
            return Number.isFinite(salida) && salida >= ahora;
          })
          .map(solicitud => solicitud.viaje_id));
        setSolicitudesEnviadas(
          solicitudes.filter(solicitud => solicitud.estado === 'pendiente').map(solicitud => solicitud.viaje_id),
        );

        if (obtenerEstadoSeguimiento) {
          const candidatas = aceptadas.filter(solicitud => {
            if (!solicitud.fecha_salida) return false;
            if (solicitud.estado_viaje === 'finalizado' || solicitud.estado_viaje === 'cancelado') return false;
            const salida = Date.parse(solicitud.fecha_salida);
            return Number.isFinite(salida)
              && salida >= ahora - 7 * 24 * 60 * 60 * 1000
              && salida <= ahora + 2 * 60 * 60 * 1000;
          });
          const candidato = candidatas
            .filter(solicitud => Date.parse(solicitud.fecha_salida || '') <= ahora)
            .sort((a, b) => Date.parse(b.fecha_salida || '') - Date.parse(a.fecha_salida || ''))[0]
            ?? candidatas
              .filter(solicitud => Date.parse(solicitud.fecha_salida || '') > ahora)
              .sort((a, b) => Date.parse(a.fecha_salida || '') - Date.parse(b.fecha_salida || ''))[0];
          if (candidato) {
            try {
              const activo = await obtenerEstadoSeguimiento(candidato.viaje_id);
              if (!vigente || consulta !== consultaRef.current) return;
              setViajeEnCursoId(activo ? candidato.viaje_id : null);
            } catch {
              // El contador de reservas sigue siendo válido si falla el estado GPS.
            }
          } else {
            setViajeEnCursoId(null);
          }
        } else {
          setViajeEnCursoId(null);
        }
        usuarioDatosIdRef.current = usuarioId;
        setUsuarioDatosId(usuarioId);
      } catch {
        // Una falla transitoria no debe hacer que una reserva aceptada vuelva a parecer disponible.
      } finally {
        if (vigente && consulta === consultaRef.current) setCargandoInicial(false);
      }
    };

    void cargar();
    const intervalo = setInterval(() => { void cargar(); }, intervaloMs);
    return () => {
      vigente = false;
      consultaRef.current += 1;
      clearInterval(intervalo);
    };
  }, [activa, intervaloMs, obtenerSolicitudes, obtenerEstadoSeguimiento, usuarioId]);

  const datosDelUsuarioActual = usuarioDatosId === usuarioId;
  return {
    reservasAceptadas: datosDelUsuarioActual ? reservasAceptadas : [],
    reservasProximas: datosDelUsuarioActual ? reservasProximas : [],
    solicitudesEnviadas: datosDelUsuarioActual ? solicitudesEnviadas : [],
    viajeEnCursoId: datosDelUsuarioActual ? viajeEnCursoId : null,
    // No mostrar un estado vacío mientras todavía se consultan los datos de una cuenta nueva.
    cargando: cargandoInicial || Boolean(usuarioId && !datosDelUsuarioActual),
  };
}
