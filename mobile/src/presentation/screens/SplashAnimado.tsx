// Archivo: mobile/src/presentation/screens/SplashAnimado.tsx
/** Presenta la animación inicial mientras se prepara la aplicación. */
// Archivo SplashAnimado.tsx
import React, { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, spacing } from '../../core/theme/theme';
import { usePreferenciaMovimientoReducido } from '../hooks/usePreferenciaMovimientoReducido';
import { LogoPin } from '../components/marca/LogoPin';

export function SplashAnimado() {
  const [caida] = useState(() => new Animated.Value(0));
  const [texto] = useState(() => new Animated.Value(0));
  const [onda] = useState(() => new Animated.Value(0));
  const reducirMovimiento = usePreferenciaMovimientoReducido();

  useEffect(() => {
    if (reducirMovimiento !== false) {
      caida.setValue(1);
      texto.setValue(1);
      onda.setValue(0);
      return;
    }

    Animated.sequence([
      Animated.spring(caida, {
        toValue: 1,
        friction: 5,
        tension: 70,
        useNativeDriver: true,
      }),
      Animated.timing(texto, {
        toValue: 1,
        duration: 450,
        useNativeDriver: true,
      }),
    ]).start();

    const loop = Animated.loop(
      Animated.timing(onda, {
        toValue: 1,
        duration: 1600,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [caida, texto, onda, reducirMovimiento]);

  const trasladar = caida.interpolate({ inputRange: [0, 1], outputRange: [-60, 0] });
  const escalaOnda = onda.interpolate({ inputRange: [0, 1], outputRange: [0.6, 2.4] });
  const opacidadOnda = onda.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0] });

  return (
    <View style={styles.fondo}>
      <View style={styles.centroLogo}>
        <Animated.View
          style={[styles.onda, { opacity: opacidadOnda, transform: [{ scale: escalaOnda }] }]}
        />
        <Animated.View
          style={{ opacity: caida, transform: [{ translateY: trasladar }, { scale: caida }] }}
        >
          <LogoPin tamano={72} />
        </Animated.View>
      </View>
      <Animated.View style={{ opacity: texto, alignItems: 'center' }}>
        <Text style={styles.marca}>
          Ruta<Text style={styles.marcaLigera}>Compartida</Text>
        </Text>
        <View style={styles.detalleMarca}>
          <View style={styles.lineaMarca} />
          <Text style={styles.lema}>Viajá mejor, compartí el camino</Text>
          <View style={styles.lineaMarca} />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  centroLogo: { width: 160, height: 160, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg },
  onda: { position: 'absolute', width: 100, height: 100, borderRadius: 50, backgroundColor: colors.primary },
  marca: { fontSize: 36, fontWeight: '800', color: colors.ink, letterSpacing: -1.2, lineHeight: 44 },
  marcaLigera: { fontWeight: '300', letterSpacing: -1.4 },
  detalleMarca: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, marginTop: spacing.md },
  lineaMarca: { width: 22, height: 1, backgroundColor: colors.primarySoftBorder },
  lema: { fontSize: fontSize.sm, color: colors.textMuted, letterSpacing: 0.1 },
});