/**
 * Archivo: mobile/src/presentation/components/DestellosLlegadaReserva.tsx
 * Responsabilidad: Mostrar una explosión breve de destellos al llegar una reserva.
 * SOLID: SRP; no conoce navegación ni estado de la reserva.
 */
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, useAnimatedValue, View } from 'react-native';
interface PuntoDestello { x: number; y: number }

interface Props {
  activa: boolean;
  centro: PuntoDestello | null;
  reducirMovimiento?: boolean;
  onCompletar?: () => void;
}

const DESTELLOS = Array.from({ length: 12 }, (_, indice) => {
  const angulo = (Math.PI * 2 * indice) / 12;
  const distancia = 40 + (indice % 3) * 12;
  return {
    id: indice,
    x: Math.cos(angulo) * distancia,
    y: Math.sin(angulo) * distancia,
    tamano: indice % 3 === 0 ? 6 : 4,
    color: indice % 2 === 0 ? '#EA580C' : '#FDBA74',
  };
});

export function DestellosLlegadaReserva({
  activa,
  centro,
  reducirMovimiento = false,
  onCompletar,
}: Props) {
  const progreso = useAnimatedValue(0);
  const centroX = centro?.x;
  const centroY = centro?.y;
  const onCompletarRef = useRef(onCompletar);

  useEffect(() => {
    onCompletarRef.current = onCompletar;
  }, [onCompletar]);

  useEffect(() => {
    if (!activa || centroX == null || centroY == null || reducirMovimiento) return;

    progreso.setValue(0);
    // Estallido amplio y seco: impacto visible, sin quedarse flotando en pantalla.
    const expansion = Animated.timing(progreso, {
      toValue: 0.82,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    const cierre = Animated.timing(progreso, {
      toValue: 1,
      duration: 28,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    });
    const animacion = Animated.sequence([expansion, cierre]);
    animacion.start(({ finished }) => {
      if (finished) onCompletarRef.current?.();
    });

    return () => animacion.stop();
  }, [activa, centro?.x, centro?.y, reducirMovimiento, progreso]);

  if (!activa || !centro || reducirMovimiento) return null;

  const opacidad = progreso.interpolate({
    inputRange: [0, 0.18, 1],
    outputRange: [0, 1, 0],
    extrapolate: 'clamp',
  });
  const escalaAnillo = progreso.interpolate({
    inputRange: [0, 1],
    outputRange: [0.35, 4.4],
    extrapolate: 'clamp',
  });

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View
        style={[
          styles.anillo,
          {
            left: centro.x - 7,
            top: centro.y - 7,
            opacity: opacidad,
            transform: [{ scale: escalaAnillo }],
          },
        ]}
      />
      {DESTELLOS.map(destello => (
        <Animated.View
          key={destello.id}
          style={[
            styles.particula,
            {
              left: centro.x - destello.tamano / 2,
              top: centro.y - destello.tamano / 2,
              width: destello.tamano,
              height: destello.tamano,
              borderRadius: destello.tamano,
              backgroundColor: destello.color,
              opacity: opacidad,
              transform: [
                {
                  translateX: progreso.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, destello.x],
                    extrapolate: 'clamp',
                  }),
                },
                {
                  translateY: progreso.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, destello.y],
                    extrapolate: 'clamp',
                  }),
                },
                {
                  scale: progreso.interpolate({
                    inputRange: [0, 0.25, 1],
                    outputRange: [0.2, 1.45, 0.3],
                    extrapolate: 'clamp',
                  }),
                },
              ],
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  anillo: {
    position: 'absolute',
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: '#EA580C',
  },
  particula: {
    position: 'absolute',
  },
});
