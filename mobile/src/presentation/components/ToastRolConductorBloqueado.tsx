// Archivo: mobile/src/presentation/components/ToastRolConductorBloqueado.tsx
/** Aviso flotante que explica cómo habilitar el rol de conductor. */
import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  Easing,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icono } from './Icono';

interface Props {
  visible: boolean;
  onOcultar: () => void;
  onAbrirHabilitacion: () => void;
}

export const alertaConductor = {
  fondo: '#1C212B',
  titulo: '#FFFFFF',
  texto: '#C9CCD3',
  link: '#EE8A4C',
  icono: '#EE8A4C',
  fondoIcono: '#33303A',
};

const DURACION_VISIBLE_MS = 6500;
const DURACION_SALIDA_MS = 250;

export function ToastRolConductorBloqueado({
  visible,
  onOcultar,
  onAbrirHabilitacion,
}: Props) {
  const insets = useSafeAreaInsets();
  const progreso = useRef(new Animated.Value(0)).current;
  const ocultandoRef = useRef(false);

  const ocultar = useCallback(() => {
    if (ocultandoRef.current) return;
    ocultandoRef.current = true;

    Animated.timing(progreso, {
      toValue: 0,
      duration: DURACION_SALIDA_MS,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) onOcultar();
    });
  }, [onOcultar, progreso]);

  useEffect(() => {
    if (!visible) return undefined;

    ocultandoRef.current = false;
    progreso.setValue(0);
    Animated.spring(progreso, {
      toValue: 1,
      tension: 82,
      friction: 9,
      useNativeDriver: true,
    }).start();

    const temporizador = setTimeout(ocultar, DURACION_VISIBLE_MS);
    return () => {
      clearTimeout(temporizador);
      progreso.stopAnimation();
    };
  }, [visible, ocultar, progreso]);

  const panResponder = useMemo(
    () => PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_evento, gesto) => (
        gesto.dy > 10 && gesto.dy > Math.abs(gesto.dx)
      ),
      onPanResponderRelease: (_evento, gesto) => {
        if (gesto.dy > 44) ocultar();
      },
    }),
    [ocultar],
  );

  if (!visible) return null;

  const desplazamientoY = progreso.interpolate({
    inputRange: [0, 1],
    outputRange: [28, 0],
  });

  return (
    <Animated.View
      {...panResponder.panHandlers}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        styles.contenedor,
        { bottom: Math.max(104, insets.bottom + 84) },
        { opacity: progreso, transform: [{ translateY: desplazamientoY }] },
      ]}
    >
      <View style={styles.iconoContenedor}>
        <Icono nombre="car" tamano={22} color={alertaConductor.icono} />
        <View style={styles.candadoContenedor}>
          <Icono nombre="lock" tamano={12} color={alertaConductor.icono} />
        </View>
      </View>

      <View style={styles.textos}>
        <Text style={styles.titulo}>Rol de conductor deshabilitado</Text>
        <View style={styles.mensaje}>
          <Text style={styles.mensajeTexto}>Para usarlo, activá </Text>
          <Pressable
            accessibilityRole="link"
            accessibilityLabel="Habilitar conductor"
            onPress={onAbrirHabilitacion}
            hitSlop={{ top: 13, bottom: 13, left: 2, right: 2 }}
            style={({ pressed }) => [
              styles.enlace,
              pressed && styles.enlacePresionado,
            ]}
          >
            <Text style={styles.enlaceTexto}>«Habilitar conductor»</Text>
          </Pressable>
          <Text style={styles.mensajeTexto}> en tus atajos.</Text>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 1000,
    elevation: 1000,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: alertaConductor.fondo,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.28,
    shadowRadius: 14,
  },
  iconoContenedor: {
    position: 'relative',
    width: 42,
    height: 42,
    borderRadius: 21,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: alertaConductor.fondoIcono,
  },
  candadoContenedor: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 19,
    height: 19,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: alertaConductor.fondoIcono,
    borderWidth: 1,
    borderColor: alertaConductor.fondo,
  },
  textos: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  titulo: {
    color: alertaConductor.titulo,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '800',
  },
  mensaje: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  mensajeTexto: {
    color: alertaConductor.texto,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '400',
    flexShrink: 1,
  },
  enlace: {
    alignSelf: 'center',
  },
  enlacePresionado: {
    opacity: 0.68,
  },
  enlaceTexto: {
    color: alertaConductor.link,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '400',
    textDecorationLine: 'underline',
    textDecorationColor: 'rgba(238,138,76,0.4)',
  },
});
