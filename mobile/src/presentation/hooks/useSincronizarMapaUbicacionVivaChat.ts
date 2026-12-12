// Archivo: mobile/src/presentation/hooks/useSincronizarMapaUbicacionVivaChat.ts
import { useEffect, type Dispatch, type SetStateAction } from 'react';
import type { MensajeChatDto } from './useColaMensajesOffline';
import type { VisorMapaChat } from './TiposUbicacionesVivasChat';

interface Props {
  visorMapa: VisorMapaChat | null;
  mensajes: MensajeChatDto[];
  setVisorMapa: Dispatch<SetStateAction<VisorMapaChat | null>>;
}

export function useSincronizarMapaUbicacionVivaChat({
  visorMapa,
  mensajes,
  setVisorMapa,
}: Props): void {
  useEffect(() => {
    if (!visorMapa?.live || !visorMapa.sessionId) return;
    const ubicacion = mensajes.find(mensaje =>
      mensaje.tipo === 'live_location'
      && mensaje.liveLocation?.id === visorMapa.sessionId,
    )?.liveLocation;
    if (!ubicacion || ubicacion.lastLat == null || ubicacion.lastLng == null) return;
    if (visorMapa.lat === ubicacion.lastLat && visorMapa.lng === ubicacion.lastLng) return;

    // Solo sigue la sesión abierta; una burbuja nueva no debe mover este mapa.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVisorMapa(actual => actual && actual.sessionId === visorMapa.sessionId
      ? { ...actual, lat: ubicacion.lastLat!, lng: ubicacion.lastLng! }
      : actual);
  }, [visorMapa, mensajes, setVisorMapa]);
}
