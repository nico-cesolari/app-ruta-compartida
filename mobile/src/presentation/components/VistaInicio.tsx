// Archivo: mobile/src/presentation/components/VistaInicio.tsx
/** Presenta la transición visual inicial mientras se restaura la sesión. */
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, spacing } from '../../core/theme/theme';
import { LogoPin } from './marca/LogoPin';

const TAMANO_PIN = 84;

/** Una onda que se expande y se desvanece en bucle. */
function Onda({ retraso }: { retraso: number }) {
  const [progreso] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const animacion = Animated.sequence([
      // El retraso se aplica solamente al comienzo.
      Animated.delay(retraso),

      // Después, la onda se repite indefinidamente.
      Animated.loop(
        Animated.timing(progreso, {
          toValue: 1,
          duration: 2200,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        { iterations: -1 },
      ),
    ]);

    animacion.start();

    return () => animacion.stop();
  }, [progreso, retraso]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.onda,
        {
          opacity: progreso.interpolate({
            inputRange: [0, 0.15, 1],
            outputRange: [0, 0.35, 0],
          }),
          transform: [
            {
              scale: progreso.interpolate({
                inputRange: [0, 1],
                outputRange: [0.5, 2.6],
              }),
            },
          ],
        },
      ]}
    />
  );
}

/** Punto de la ruta que late con un desfase. */
function Punto({ retraso }: { retraso: number }) {
  const [v] = useState(() => new Animated.Value(0.3));
  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.delay(retraso),
        Animated.timing(v, { toValue: 1, duration: 350, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0.3, duration: 350, useNativeDriver: true }),
        Animated.delay(600 - retraso),
      ]),
    );
    anim.start();
    return () => anim.stop();
  }, [v, retraso]);
  return <Animated.View style={[styles.punto, { opacity: v }]} />;
}

interface Props {
  /** Texto bajo la marca (por defecto un eslogan). */
  mensaje?: string;
  onReintentar?: () => void;
  reintentando?: boolean;
  mostrarError?: boolean;
  mensajeError?: string;
}

export function SplashView({
  mensaje = 'Preparando tu experiencia',
  onReintentar,
  reintentando = false,
  mostrarError = false,
  mensajeError,
}: Props) {
  const [caida] = useState(() => new Animated.Value(0));
  const [sombra] = useState(() => new Animated.Value(0));
  const [texto] = useState(() => new Animated.Value(0));
  const [demoraDetectada, setDemoraDetectada] = useState(false);
  const mostrarAviso = demoraDetectada || mostrarError;
  useEffect(() => {
    const temporizador = setTimeout(() => setDemoraDetectada(true), 12000);
    return () => clearTimeout(temporizador);
  }, []);

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.spring(caida, {
          toValue: 1,
          friction: 4,
          tension: 70,
          useNativeDriver: true,
        }),
        Animated.timing(sombra, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(texto, {
        toValue: 1,
        duration: 500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [caida, sombra, texto]);

  return (
    <View style={styles.fondo} accessibilityLabel="Cargando RutaCompartida">
      <View style={styles.escena}>
        <Onda retraso={0} />
        <Onda retraso={730} />
        <Onda retraso={1460} />

        <Animated.View
          style={[
            styles.sombra,
            {
              opacity: sombra.interpolate({
                inputRange: [0, 1],
                outputRange: [0, 0.25],
              }),
              transform: [{ scaleX: caida }],
            },
          ]}
        />
        <Animated.View
          style={{
            opacity: caida.interpolate({
              inputRange: [0, 0.3],
              outputRange: [0, 1],
              extrapolate: 'clamp',
            }),
            transform: [
              {
                translateY: caida.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-90, 0],
                }),
              },
              {
                scale: caida.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.6, 1],
                }),
              },
            ],
          }}
        >
          <LogoPin tamano={TAMANO_PIN} color="#FFFFFF" colorPunto={colors.primary} />
        </Animated.View>
      </View>

      <Animated.View
        style={{
          alignItems: 'center',
          opacity: texto,
          transform: [
            {
              translateY: texto.interpolate({
                inputRange: [0, 1],
                outputRange: [14, 0],
              }),
            },
          ],
        }}
      >
        <Text style={styles.marca}>
          Ruta<Text style={styles.marcaLigera}>Compartida</Text>
        </Text>
        <Text style={styles.eslogan}>{mensaje}</Text>
      </Animated.View>

      {!mostrarAviso ? (
        <View
          style={styles.puntos}
          accessibilityRole="progressbar"
          accessibilityLabel="Preparando Ruta Compartida"
        >
          <Punto retraso={0} />
          <Punto retraso={200} />
          <Punto retraso={400} />
        </View>
      ) : (
        <View style={styles.avisoDemora} accessibilityRole="alert">
          <Text style={styles.avisoDemoraTexto}>
            {mensajeError ??
              'Está tardando más de lo habitual. Revisá tu conexión y volvé a intentar.'}
          </Text>

          {onReintentar ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Reintentar"
              accessibilityState={{
                disabled: reintentando,
                busy: reintentando,
              }}
              disabled={reintentando}
              onPress={onReintentar}
              style={({ pressed }) => [
                styles.botonReintentar,
                pressed && !reintentando && styles.botonReintentarPresionado,
                reintentando && styles.botonReintentarDeshabilitado,
              ]}
            >
              {reintentando ? (
                <ActivityIndicator size="small" color={colors.primaryAction} />
              ) : null}

              <Text style={styles.botonReintentarTexto}>
                {reintentando ? 'Reintentando…' : 'Reintentar'}
              </Text>
            </Pressable>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fondo: {
    flex: 1,
    backgroundColor: colors.primaryAction,
    alignItems: 'center',
    justifyContent: 'center',
  },
  escena: {
    width: 220,
    height: 220,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  onda: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  sombra: {
    position: 'absolute',
    bottom: 40,
    width: 54,
    height: 10,
    borderRadius: 27,
    backgroundColor: '#7A2E00',
  },
  marca: {
    fontSize: fontSize.xxl,
    fontWeight: '700',
    color: colors.onPrimary,
    letterSpacing: -0.8,
  },
  marcaLigera: { fontWeight: '300' },
  eslogan: {
    fontSize: fontSize.md,
    color: 'rgba(255,255,255,0.85)',
    marginTop: spacing.xs,
  },
  puntos: {
    position: 'absolute',
    bottom: 72,
    flexDirection: 'row',
    gap: 10,
  },
  avisoDemora: {
    width: '100%',
    maxWidth: 340,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    marginTop: spacing.lg,
    gap: spacing.md,
  },
  avisoDemoraTexto: {
    color: colors.onPrimary,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  botonReintentar: {
    minHeight: 46,
    minWidth: 140,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    borderRadius: 999,
    backgroundColor: colors.surface,
  },
  botonReintentarPresionado: { opacity: 0.78 },
  botonReintentarDeshabilitado: { opacity: 0.72 },
  botonReintentarTexto: { color: colors.primaryDark, fontSize: 14, fontWeight: '800' },
  punto: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.onPrimary,
  },
});
