// Archivo: mobile/src/presentation/components/SkeletonFrame.tsx
/** Contenedor común de precarga con pulso discreto y accesibilidad unificada. */
import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View, type ViewStyle } from 'react-native';
import { usePreferenciaMovimientoReducido } from '../hooks/usePreferenciaMovimientoReducido';

interface Props {
  etiqueta: string;
  children: React.ReactNode;
  style?: ViewStyle;
  testID?: string;
}

export function SkeletonFrame({ etiqueta, children, style, testID }: Props) {
  const reducirMovimiento = usePreferenciaMovimientoReducido();
  const progreso = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducirMovimiento !== false) {
      progreso.setValue(0);
      return undefined;
    }

    const animacion = Animated.loop(
      Animated.sequence([
        Animated.timing(progreso, {
          toValue: 1,
          duration: 850,
          useNativeDriver: true,
        }),
        Animated.timing(progreso, {
          toValue: 0,
          duration: 850,
          useNativeDriver: true,
        }),
      ]),
    );
    animacion.start();
    return () => animacion.stop();
  }, [progreso, reducirMovimiento]);

  const opacidad = progreso.interpolate({
    inputRange: [0, 1],
    outputRange: [0.68, 1],
  });

  return (
    <Animated.View
      testID={testID}
      style={[styles.contenedor, style, { opacity: opacidad }]}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={etiqueta}
      accessibilityState={{ busy: true }}
      accessibilityLiveRegion="polite"
    >
      <View accessible={false} importantForAccessibility="no-hide-descendants">
        {children}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    width: '100%',
  },
});
