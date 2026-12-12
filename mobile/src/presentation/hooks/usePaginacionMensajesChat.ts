// Archivo: mobile/src/presentation/hooks/usePaginacionMensajesChat.ts
import { useCallback, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import { agregarPaginaAnteriorMensajesChat, type TipoConversacionChat } from '../../modules/mensajeria';
import type { ServiciosChat } from './useServiciosChat';
import type { MensajeChatDto } from './useColaMensajesOffline';

interface Props {
  conversacionId: string | null;
  tipoConversacion: TipoConversacionChat;
  mensajes: MensajeChatDto[];
  hayMasMensajes: boolean;
  cargandoAnteriores: boolean;
  montadaRef: MutableRefObject<boolean>;
  generacionRef: MutableRefObject<number>;
  consultaRef: MutableRefObject<number>;
  cargandoRef: MutableRefObject<boolean>;
  conversacionActivaRef: MutableRefObject<{ id: string | null; tipo: TipoConversacionChat }>;
  cursorAnteriorRef?: MutableRefObject<string | null>;
  obtenerMensajesAnteriores: ServiciosChat['obtenerMensajesAnteriores'];
  setMensajes: Dispatch<SetStateAction<MensajeChatDto[]>>;
  setHayMasMensajes: Dispatch<SetStateAction<boolean>>;
  setCargandoAnteriores: Dispatch<SetStateAction<boolean>>;
  setError: Dispatch<SetStateAction<string | null>>;
}

/** Carga páginas anteriores sin mezclar conversaciones ni aplicar respuestas obsoletas. */
export function usePaginacionMensajesChat({
  conversacionId,
  tipoConversacion,
  mensajes,
  hayMasMensajes,
  cargandoAnteriores,
  montadaRef,
  generacionRef,
  consultaRef,
  cargandoRef,
  conversacionActivaRef,
  cursorAnteriorRef,
  obtenerMensajesAnteriores,
  setMensajes,
  setHayMasMensajes,
  setCargandoAnteriores,
  setError,
}: Props) {
  return useCallback(async () => {
    if (
      !montadaRef.current
      || !conversacionId
      || !hayMasMensajes
      || cargandoAnteriores
      || cargandoRef.current
    ) return;

    const generacion = generacionRef.current;
    const solicitud = ++consultaRef.current;
    cargandoRef.current = true;
    const cursor = cursorAnteriorRef?.current ?? [...mensajes]
      .filter(mensaje => mensaje.conversacion_id === conversacionId && !mensaje.id.startsWith('local-'))
      .sort((a, b) => a.creado.localeCompare(b.creado))[0]?.creado;

    if (!cursor) {
      if (solicitud === consultaRef.current) {
        cargandoRef.current = false;
        setHayMasMensajes(false);
      }
      return;
    }

    setCargandoAnteriores(true);
    try {
      const anteriores = await obtenerMensajesAnteriores(
        conversacionId,
        tipoConversacion,
        cursor,
        50,
      );
      if (
        !montadaRef.current
        || generacion !== generacionRef.current
        || conversacionActivaRef.current.id !== conversacionId
        || conversacionActivaRef.current.tipo !== tipoConversacion
      ) return;

      setMensajes(actuales => agregarPaginaAnteriorMensajesChat(actuales, anteriores));
      if (cursorAnteriorRef && anteriores.cursorAnterior !== undefined) {
        cursorAnteriorRef.current = anteriores.cursorAnterior;
      }
      setHayMasMensajes(anteriores.hayMasAnteriores ?? anteriores.length >= 50);
    } catch (error) {
      if (
        montadaRef.current
        && generacion === generacionRef.current
        && conversacionActivaRef.current.id === conversacionId
        && conversacionActivaRef.current.tipo === tipoConversacion
      ) {
        setError(error instanceof Error
          ? error.message
          : 'No se pudieron cargar los mensajes anteriores.');
      }
    } finally {
      if (solicitud === consultaRef.current) {
        cargandoRef.current = false;
        if (montadaRef.current && generacion === generacionRef.current) {
          setCargandoAnteriores(false);
        }
      }
    }
  }, [
    montadaRef,
    generacionRef,
    consultaRef,
    cargandoRef,
    conversacionActivaRef,
    cursorAnteriorRef,
    conversacionId,
    tipoConversacion,
    mensajes,
    hayMasMensajes,
    cargandoAnteriores,
    obtenerMensajesAnteriores,
    setMensajes,
    setHayMasMensajes,
    setCargandoAnteriores,
    setError,
  ]);
}

