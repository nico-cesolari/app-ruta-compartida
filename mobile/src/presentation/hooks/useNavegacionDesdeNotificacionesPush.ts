// Archivo: mobile/src/presentation/hooks/useNavegacionDesdeNotificacionesPush.ts
import { useEffect, useRef } from 'react';
import * as Notifications from 'expo-notifications';
import type { Subpantalla } from '../navigation/TiposNavegacion';
import {
  resolverDestinoNotificacionPush,
  type ServiciosDestinoNotificacionPush,
} from '../services/ResolverDestinoNotificacionPush';

interface Props {
  sesionLista: boolean;
  usuarioId?: string;
  servicios: ServiciosDestinoNotificacionPush;
  abrirDestino: (destino: Subpantalla) => void;
}

/** Consume respuestas push una sola vez y evita navegar con respuestas de otra sesión. */
export function useNavegacionDesdeNotificacionesPush({
  sesionLista,
  usuarioId,
  servicios,
  abrirDestino,
}: Props) {
  const respuestaInicialProcesadaRef = useRef(false);
  const revisionNavegacionReservasRef = useRef(0);
  const revisionRespuestaRef = useRef(0);

  useEffect(() => {
    if (!sesionLista || !usuarioId) return;
    let vigente = true;
    const respuestasProcesadas = new Set<string>();

    const procesarRespuesta = async (respuesta: Notifications.NotificationResponse) => {
      if (!vigente) return;
      const clave = `${respuesta.notification.request.identifier}:${respuesta.actionIdentifier}`;
      if (respuestasProcesadas.has(clave)) return;
      respuestasProcesadas.add(clave);
      // La última interacción del usuario prevalece aunque una consulta anterior tarde más.
      const revisionRespuesta = ++revisionRespuestaRef.current;

      void Notifications.clearLastNotificationResponseAsync().catch(() => undefined);
      const datos = respuesta.notification.request.content.data;
      const destino = await resolverDestinoNotificacionPush(
        datos as Record<string, unknown>,
        servicios,
      );
      if (vigente && revisionRespuesta === revisionRespuestaRef.current) {
        if (destino.tipo === 'reservas') {
          revisionNavegacionReservasRef.current += 1;
          abrirDestino({
            ...destino,
            navegacionId: revisionNavegacionReservasRef.current,
          });
        } else {
          abrirDestino(destino);
        }
      }
    };

    const suscripcion = Notifications.addNotificationResponseReceivedListener(respuesta => {
      void procesarRespuesta(respuesta);
    });

    if (!respuestaInicialProcesadaRef.current) {
      respuestaInicialProcesadaRef.current = true;
      void Notifications.getLastNotificationResponseAsync()
        .then(respuesta => {
          if (respuesta && vigente) void procesarRespuesta(respuesta);
        })
        .catch(() => undefined);
    }

    return () => {
      vigente = false;
      suscripcion.remove();
    };
  }, [abrirDestino, sesionLista, servicios, usuarioId]);
}
