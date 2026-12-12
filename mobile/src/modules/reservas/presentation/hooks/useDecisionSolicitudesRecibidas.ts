// Archivo: mobile/src/modules/reservas/presentation/hooks/useDecisionSolicitudesRecibidas.ts
import { useCallback, useRef, useState } from 'react';

export interface SolicitudParaDecision {
  id: string;
  estado: string;
}

export interface ResultadoDecisionSolicitudes {
  resultados: readonly { ok: boolean; solicitud_id?: string }[];
}

interface Opciones<TSolicitud extends SolicitudParaDecision> {
  solicitudes: readonly TSolicitud[];
  seleccionadas: readonly string[];
  decidirSolicitudes: (
    ids: string[],
    accion: 'aceptar' | 'rechazar',
  ) => Promise<ResultadoDecisionSolicitudes>;
  estaMontada: () => boolean;
  cargar: () => Promise<unknown>;
  mostrarFeedback: (titulo: string, mensaje: string) => void;
  mostrarToast: (mensaje: string) => void;
}

/**
 * Coordina la decisión masiva de solicitudes recibidas y bloquea acciones
 * duplicadas por ID, incluso antes de que React alcance a renderizar.
 */
export function useDecisionSolicitudesRecibidas<TSolicitud extends SolicitudParaDecision>({
  solicitudes,
  seleccionadas,
  decidirSolicitudes,
  estaMontada,
  cargar,
  mostrarFeedback,
  mostrarToast,
}: Opciones<TSolicitud>) {
  const [procesando, setProcesando] = useState(false);
  const procesandoRef = useRef(false);
  const solicitudesEnProcesoRef = useRef(new Set<string>());

  const decidir = useCallback(async (accion: 'aceptar' | 'rechazar') => {
    if (!seleccionadas.length || procesandoRef.current) return;

    const idsPendientes = Array.from(new Set(solicitudes
      .filter(solicitud => solicitud && typeof solicitud.estado === 'string'
        && typeof solicitud.id === 'string' && solicitud.id.trim().length > 0
        && seleccionadas.includes(solicitud.id) && solicitud.estado === 'pendiente')
      .map(solicitud => solicitud.id.trim())))
      .filter(id => !solicitudesEnProcesoRef.current.has(id));

    if (!idsPendientes.length) return;
    procesandoRef.current = true;
    idsPendientes.forEach(id => solicitudesEnProcesoRef.current.add(id));
    setProcesando(true);

    try {
      const respuesta = await decidirSolicitudes(idsPendientes, accion);
      if (!estaMontada()) return;

      const exitosasIds = new Set<string>();
      const resultados = Array.isArray(respuesta?.resultados) ? respuesta.resultados : [];
      resultados.forEach((resultado, indice) => {
        if (!resultado || resultado.ok !== true) return;
        const idResultado = typeof resultado.solicitud_id === 'string' && resultado.solicitud_id.trim()
          ? resultado.solicitud_id.trim()
          : idsPendientes[indice];
        if (idResultado && idsPendientes.includes(idResultado)) exitosasIds.add(idResultado);
      });
      const exitosas = exitosasIds.size;
      const fallidas = idsPendientes.length - exitosas;

      if (fallidas > 0) {
        mostrarFeedback(
          'Solicitudes procesadas',
          `${exitosas} solicitud(es) procesadas; ${fallidas} no se pudieron procesar. Revisá los motivos en el listado.`,
        );
      } else {
        mostrarToast(`${exitosas} solicitud(es) ${accion === 'aceptar' ? 'aceptadas' : 'rechazadas'} correctamente.`);
      }

      await cargar();
    } catch (error) {
      if (!estaMontada()) return;
      mostrarFeedback(
        'No se pudo completar la acción',
        error instanceof Error ? error.message : 'Intentá de nuevo.',
      );
    } finally {
      idsPendientes.forEach(id => solicitudesEnProcesoRef.current.delete(id));
      procesandoRef.current = false;
      if (estaMontada()) setProcesando(false);
    }
  }, [cargar, decidirSolicitudes, estaMontada, mostrarFeedback, mostrarToast, seleccionadas, solicitudes]);

  return { procesando, decidir, solicitudesEnProcesoRef };
}
