// Archivo: mobile/src/presentation/components/chat/CabeceraConversacionChat.tsx
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import type { ConversacionViaje, TipoConversacionChat } from '../../../modules/mensajeria';
import type { ViajeDto } from '../../../data/datasources/ViajesApi';
import { localidadVisible } from '../../../core/utils/localidad';
import { fechaHoraCorta } from '../../utils/FormatearChat';
import { formatearPrecio } from '../../../core/utils/formato';
import { colors } from '../../../core/theme/theme';
import { Avatar } from '../Avatar';
import { Icono } from '../Icono';
import { styles } from '../../styles/PantallaMensajes.styles';

interface Props {
  nombre: string;
  foto?: string;
  tipoConversacion: TipoConversacionChat;
  conversacionViaje?: ConversacionViaje;
  viaje?: ViajeDto | null;
  otroUsuarioId?: string;
  compactaPorTeclado?: boolean;
  socketConectado: boolean;
  redDisponible: boolean | null;
  onVolver: () => void;
  onGestionarPrivacidad: () => void;
  onAbrirPerfil?: (usuarioId: string) => void;
  onAbrirDetalleViaje?: (viajeId: string) => void;
}

/** Cabecera plana estilo mensajería: identidad arriba y resumen del viaje en una franja fija. */
export function CabeceraConversacionChat({
  nombre,
  foto,
  tipoConversacion,
  conversacionViaje,
  viaje,
  otroUsuarioId,
  compactaPorTeclado = false,
  socketConectado,
  redDisponible,
  onVolver,
  onGestionarPrivacidad,
  onAbrirPerfil,
  onAbrirDetalleViaje,
}: Props) {
  const puedeAbrirPerfil = Boolean(onAbrirPerfil && otroUsuarioId);
  const estadoConexion = redDisponible === false
    ? 'Sin conexión'
    : socketConectado ? 'En línea' : 'Reconectando…';
  const colorConexion = redDisponible === false
    ? colors.danger
    : socketConectado ? colors.success : colors.warning;
  const abrirPerfil = () => {
    if (otroUsuarioId) onAbrirPerfil?.(otroUsuarioId);
  };
  const avatar = <Avatar nombre={nombre || 'Conversación'} foto={foto} tamano={compactaPorTeclado ? 32 : 36} />;

  return (
    <>
      <View style={[styles.cabeceraChatCompacta, compactaPorTeclado && styles.cabeceraChatTeclado]}>
        <Pressable
          onPress={onVolver}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Volver a conversaciones"
          style={styles.volverIcono}
        >
          <Icono nombre="arrow-left" tamano={22} color={colors.ink} />
        </Pressable>
        {puedeAbrirPerfil ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Ver perfil de ${nombre || 'Contacto'}`}
            onPress={abrirPerfil}
            style={({ pressed }) => [styles.avatarPerfilChatTocable, pressed && styles.perfilChatPresionado]}
          >
            {avatar}
          </Pressable>
        ) : avatar}
        <View style={styles.cabeceraTextos}>
          <Pressable
            accessibilityRole={puedeAbrirPerfil ? 'button' : undefined}
            accessibilityLabel={puedeAbrirPerfil ? `Ver perfil de ${nombre || 'Contacto'}` : undefined}
            onPress={puedeAbrirPerfil ? abrirPerfil : undefined}
            style={({ pressed }) => [pressed && styles.perfilChatPresionado]}
          >
            <Text numberOfLines={1} style={styles.nombreChat}>{nombre || 'Conversación'}</Text>
          </Pressable>
          <View
            accessible
            accessibilityRole="text"
            accessibilityLiveRegion="polite"
            accessibilityLabel={`Estado de conexión: ${estadoConexion}.`}
            style={styles.estadoConexionFila}
          >
            <View importantForAccessibility="no" accessibilityElementsHidden style={[styles.estadoConexionPunto, { backgroundColor: colorConexion }]} />
            <Text accessible={false} style={styles.estadoConexionTexto}>{estadoConexion}</Text>
          </View>
        </View>
        <Pressable
          onPress={onGestionarPrivacidad}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Privacidad y bloqueo del chat"
          style={styles.accionesPrivacidad}
        >
          <Icono nombre="more-vertical" tamano={21} color={colors.ink} />
        </Pressable>
      </View>

      {tipoConversacion === 'viaje' && conversacionViaje ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Abrir seguimiento del viaje: ${localidadVisible(conversacionViaje.origen)} a ${localidadVisible(conversacionViaje.destino)}`}
          accessibilityHint="Abre el estado y los detalles del recorrido asociado a esta conversación."
          disabled={!onAbrirDetalleViaje || !viaje?.id}
          onPress={() => {
            if (viaje?.id) onAbrirDetalleViaje?.(viaje.id);
          }}
          style={({ pressed }) => [
            styles.contextoViaje,
            pressed && styles.contextoViajePresionado,
            (!onAbrirDetalleViaje || !viaje?.id) && styles.contextoViajeSinAccion,
          ]}
        >
          <View style={styles.contextoIcono}>
            <Icono nombre="navigation" tamano={15} color={colors.primaryDark} />
          </View>
          <View style={styles.contextoDatos}>
            <Text style={styles.contextoRuta} numberOfLines={1}>
              {localidadVisible(conversacionViaje.origen)}{' → '}{localidadVisible(conversacionViaje.destino)}
            </Text>
            <Text style={styles.contextoFecha}>
              {fechaHoraCorta(viaje?.fecha_salida || conversacionViaje.fechaSalida)}
            </Text>
          </View>
          {viaje ? (
            <Text style={styles.contextoPrecio}>
              {formatearPrecio(viaje.precio_por_asiento)}
              <Text style={styles.contextoUnidad}>/asiento</Text>
            </Text>
          ) : null}
          {onAbrirDetalleViaje && viaje?.id ? <Icono nombre="chevron-right" tamano={17} color={colors.primaryDark} /> : null}
        </Pressable>
      ) : null}
    </>
  );
}
