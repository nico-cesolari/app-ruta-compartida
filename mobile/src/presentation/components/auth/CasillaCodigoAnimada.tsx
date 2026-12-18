// Archivo: mobile/src/presentation/components/auth/CasillaCodigoAnimada.tsx
/** Renderiza una casilla OTP y anima su transición al estado verificado. */
import React, { useEffect } from 'react';
import { Animated as NativeAnimated, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { REGISTRO_EXITO } from '../../animations/registroExito.config';

interface Props {
  indice: number;
  ancho: number;
  caracter: string;
  activa: boolean;
  error: boolean;
  bloqueada: boolean;
  animarExito: boolean;
  reducirMovimiento: boolean;
  cursorOpacidad: NativeAnimated.Value;
  onPress: () => void;
}

/** Muestra un carácter y aplica el pulso escalonado tras validar el código. */
export function CasillaCodigoAnimada({
  indice,
  ancho,
  caracter,
  activa,
  error,
  bloqueada,
  animarExito,
  reducirMovimiento,
  cursorOpacidad,
  onPress,
}: Props) {
  const progresoColor = useSharedValue(0);
  const progresoPulso = useSharedValue(0);

  useEffect(() => {
    if (!animarExito) {
      progresoColor.value = 0;
      progresoPulso.value = 0;
      return;
    }

    progresoColor.value = withDelay(
      indice * REGISTRO_EXITO.STAGGER_MS,
      withTiming(1, {
        duration: reducirMovimiento ? 0 : REGISTRO_EXITO.CELL_COLOR_MS,
      }),
    );

    if (reducirMovimiento) {
      progresoPulso.value = 0;
      return;
    }

    progresoPulso.value = withDelay(
      indice * REGISTRO_EXITO.STAGGER_MS,
      withSequence(
        withTiming(1, { duration: REGISTRO_EXITO.CELL_PULSE_MS / 2 }),
        withTiming(0, { duration: REGISTRO_EXITO.CELL_PULSE_MS / 2 }),
      ),
    );
  }, [animarExito, indice, reducirMovimiento, progresoColor, progresoPulso]);

  const estiloAnimado = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      progresoColor.value,
      [0, 1],
      [error ? '#FEF3F2' : '#FFFFFF', '#E8F5EC'],
    ),
    borderColor: interpolateColor(
      progresoColor.value,
      [0, 1],
      [error ? '#D92D20' : activa ? '#B45309' : caracter ? 'rgba(17, 27, 58, 0.20)' : '#E3E6EF', '#1F7A3E'],
    ),
    opacity: bloqueada && !animarExito ? 0.7 : 1,
    transform: [{ scale: 1 + progresoPulso.value * 0.06 }],
  }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Carácter ${indice + 1} de 6`}
      accessibilityHint="Tocá para enfocar el código de verificación."
      accessibilityState={{ disabled: bloqueada || animarExito }}
      disabled={bloqueada || animarExito}
      onPress={onPress}
      style={{ width: ancho }}
    >
      <Animated.View
        style={[
          styles.casilla,
          { width: ancho },
          caracter.length > 0 && styles.casillaCompleta,
          activa && styles.casillaActiva,
          error && styles.casillaError,
          estiloAnimado,
        ]}
      >
        {caracter ? (
          <Text style={styles.caracter}>{caracter}</Text>
        ) : activa ? (
          <NativeAnimated.View style={[styles.cursor, { opacity: reducirMovimiento ? 1 : cursorOpacidad }]} />
        ) : null}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  casilla: {
    height: 60,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#E3E6EF',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  casillaCompleta: { borderColor: 'rgba(17, 27, 58, 0.20)' },
  casillaActiva: {
    borderColor: '#B45309',
    shadowColor: '#B45309',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  casillaError: { borderColor: '#D92D20', backgroundColor: '#FEF3F2' },
  caracter: { color: '#111B3A', fontSize: 24, fontWeight: '700', textAlign: 'center' },
  cursor: { width: 2, height: 28, borderRadius: 1, backgroundColor: '#B45309' },
});
