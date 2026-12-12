// Archivo: mobile/src/presentation/hooks/useScrollMensajesChat.ts
import { useCallback, useEffect, useRef, type Dispatch, type SetStateAction } from 'react';
import {
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import type { ConversacionAmigo, ConversacionViaje, TipoConversacionChat } from '../../modules/mensajeria';
import type { MensajeChatDto } from './useColaMensajesOffline';

export interface EstadoScrollMensajesChat {
  clave: string;
  visible: boolean;
}

interface Props {
  conversacionId: string | null;
  tipoConversacion: TipoConversacionChat;
  solicitudVolverArriba: number;
  estado: EstadoScrollMensajesChat | null;
  setEstado: Dispatch<SetStateAction<EstadoScrollMensajesChat | null>>;
}

/** Mantiene el anclaje de la lista invertida y la posición de la lista de chats. */
export function useScrollMensajesChat({
  conversacionId,
  tipoConversacion,
  solicitudVolverArriba,
  estado,
  setEstado,
}: Props) {
  const listaMensajesRef = useRef<FlatList<MensajeChatDto> | null>(null);
  const listaConversacionesRef = useRef<FlatList<ConversacionAmigo | ConversacionViaje> | null>(null);
  const estaEnUltimoMensajeRef = useRef(true);
  const ultimaSolicitudRef = useRef(solicitudVolverArriba);
  const clave = `${tipoConversacion}:${conversacionId ?? ''}:${solicitudVolverArriba}`;

  const fijarUltimoMensaje = useCallback(() => {
    estaEnUltimoMensajeRef.current = true;
    requestAnimationFrame(() => {
      listaMensajesRef.current?.scrollToOffset({ offset: 0, animated: true });
    });
  }, []);

  const mantenerScrollFinal = useCallback(() => {
    if (!estaEnUltimoMensajeRef.current) return;
    requestAnimationFrame(() => {
      if (estaEnUltimoMensajeRef.current) {
        listaMensajesRef.current?.scrollToOffset({ offset: 0, animated: false });
      }
    });
  }, []);

  const manejarScrollMensajes = useCallback((
    { nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>,
  ) => {
    const alFinal = Math.max(0, nativeEvent.contentOffset.y) <= 48;
    estaEnUltimoMensajeRef.current = alFinal;
    setEstado({ clave, visible: !alFinal });
  }, [clave, setEstado]);

  useEffect(() => {
    estaEnUltimoMensajeRef.current = true;
    requestAnimationFrame(() => {
      listaMensajesRef.current?.scrollToOffset({ offset: 0, animated: false });
    });
  }, [conversacionId, tipoConversacion]);

  useEffect(() => {
    if (solicitudVolverArriba === ultimaSolicitudRef.current) return;
    ultimaSolicitudRef.current = solicitudVolverArriba;
    if (!conversacionId) {
      listaConversacionesRef.current?.scrollToOffset({ offset: 0, animated: true });
      return;
    }
    fijarUltimoMensaje();
  }, [solicitudVolverArriba, conversacionId, fijarUltimoMensaje]);

  return {
    listaMensajesRef,
    listaConversacionesRef,
    estaEnUltimoMensajeRef,
    fijarUltimoMensaje,
    mantenerScrollFinal,
    manejarScrollMensajes,
    mostrarIrAlFinal: estado?.clave === clave && estado.visible,
  };
}
