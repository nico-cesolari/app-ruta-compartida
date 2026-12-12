// Archivo: mobile/src/presentation/hooks/useRefrescarUbicacionesVivasChat.ts
import { useEffect, type Dispatch, type SetStateAction } from 'react';
import type { TipoConversacionChat } from '../../modules/mensajeria';
import type { ServiciosChat } from './useServiciosChat';
import type { MensajeChatDto } from './useColaMensajesOffline';

interface Props {
  activaPantalla: boolean;
  conversacionId: string | null;
  tipoConversacion: TipoConversacionChat;
  usuarioId?: string;
  obtenerUbicaciones: ServiciosChat['obtenerUbicacionesTiempoReal'];
  setMensajes: Dispatch<SetStateAction<MensajeChatDto[]>>;
}

export function useRefrescarUbicacionesVivasChat({
  activaPantalla,
  conversacionId,
  tipoConversacion,
  usuarioId,
  obtenerUbicaciones,
  setMensajes,
}: Props): void {
  useEffect(() => {
    if (!activaPantalla || !conversacionId || tipoConversacion !== 'viaje' || !usuarioId) return;
    let vigente = true;
    let consultaEnCurso = false;

    const refrescar = async () => {
      if (consultaEnCurso || !vigente) return;
      consultaEnCurso = true;
      try {
        const respuesta = await obtenerUbicaciones(conversacionId, tipoConversacion);
        if (!vigente) return;
        setMensajes(actuales => {
          let cambio = false;
          const actualizados = actuales.map(mensaje => {
            const previo = mensaje.liveLocation;
            if (
              mensaje.conversacion_id !== conversacionId
              || mensaje.tipo !== 'live_location'
              || !previo
            ) return mensaje;
            const recibido = respuesta.sesiones.find(sesion => sesion.id === previo.id);
            if (!recibido) return mensaje;
            if (
              previo.status === recibido.status
              && previo.lastLat === recibido.lastLat
              && previo.lastLng === recibido.lastLng
              && previo.lastUpdatedAt === recibido.lastUpdatedAt
              && previo.expiresAt === recibido.expiresAt
            ) return mensaje;
            cambio = true;
            return { ...mensaje, liveLocation: recibido };
          });
          return cambio ? actualizados : actuales;
        });
      } catch {
        // Una actualización GPS fallida no interrumpe los mensajes del chat.
      } finally {
        consultaEnCurso = false;
      }
    };

    void refrescar();
    const intervalo = setInterval(() => { void refrescar(); }, 5000);
    return () => {
      vigente = false;
      clearInterval(intervalo);
    };
  }, [
    activaPantalla,
    conversacionId,
    tipoConversacion,
    usuarioId,
    obtenerUbicaciones,
    setMensajes,
  ]);
}
