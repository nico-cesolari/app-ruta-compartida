// Archivo: mobile/src/presentation/components/chat/FilaConversacionViajeChat.tsx
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Icono } from '../Icono';
import type { ConversacionViaje } from '../../../modules/mensajeria';
import { localidadVisible } from '../../../core/utils/localidad';
import { colors } from '../../../core/theme/theme';
import { etiquetaDiaChat, horaLista } from '../../utils/FormatearChat';
import { Avatar } from '../Avatar';
import { styles } from '../../styles/PantallaMensajes.styles';
import {
  etiquetaMensajesNoLeidos,
  normalizarCantidadNoLeidos,
  textoInsigniaMensajesNoLeidos,
  vistaPreviaConversacion,
} from './presentacionConversacionChat';

interface Props {
  conversacion: ConversacionViaje;
  usuarioId?: string;
  onAbrir: () => void;
  onEliminar: () => void;
}

/** Fila de un chat asociado a una reserva o viaje. */
export function FilaConversacionViajeChat({
  conversacion,
  usuarioId,
  onAbrir,
  onEliminar,
}: Props) {
  const nombre = conversacion.nombreOtro || 'Contacto';
  const preview = vistaPreviaConversacion(
    conversacion.ultimoMensaje,
    conversacion.ultimoMensajeAutorId,
    usuarioId,
  );
  const cantidadNoLeidos = normalizarCantidadNoLeidos(conversacion.mensajesNoLeidos);
  const noLeidos = cantidadNoLeidos > 0;

  return (
    <View style={styles.conversacionContenedor}>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Abrir conversación con ${nombre}. ${etiquetaMensajesNoLeidos(conversacion.mensajesNoLeidos)}${preview || 'Sin mensajes todavía.'}`}
      accessibilityHint="Abrí el chat para conversar. Mantené presionado para eliminarlo."
      accessibilityActions={[{ name: 'longpress', label: 'Eliminar conversación' }]}
      onAccessibilityAction={evento => {
        if (evento.nativeEvent.actionName === 'longpress') onEliminar();
      }}
      onLongPress={onEliminar}
      delayLongPress={500}
      onPress={onAbrir}
      style={({ pressed }) => [
        styles.conversacion,
        noLeidos && styles.conversacionNoLeida,
        pressed && styles.conversacionPresionada,
      ]}
    >
      <Avatar nombre={nombre} foto={conversacion.fotoOtro || undefined} tamano={48} />
      <View style={styles.datosConversacion}>
        <View style={styles.fila}>
          <Text numberOfLines={1} style={[styles.nombre, noLeidos && styles.nombreNoLeido]}>
            {nombre}
          </Text>
          <Text style={[styles.horaLista, noLeidos && styles.horaListaNoLeida]}>
            {horaLista(conversacion.ultimoMensajeFecha || conversacion.fechaSalida)}
          </Text>
        </View>
        <View style={styles.rutaConversacionFila}>
          <Icono nombre="map-pin" tamano={12} color={noLeidos ? colors.primaryDark : colors.textMuted} />
          <Text numberOfLines={1} style={styles.ruta}>
            {localidadVisible(conversacion.origen)} → {localidadVisible(conversacion.destino)}
            {' · '}{etiquetaDiaChat(conversacion.fechaSalida)}
          </Text>
        </View>
        <View style={styles.filaVistaPrevia}>
          {preview ? (
            <Text numberOfLines={1} style={[styles.ultimo, noLeidos && styles.ultimoNoLeido]}>
              {preview}
            </Text>
          ) : (
            <Text numberOfLines={1} style={styles.ultimoVacio}>Iniciá la conversación</Text>
          )}
          {noLeidos ? <Text style={styles.badge}>{textoInsigniaMensajesNoLeidos(cantidadNoLeidos)}</Text> : null}
        </View>
      </View>
    </Pressable>
    </View>
  );
}
