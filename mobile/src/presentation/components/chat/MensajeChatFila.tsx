// Archivo: mobile/src/presentation/components/chat/MensajeChatFila.tsx
import React from 'react';
import { Text, View } from 'react-native';
import type { MensajeChatDto } from '../../hooks/useColaMensajesOffline';
import { etiquetaDiaChat } from '../../utils/FormatearChat';
import { ContenidoBurbujaChat, type AccionesContenidoMensajeChat, type ContextoVisualMensajeChat } from './ContenidoBurbujaChat';
import { styles } from '../../styles/PantallaMensajes.styles';

interface Props {
  mensaje: MensajeChatDto;
  mensajes: MensajeChatDto[];
  indice: number;
  destacado?: boolean;
  usuarioId?: string;
  contexto: ContextoVisualMensajeChat;
  acciones: AccionesContenidoMensajeChat;
}

/** Presenta las burbujas sin avatar por mensaje, agrupadas como en un chat entre dos personas. */
export function MensajeChatFila({
  mensaje,
  mensajes,
  indice,
  destacado = false,
  usuarioId,
  contexto,
  acciones,
}: Props) {
  const propio = mensaje.autor_id === usuarioId;
  const diaActual = etiquetaDiaChat(mensaje.creado);
  const diaAnterior = indice > 0 ? etiquetaDiaChat(mensajes[indice - 1].creado) : null;
  const diaSiguiente = indice < mensajes.length - 1 ? etiquetaDiaChat(mensajes[indice + 1].creado) : null;
  const separarDia = indice === 0 || diaActual !== diaAnterior;
  const mismoEmisorAnterior = indice > 0
    && mensajes[indice - 1].autor_id === mensaje.autor_id
    && diaActual === diaAnterior;
  const mismoEmisorSiguiente = indice < mensajes.length - 1
    && mensajes[indice + 1].autor_id === mensaje.autor_id
    && diaActual === diaSiguiente;

  return (
    <>
      {separarDia ? (
        <View style={styles.separadorFecha}>
          <Text style={styles.separadorFechaTexto}>{diaActual}</Text>
        </View>
      ) : null}
      <View style={[
        styles.filaMensaje,
        propio ? styles.filaMensajePropio : styles.filaMensajeOtro,
        mismoEmisorAnterior && styles.filaMensajeAgrupada,
      ]}>
        <ContenidoBurbujaChat
          mensaje={mensaje}
          destacado={destacado}
          propio={propio}
          mismoEmisorAnterior={mismoEmisorAnterior}
          mismoEmisorSiguiente={mismoEmisorSiguiente}
          contexto={contexto}
          acciones={acciones}
        />
      </View>
    </>
  );
}
