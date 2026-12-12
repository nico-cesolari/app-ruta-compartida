// Archivo: mobile/src/presentation/hooks/useCalificacionesPendientes.ts
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CalificacionPendienteDto } from '../../data/datasources/ViajesApi';
import { useControlConsultaAsync } from './useControlConsultaAsync';

interface OpcionesCalificaciones {
  usuarioId?: string | null;
  obtenerPendientes: () => Promise<CalificacionPendienteDto[]>;
  calificar: (viajeId: string, usuarioId: string, puntaje: number, comentario: string) => Promise<unknown>;
  alertar: (titulo: string, mensaje: string) => void;
}

interface EstadoCalificacionesPendientes {
  usuarioId?: string | null;
  elementos: CalificacionPendienteDto[];
}

export function claveCalificacionPendiente(pendiente: CalificacionPendienteDto): string {
  return pendiente.viaje_id + ':' + pendiente.usuario_id;
}

/** Carga, omite y envía calificaciones pendientes sin mezclar datos entre cuentas. */
export function useCalificacionesPendientes({
  usuarioId,
  obtenerPendientes,
  calificar,
  alertar,
}: OpcionesCalificaciones) {
  const [estadoCalificaciones, setEstadoCalificaciones] =
    useState<EstadoCalificacionesPendientes>(() => ({ usuarioId, elementos: [] }));
  const [calificacionesOmitidasPorUsuario, setCalificacionesOmitidasPorUsuario] =
    useState<Record<string, string[]>>({});
  const [usuariosEnviando, setUsuariosEnviando] = useState<string[]>([]);
  const enviosEnCursoRef = useRef(new Set<string>());
  const usuarioIdActualRef = useRef(usuarioId);

  const { montadaRef, iniciarConsulta, consultaVigente } = useControlConsultaAsync();

  useLayoutEffect(() => {
    usuarioIdActualRef.current = usuarioId;
  }, [usuarioId]);

  // La lista solo se expone para la misma cuenta que originó la consulta.
  // Así no queda visible información de la sesión anterior durante el cambio de usuario.
  const calificacionesPendientes = estadoCalificaciones.usuarioId === usuarioId
    ? estadoCalificaciones.elementos
    : [];

  useEffect(() => {
    const consulta = iniciarConsulta();
    if (!usuarioId) {
      setEstadoCalificaciones({ usuarioId, elementos: [] });
      return;
    }

    void obtenerPendientes()
      .then(lista => {
        if (consultaVigente(consulta)) {
          setEstadoCalificaciones({ usuarioId, elementos: lista });
        }
      })
      .catch(() => {
        if (consultaVigente(consulta)) {
          setEstadoCalificaciones({ usuarioId, elementos: [] });
        }
      });
  }, [usuarioId, obtenerPendientes, iniciarConsulta, consultaVigente]);

  const calificacionesOmitidas = usuarioId
    ? calificacionesOmitidasPorUsuario[usuarioId] ?? []
    : [];

  const calificacionActual = useMemo(() => calificacionesPendientes.find(
    pendiente => !calificacionesOmitidas.includes(claveCalificacionPendiente(pendiente)),
  ) ?? null, [calificacionesPendientes, calificacionesOmitidas]);

  const omitirCalificacionActual = useCallback(() => {
    if (!usuarioId || !calificacionActual) return;
    const clave = claveCalificacionPendiente(calificacionActual);
    setCalificacionesOmitidasPorUsuario(actuales => {
      const omitidas = actuales[usuarioId] ?? [];
      if (omitidas.includes(clave)) return actuales;
      return { ...actuales, [usuarioId]: [...omitidas, clave] };
    });
  }, [calificacionActual, usuarioId]);

  const enviarCalificacion = useCallback(async (puntaje: number, comentario: string) => {
    if (
      !montadaRef.current || !usuarioId || !calificacionActual
      || enviosEnCursoRef.current.has(usuarioId)
    ) return;

    const usuarioQueEnvia = usuarioId;
    const pendiente = calificacionActual;
    enviosEnCursoRef.current.add(usuarioQueEnvia);
    setUsuariosEnviando(actuales => (
      actuales.includes(usuarioQueEnvia) ? actuales : [...actuales, usuarioQueEnvia]
    ));
    try {
      await calificar(pendiente.viaje_id, pendiente.usuario_id, puntaje, comentario);
      if (
        montadaRef.current
        && usuarioIdActualRef.current === usuarioQueEnvia
      ) {
        const clave = claveCalificacionPendiente(pendiente);
        setEstadoCalificaciones(actual => actual.usuarioId === usuarioQueEnvia
          ? {
            ...actual,
            elementos: actual.elementos.filter(
              item => claveCalificacionPendiente(item) !== clave,
            ),
          }
          : actual);
      }
    } catch (error) {
      if (
        montadaRef.current
        && usuarioIdActualRef.current === usuarioQueEnvia
      ) {
        alertar(
          'No se pudo enviar',
          error instanceof Error ? error.message : 'Intentá de nuevo.',
        );
      }
    } finally {
      enviosEnCursoRef.current.delete(usuarioQueEnvia);
      if (montadaRef.current) {
        setUsuariosEnviando(actuales => actuales.filter(
          id => id !== usuarioQueEnvia,
        ));
      }
    }
  }, [alertar, calificar, calificacionActual, montadaRef, usuarioId]);

  return {
    calificacionActual,
    enviandoCalificacion: Boolean(usuarioId && usuariosEnviando.includes(usuarioId)),
    enviarCalificacion,
    omitirCalificacionActual,
    claveCalificacion: claveCalificacionPendiente,
  };
}
