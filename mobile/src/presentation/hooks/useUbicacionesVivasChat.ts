// Archivo: mobile/src/presentation/hooks/useUbicacionesVivasChat.ts
import type { Dispatch, SetStateAction } from 'react';
import type { ViajeDto } from '../../data/datasources/ViajesApi';
import type { TipoConversacionChat } from '../../modules/mensajeria';
import type { MensajeChatDto } from './useColaMensajesOffline';
import type { ServiciosChat } from './useServiciosChat';
import type { PuntoEncuentroChat, VisorMapaChat } from './TiposUbicacionesVivasChat';
import { useRelojUbicacionesVivasChat } from './useRelojUbicacionesVivasChat';
import { useRefrescarUbicacionesVivasChat } from './useRefrescarUbicacionesVivasChat';
import { useSincronizarMapaUbicacionVivaChat } from './useSincronizarMapaUbicacionVivaChat';
import {
  buscarUbicacionPropiaActiva,
  permiteCompartirUbicacionPorVentana,
  resolverPuntoEncuentroParaMapa,
} from './derivarEstadoUbicacionesVivasChat';

interface Props {
  activaPantalla: boolean;
  conversacionId: string | null;
  tipoConversacion: TipoConversacionChat;
  usuarioId?: string;
  mensajes: MensajeChatDto[];
  viaje: ViajeDto | null;
  puntoEncuentroLive: PuntoEncuentroChat | null;
  visorMapa: VisorMapaChat | null;
  setMensajes: Dispatch<SetStateAction<MensajeChatDto[]>>;
  setVisorMapa: Dispatch<SetStateAction<VisorMapaChat | null>>;
  obtenerUbicacionesTiempoReal: ServiciosChat['obtenerUbicacionesTiempoReal'];
}

/** Compone reloj, refresco de sesiones, mapa y reglas de disponibilidad. */
export function useUbicacionesVivasChat({
  activaPantalla,
  conversacionId,
  tipoConversacion,
  usuarioId,
  mensajes,
  viaje,
  puntoEncuentroLive,
  visorMapa,
  setMensajes,
  setVisorMapa,
  obtenerUbicacionesTiempoReal,
}: Props) {
  const hayUbicacionesVivas = mensajes.some(
    mensaje => mensaje.tipo === 'live_location' && Boolean(mensaje.liveLocation),
  );
  const relojChat = useRelojUbicacionesVivasChat({
    activaPantalla,
    hayUbicacionesVivas,
  });

  useRefrescarUbicacionesVivasChat({
    activaPantalla,
    conversacionId,
    tipoConversacion,
    usuarioId,
    obtenerUbicaciones: obtenerUbicacionesTiempoReal,
    setMensajes,
  });
  useSincronizarMapaUbicacionVivaChat({ visorMapa, mensajes, setVisorMapa });

  const propiaActiva = buscarUbicacionPropiaActiva(mensajes, usuarioId, relojChat);

  return {
    relojChat,
    puntoEncuentroParaMapa: resolverPuntoEncuentroParaMapa({
      visorMapa,
      puntoEncuentroLive,
      viaje,
    }),
    permiteLivePorVentana: permiteCompartirUbicacionPorVentana(
      tipoConversacion,
      viaje,
      relojChat,
    ),
    propiaActiva,
    idSesionPropia: propiaActiva?.liveLocation?.id,
  };
}
