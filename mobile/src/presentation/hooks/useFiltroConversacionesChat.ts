// Archivo: mobile/src/presentation/hooks/useFiltroConversacionesChat.ts
import { useMemo } from 'react';
import type { ConversacionAmigo, ConversacionViaje } from '../../modules/mensajeria';
import { localidadVisible } from '../../core/utils/localidad';
import { normalizarTextoBusquedaChat } from '../utils/FormatearChat';

interface Props {
  viajes: ConversacionViaje[];
  amigos: ConversacionAmigo[];
  busqueda: string;
}

/** Normaliza y filtra ambos tipos de conversación sin recalcular en cada render. */
export function useFiltroConversacionesChat({
  viajes,
  amigos,
  busqueda,
}: Props) {
  const consulta = useMemo(
    () => normalizarTextoBusquedaChat(busqueda),
    [busqueda],
  );

  const viajesFiltrados = useMemo(() => {
    if (!consulta) return viajes;
    return viajes.filter(conversacion => [
      conversacion.nombreOtro,
      localidadVisible(conversacion.origen),
      localidadVisible(conversacion.destino),
      conversacion.ultimoMensaje,
    ].some(valor => normalizarTextoBusquedaChat(valor).includes(consulta)));
  }, [consulta, viajes]);

  const amigosFiltrados = useMemo(() => {
    if (!consulta) return amigos;
    return amigos.filter(conversacion => [
      conversacion.nombreOtro,
      conversacion.emailOtro,
      conversacion.ultimoMensaje,
    ].some(valor => normalizarTextoBusquedaChat(valor).includes(consulta)));
  }, [amigos, consulta]);

  return {
    consulta,
    viajesFiltrados,
    amigosFiltrados,
  };
}
