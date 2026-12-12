// Archivo: mobile/src/presentation/hooks/useCargaMensajesChat.ts
import { useCallback, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import { combinarMensajesChat } from '../../modules/mensajeria';
import type { TipoConversacionChat } from '../../modules/mensajeria';
import type { MensajeChatDto, MensajeTextoPendiente } from './useColaMensajesOffline';
import { mensajeLocalDesdeCola } from '../utils/MensajeLocalDesdeCola';

interface OpcionesCargaMensajesChat {
  montadaRef: MutableRefObject<boolean>;
  consultaRef: MutableRefObject<number>;
  generacionRef: MutableRefObject<number>;
  conversacionActivaRef: MutableRefObject<{ id: string | null; tipo: TipoConversacionChat }>;
  colaMensajesOfflineRef: MutableRefObject<MensajeTextoPendiente[]>;
  mensajeObjetivoPendienteRef?: MutableRefObject<string | null>;
  cursorAnteriorRef?: MutableRefObject<string | null>;
  obtenerMensajes: (id: string, tipo: TipoConversacionChat, opciones?: { around?: string }) => Promise<MensajeChatDto[] & { hayMasAnteriores?: boolean; cursorAnterior?: string | null }>;
  setMensajes: Dispatch<SetStateAction<MensajeChatDto[]>>;
  setHayMasMensajes: Dispatch<SetStateAction<boolean>>;
  setCargandoMensajes: Dispatch<SetStateAction<boolean>>;
  setError: Dispatch<SetStateAction<string | null>>;
}

/** Carga la conversación activa, descarta respuestas obsoletas y reconcilia envíos locales. */
export function useCargaMensajesChat({
  montadaRef,
  consultaRef,
  generacionRef,
  conversacionActivaRef,
  colaMensajesOfflineRef,
  mensajeObjetivoPendienteRef,
  cursorAnteriorRef,
  obtenerMensajes,
  setMensajes,
  setHayMasMensajes,
  setCargandoMensajes,
  setError,
}: OpcionesCargaMensajesChat) {
  const cargarMensajes = useCallback(async (
    id: string, tipo: TipoConversacionChat,
  ): Promise<boolean> => {
    const consulta = ++consultaRef.current;
    const generacion = generacionRef.current;
    try {
      const mensajeObjetivo = mensajeObjetivoPendienteRef?.current ?? null;
      const lista = await obtenerMensajes(
        id,
        tipo,
        mensajeObjetivo ? { around: mensajeObjetivo } : undefined,
      );
      if (!montadaRef.current || consulta !== consultaRef.current
        || generacion !== generacionRef.current
        || conversacionActivaRef.current.id !== id
        || conversacionActivaRef.current.tipo !== tipo) return false;
      if (mensajeObjetivo && mensajeObjetivoPendienteRef?.current === mensajeObjetivo) {
        mensajeObjetivoPendienteRef.current = null;
      }
      if (cursorAnteriorRef) {
        cursorAnteriorRef.current = lista.cursorAnterior ?? null;
      }
      setHayMasMensajes(lista.hayMasAnteriores ?? lista.length >= 50);
      setMensajes(actuales => combinarMensajesChat({
        conversacionId: id,
        actuales,
        recibidos: lista,
        mensajesLocalesOffline: colaMensajesOfflineRef.current
          .filter(pendiente => pendiente.conversacionId === id)
          .map(mensajeLocalDesdeCola),
      }));
      setError(null);
      return true;
    } catch (error) {
      if (montadaRef.current && consulta === consultaRef.current
        && generacion === generacionRef.current
        && conversacionActivaRef.current.id === id
        && conversacionActivaRef.current.tipo === tipo) {
        setError(error instanceof Error ? error.message : 'No se pudo abrir la conversación.');
      }
      return false;
    } finally {
      if (montadaRef.current && consulta === consultaRef.current
        && generacion === generacionRef.current
        && conversacionActivaRef.current.id === id
        && conversacionActivaRef.current.tipo === tipo) {
        setCargandoMensajes(false);
      }
    }
  }, [
    colaMensajesOfflineRef, consultaRef, conversacionActivaRef, mensajeObjetivoPendienteRef, cursorAnteriorRef,
    generacionRef, montadaRef, obtenerMensajes, setCargandoMensajes,
    setError, setHayMasMensajes, setMensajes,
  ]);

  return { cargarMensajes };
}
