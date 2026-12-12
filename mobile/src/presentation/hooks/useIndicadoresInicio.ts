// Archivo: mobile/src/presentation/hooks/useIndicadoresInicio.ts
import { useEffect, useState } from 'react';
import type { Evento } from '../../modules/eventos';
import { eventoVigenteEnFechaLocal } from '../../core/utils/formato';

interface OpcionesIndicadoresInicio {
  activaPantalla: boolean;
  mostrarDatosDemo: boolean;
  obtenerNotificaciones: () => Promise<{ no_leidas?: number | null }>;
  listarEventos: () => Promise<Evento[]>;
}

/** Carga indicadores independientes en paralelo y conserva resultados parciales ante fallos. */
export function useIndicadoresInicio({
  activaPantalla,
  mostrarDatosDemo,
  obtenerNotificaciones,
  listarEventos,
}: OpcionesIndicadoresInicio) {
  const [notificacionesNuevas, setNotificacionesNuevas] = useState(0);
  const [eventosCercanos, setEventosCercanos] = useState<Evento[]>([]);
  const [cargandoEventos, setCargandoEventos] = useState(true);

  useEffect(() => {
    if (!activaPantalla) return;
    let vigente = true;

    const cargar = async () => {
      const [notificaciones, eventos] = await Promise.allSettled([
        obtenerNotificaciones(),
        listarEventos(),
      ]);
      if (!vigente) return;

      if (notificaciones.status === 'fulfilled') {
        setNotificacionesNuevas(Math.max(0, notificaciones.value.no_leidas || 0));
      }
      if (eventos.status === 'fulfilled') {
        setEventosCercanos(eventos.value
          .filter(evento => eventoVigenteEnFechaLocal(evento.fechaInicio))
          .filter(evento => mostrarDatosDemo || !Boolean(evento.esDemo))
          .slice(0, 20));
      }
      setCargandoEventos(false);
    };

    void cargar();
    return () => { vigente = false; };
  }, [activaPantalla, listarEventos, mostrarDatosDemo, obtenerNotificaciones]);

  return { notificacionesNuevas, eventosCercanos, cargandoEventos };
}
