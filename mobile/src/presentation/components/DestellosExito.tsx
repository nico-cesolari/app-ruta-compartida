// Archivo: mobile/src/presentation/components/DestellosExito.tsx
/**
 * Destellos breves de éxito reutilizables en flujos de la app.
 * Mantiene la animación aislada de las pantallas y respeta el movimiento reducido.
 */
import React, { useEffect } from 'react';
import { Animated, Easing, StyleSheet, View, useAnimatedValue } from 'react-native';

const RAYOS = Array.from({ length: 10 }, (_, indice) => {
  const angulo = (indice / 10) * Math.PI * 2;
  return {
    id: indice,
    x: Math.cos(angulo) * (indice % 2 ? 19 : 24),
    y: Math.sin(angulo) * (indice % 2 ? 19 : 24),
    giro: `${angulo * (180 / Math.PI) + 90}deg`,
    color: ['#0E9F6E', '#16A34A', '#22C55E', '#7BC96F', '#34D399'][indice % 5],
  };
});

interface DestellosExitoProps {
  activa: boolean;
  reducirMovimiento?: boolean;
}

/** Efecto de un solo disparo, sin confeti disperso ni animaciones infinitas. */
export function DestellosExito({ activa, reducirMovimiento = false }: DestellosExitoProps) {
  const progreso = useAnimatedValue(0);

  useEffect(() => {
    progreso.stopAnimation();
    if (!activa || reducirMovimiento) {
      progreso.setValue(0);
      return;
    }

    progreso.setValue(0);
    const animacion = Animated.timing(progreso, {
      toValue: 1,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animacion.start();
    return () => animacion.stop();
  }, [activa, reducirMovimiento, progreso]);

  if (!activa || reducirMovimiento) return null;

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
    >
      <Animated.View
        style={[
          styles.onda,
          {
            opacity: progreso.interpolate({ inputRange: [0, 0.12, 1], outputRange: [0, 0.48, 0] }),
            transform: [{ scale: progreso.interpolate({ inputRange: [0, 1], outputRange: [0.72, 2.5] }) }],
          },
        ]}
      />
      {RAYOS.map(rayo => (
        <Animated.View
          key={rayo.id}
          style={[
            styles.rayo,
            {
              backgroundColor: rayo.color,
              opacity: progreso.interpolate({ inputRange: [0, 0.12, 0.72, 1], outputRange: [0, 1, 0.82, 0] }),
              transform: [
                { translateX: progreso.interpolate({ inputRange: [0, 1], outputRange: [0, rayo.x] }) },
                { translateY: progreso.interpolate({ inputRange: [0, 1], outputRange: [0, rayo.y] }) },
                { rotate: rayo.giro },
                { scale: progreso.interpolate({ inputRange: [0, 0.16, 1], outputRange: [0.35, 1, 0.78] }) },
              ],
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  onda: {
    position: 'absolute',
    left: 1,
    top: 1,
    width: 42,
    height: 42,
    borderWidth: 2,
    borderColor: '#16A34A',
    borderRadius: 21,
  },
  rayo: {
    position: 'absolute',
    left: 20,
    top: 16,
    width: 4,
    height: 11,
    borderRadius: 3,
  },
});
