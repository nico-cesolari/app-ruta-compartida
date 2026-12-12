// Archivo: mobile/src/presentation/components/OndasMarcadorGPS.tsx
/** Anima ondas alrededor del marcador de ubicación del vehículo. */
import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { colors } from '../../core/theme/theme';

interface Props { activa: boolean; }

const DURACION_ONDA_MS = 1600;
const DESFASE_ONDA_MS = DURACION_ONDA_MS / 3;

function AnilloGps({ indice, activa }: { indice: number; activa: boolean }) {
  const [progreso] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!activa) return undefined;
    progreso.setValue(0);
    const animacion = Animated.sequence([
      Animated.delay(indice * DESFASE_ONDA_MS),
      Animated.loop(Animated.sequence([
        Animated.timing(progreso, {
          toValue: 1,
          duration: DURACION_ONDA_MS,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(progreso, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])),
    ]);
    animacion.start();
    return () => { animacion.stop(); };
  }, [activa, indice, progreso]);

  const escala = progreso.interpolate({ inputRange: [0, 1], outputRange: [1, 3.5] });
  const opacidad = progreso.interpolate({ inputRange: [0, 0.12, 1], outputRange: [0.5, 0.42, 0] });
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.anilloAnimado, { opacity: opacidad, transform: [{ scale: escala }] }]}
    >
      <View style={styles.anillo} />
    </Animated.View>
  );
}

export function OndasMarcadorGPS({ activa }: Props) {
  const [opacidad] = useState(() => new Animated.Value(activa ? 1 : 0));
  useEffect(() => {
    Animated.timing(opacidad, {
      toValue: activa ? 1 : 0,
      duration: activa ? 120 : 180,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [activa, opacidad]);
  return (
    <Animated.View pointerEvents="none" style={[styles.contenedor, { opacity: opacidad }]}>
      <View style={styles.centro} />
      <AnilloGps indice={0} activa={activa} />
      <AnilloGps indice={1} activa={activa} />
      <AnilloGps indice={2} activa={activa} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  contenedor: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  centro: { position: 'absolute', width: 5, height: 5, borderRadius: 2.5, backgroundColor: colors.primary, opacity: 0.8 },
  anilloAnimado: { position: 'absolute', width: 18, height: 18, borderRadius: 9 },
  // El borde queda en una vista estática: el driver nativo solo anima opacidad y escala.
  anillo: { ...StyleSheet.absoluteFill, borderRadius: 9, borderWidth: 1.6, borderColor: colors.primary },
});
