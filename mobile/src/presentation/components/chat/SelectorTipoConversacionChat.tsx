// Archivo: mobile/src/presentation/components/chat/SelectorTipoConversacionChat.tsx
import React from 'react';
import { Animated, Pressable, View } from 'react-native';
import type { TipoConversacionChat } from '../../../modules/mensajeria';
import type { useAnimacionPestanasChat } from '../../hooks/useAnimacionPestanasChat';
import { styles } from '../../styles/PantallaMensajes.styles';

type Animacion = Pick<
  ReturnType<typeof useAnimacionPestanasChat>,
  | 'setAnchoTabs'
  | 'anchoSegmento'
  | 'opacidadPildora'
  | 'desplazamientoPildora'
  | 'escalaPildora'
  | 'opacidadViajesNormal'
  | 'opacidadViajesActiva'
  | 'opacidadAmigosNormal'
  | 'opacidadAmigosActiva'
  | 'seleccionarTipoLista'
  | 'presionarPildora'
  | 'soltarPildora'
>;

interface Props {
  tipoSeleccionado: TipoConversacionChat;
  animacion: Animacion;
  viajesNoLeidos: number;
  amigosNoLeidos: number;
}

/** Selector segmentado con la píldora animada y sus indicadores de lectura. */
export function SelectorTipoConversacionChat({
  tipoSeleccionado,
  animacion,
  viajesNoLeidos,
  amigosNoLeidos,
}: Props) {
  return (
    <View
      style={styles.tabs}
      onLayout={evento => animacion.setAnchoTabs(evento.nativeEvent.layout.width)}
      accessibilityRole="tablist"
      accessibilityLabel="Tipo de conversaciones"
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.tabPildora,
          {
            width: animacion.anchoSegmento,
            opacity: animacion.opacidadPildora,
            transform: [
              { translateX: animacion.desplazamientoPildora },
              { scale: animacion.escalaPildora },
            ],
          },
        ]}
      />
      <Pressable
        accessibilityRole="tab"
        accessibilityLabel={viajesNoLeidos > 0
          ? `Conversaciones de viajes, ${viajesNoLeidos} con mensajes sin leer`
          : 'Conversaciones de viajes'}
        accessibilityState={{ selected: tipoSeleccionado === 'viaje' }}
        onPress={() => animacion.seleccionarTipoLista('viaje')}
        onPressIn={animacion.presionarPildora}
        onPressOut={animacion.soltarPildora}
        style={styles.tab}
      >
        <View
          style={styles.tabContenido}
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <View style={styles.tabTextoStack}>
            <Animated.Text style={[styles.tabTexto, { opacity: animacion.opacidadViajesNormal }]}>
              Viajes
            </Animated.Text>
            <Animated.Text
              style={[
                styles.tabTexto,
                styles.tabTextoActivo,
                styles.tabTextoSuperpuesto,
                { opacity: animacion.opacidadViajesActiva },
              ]}
            >
              Viajes
            </Animated.Text>
          </View>
          {viajesNoLeidos > 0 ? (
            <View style={styles.contadorNoLeido}>
              <Animated.Text style={styles.contadorNoLeidoTexto}>
                {viajesNoLeidos > 99 ? '99+' : viajesNoLeidos}
              </Animated.Text>
            </View>
          ) : null}
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="tab"
        accessibilityLabel={amigosNoLeidos > 0
          ? `Conversaciones con amigos, ${amigosNoLeidos} con mensajes sin leer`
          : 'Conversaciones con amigos'}
        accessibilityState={{ selected: tipoSeleccionado === 'amigo' }}
        onPress={() => animacion.seleccionarTipoLista('amigo')}
        onPressIn={animacion.presionarPildora}
        onPressOut={animacion.soltarPildora}
        style={styles.tab}
      >
        <View
          style={styles.tabContenido}
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <View style={styles.tabTextoStack}>
            <Animated.Text style={[styles.tabTexto, { opacity: animacion.opacidadAmigosNormal }]}>
              Amigos
            </Animated.Text>
            <Animated.Text
              style={[
                styles.tabTexto,
                styles.tabTextoActivo,
                styles.tabTextoSuperpuesto,
                { opacity: animacion.opacidadAmigosActiva },
              ]}
            >
              Amigos
            </Animated.Text>
          </View>
          {amigosNoLeidos > 0 ? (
            <View style={styles.contadorNoLeido}>
              <Animated.Text style={styles.contadorNoLeidoTexto}>
                {amigosNoLeidos > 99 ? '99+' : amigosNoLeidos}
              </Animated.Text>
            </View>
          ) : null}
        </View>
      </Pressable>
    </View>
  );
}
