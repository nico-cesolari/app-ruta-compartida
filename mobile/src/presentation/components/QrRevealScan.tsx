// Archivo: mobile/src/presentation/components/QrRevealScan.tsx
/** Anima la aparición del código QR mediante un barrido visual. */
// Archivo: src/presentation/components/QrRevealScan.tsx
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors } from '../../core/theme/theme';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { QrCobroVectorial } from './QrCobroVectorial';

interface Props {
  matriz: boolean[][];
  size?: number;
  jugar: boolean;
  reducirMovimiento?: boolean;
  onTerminado?: () => void;
}

export function QrRevealScan({ matriz, size = 248, jugar, reducirMovimiento = false, onTerminado }: Props) {
  const p = useSharedValue(0);

  useEffect(() => {
    if (!jugar) { p.value = 0; return; }
    if (reducirMovimiento) { p.value = 1; onTerminado?.(); return; }
    p.value = withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) }, fin => {
      if (fin && onTerminado) runOnJS(onTerminado)();
    });
  }, [jugar, reducirMovimiento, onTerminado, p]);

  const cortina = useAnimatedStyle(() => ({ transform: [{ translateX: p.value * size }] }));
  const linea = useAnimatedStyle(() => ({
    transform: [{ translateX: p.value * size }],
    opacity: p.value >= 1 ? 0 : 1,
  }));

  return (
    <View style={[estilos.marco, { width: size, height: size }]}>
      <QrCobroVectorial matriz={matriz} size={size} />
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, estilos.cortina, cortina]} />
      <Animated.View pointerEvents="none" style={[estilos.linea, linea]} />
    </View>
  );
}

const estilos = StyleSheet.create({
  marco: { borderRadius: 16, overflow: 'hidden', backgroundColor: '#FFFFFF' },
  cortina: { backgroundColor: '#FFFFFF' },
  linea: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 3, backgroundColor: colors.primaryAction },
});