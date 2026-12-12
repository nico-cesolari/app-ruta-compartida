// Archivo: mobile/src/presentation/components/chat/FilaConversacionAmigoChat.tsx
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import type { ConversacionAmigo } from '../../../modules/mensajeria';
import { horaLista } from '../../utils/FormatearChat';
import { Avatar } from '../Avatar';
import { colors } from '../../../core/theme/theme';
import { Icono } from '../Icono';
import { styles } from '../../styles/PantallaMensajes.styles';
import {
  etiquetaMensajesNoLeidos,
  normalizarCantidadNoLeidos,
  textoInsigniaMensajesNoLeidos,
  vistaPreviaConversacion,
} from './presentacionConversacionChat';

interface Props {
  conversacion: ConversacionAmigo;
  usuarioId?: string;
  onAbrir: () => void;
  onEliminar: () => void;
}

/** Fila de un chat privado entre personas que son amigas. */
export function FilaConversacionAmigoChat({
  conversacion,
  usuarioId,
  onAbrir,
  onEliminar,
}: Props) {
  const nombre = conversacion.nombreOtro || 'Contacto de Ruta Compartida';
  const preview = vistaPreviaConversacion(
    conversacion.ultimoMensaje,
    conversacion.ultimoMensajeAutorId,
    usuarioId,
  );
  const cantidadNoLeidos = normalizarCantidadNoLeidos(conversacion.mensajesNoLeidos);
  const noLeidos = cantidadNoLeidos > 0;
  const rolesAccesibles = [
    conversacion.otroEsConductor ? 'Conductor' : '',
    conversacion.otroEsPasajero ? 'Pasajero' : '',
  ].filter(Boolean).join(' y ');

  return (
    <View style={styles.conversacionContenedor}>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Abrir conversación con ${nombre}.${rolesAccesibles ? ` ${rolesAccesibles}.` : ''} ${etiquetaMensajesNoLeidos(conversacion.mensajesNoLeidos)}${preview || 'Sin mensajes todavía.'}`}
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
            {conversacion.ultimoMensajeFecha
              ? horaLista(conversacion.ultimoMensajeFecha)
              : 'Sin mensajes'}
          </Text>
        </View>
        {rolesAccesibles ? (
          <View style={styles.rolesAmigo} accessibilityElementsHidden>
            {conversacion.otroEsConductor ? (
              <View style={[styles.rolAmigoBadge, styles.rolAmigoConductor]}>
                <Icono nombre="car-front" tamano={11} color={colors.primaryDark} />
                <Text style={[styles.rolAmigoTexto, styles.rolAmigoTextoConductor]}>Conductor</Text>
              </View>
            ) : null}
            {conversacion.otroEsPasajero ? (
              <View style={[styles.rolAmigoBadge, styles.rolAmigoPasajero]}>
                <Icono nombre="user" tamano={11} color={colors.textMuted} />
                <Text style={[styles.rolAmigoTexto, styles.rolAmigoTextoPasajero]}>Pasajero</Text>
              </View>
            ) : null}
          </View>
        ) : null}
        <View style={styles.filaVistaPrevia}>
          {preview ? (
            <Text numberOfLines={1} style={[styles.ultimo, noLeidos && styles.ultimoNoLeido]}>
              {preview}
            </Text>
          ) : (
            <Text numberOfLines={1} style={styles.ultimoVacio}>Empezá a escribirle</Text>
          )}
          {noLeidos ? <Text style={styles.badge}>{textoInsigniaMensajesNoLeidos(cantidadNoLeidos)}</Text> : null}
        </View>
      </View>
    </Pressable>
    </View>
  );
}
