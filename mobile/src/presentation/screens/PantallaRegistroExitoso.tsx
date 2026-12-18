// Archivo: mobile/src/presentation/screens/PantallaRegistroExitoso.tsx
/** Presenta la confirmación visual del registro completado. */
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { REGISTRO_EXITO } from '../animations/registroExito.config';
import { LogoPin } from '../components/marca/LogoPin';
import { ScreenContainer } from '../components/ScreenContainer';

const CONFETI = [
  { x: 7, demora: 0, giro: 310, color: '#B45309', ancho: 7 },
  { x: 17, demora: 70, giro: 420, color: '#1F7A3E', ancho: 6 },
  { x: 27, demora: 35, giro: 260, color: '#F59E0B', ancho: 8 },
  { x: 37, demora: 120, giro: 520, color: '#D97706', ancho: 6 },
  { x: 47, demora: 45, giro: 380, color: '#1F7A3E', ancho: 7 },
  { x: 57, demora: 150, giro: 460, color: '#B45309', ancho: 5 },
  { x: 67, demora: 80, giro: 330, color: '#F59E0B', ancho: 8 },
  { x: 77, demora: 15, giro: 500, color: '#1F7A3E', ancho: 6 },
  { x: 87, demora: 105, giro: 420, color: '#D97706', ancho: 7 },
  { x: 94, demora: 190, giro: 300, color: '#B45309', ancho: 5 },
  { x: 12, demora: 220, giro: 520, color: '#F59E0B', ancho: 6 },
  { x: 32, demora: 175, giro: 360, color: '#B45309', ancho: 7 },
  { x: 52, demora: 240, giro: 460, color: '#1F7A3E', ancho: 5 },
  { x: 72, demora: 205, giro: 390, color: '#D97706', ancho: 8 },
  { x: 91, demora: 260, giro: 500, color: '#1F7A3E', ancho: 6 },
  { x: 22, demora: 290, giro: 430, color: '#B45309', ancho: 5 },
  { x: 62, demora: 315, giro: 560, color: '#F59E0B', ancho: 7 },
  { x: 82, demora: 340, giro: 350, color: '#1F7A3E', ancho: 6 },
] as const;

interface Props {
  reducirMovimiento: boolean;
  error?: string | null;
  onContinuar: () => Promise<void> | void;
}

/** Anima una partícula de confeti una sola vez y se detiene al terminar. */
function ParticulaConfeti({
  x,
  demora,
  giro,
  color,
  ancho,
  reducirMovimiento,
  omitir,
  alto,
}: (typeof CONFETI)[number] & {
  reducirMovimiento: boolean;
  omitir: boolean;
  alto: number;
}) {
  const progreso = useSharedValue(0);

  useEffect(() => {
    if (reducirMovimiento || omitir) {
      progreso.value = 1;
      return;
    }
    progreso.value = withDelay(
      demora,
      withTiming(1, {
        duration: REGISTRO_EXITO.CONFETTI_MS,
        easing: Easing.out(Easing.quad),
      }),
    );
  }, [demora, omitir, progreso, reducirMovimiento]);

  const estilo = useAnimatedStyle(() => ({
    opacity: interpolate(progreso.value, [0, 0.08, 0.78, 1], [0, 1, 1, 0]),
    transform: [
      { translateY: interpolate(progreso.value, [0, 1], [-24, alto + 30]) },
      { translateX: Math.sin(progreso.value * Math.PI * 2) * 13 },
      { rotate: `${interpolate(progreso.value, [0, 1], [0, giro])}deg` },
    ],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.particula,
        { left: `${x}%`, width: ancho, height: ancho * 1.6, backgroundColor: color },
        estilo,
      ]}
    />
  );
}

/** Muestra el éxito después de verificar el código y permite continuar al inicio. */
export function PantallaRegistroExitoso({ reducirMovimiento, error, onContinuar }: Props) {
  const { height } = useWindowDimensions();
  const [omitir, setOmitir] = useState(false);
  const [lista, setLista] = useState(reducirMovimiento);
  const [continuando, setContinuando] = useState(false);
  const opacidadPantalla = useSharedValue(0);
  const escalaPin = useSharedValue(reducirMovimiento ? 1 : 0.6);
  const opacidadPin = useSharedValue(reducirMovimiento ? 1 : 0);
  const halo = useSharedValue(reducirMovimiento ? 1 : 0);
  const titulo = useSharedValue(0);

  useEffect(() => {
    opacidadPantalla.value = withTiming(1, { duration: REGISTRO_EXITO.SCREEN_FADE_MS });

    if (reducirMovimiento) {
      escalaPin.value = 1;
      opacidadPin.value = 1;
      halo.value = 1;
      titulo.value = withTiming(1, { duration: REGISTRO_EXITO.SCREEN_FADE_MS });
      setLista(true);
      return;
    }

    escalaPin.value = withSequence(
      withSpring(1.1, { damping: 8, stiffness: 190 }),
      withSpring(1, { damping: 12, stiffness: 170 }),
    );
    opacidadPin.value = withTiming(1, { duration: 200 });
    halo.value = withTiming(1, { duration: REGISTRO_EXITO.HALO_MS });
    titulo.value = withDelay(
      210,
      withTiming(1, { duration: REGISTRO_EXITO.TITLE_ENTER_MS, easing: Easing.out(Easing.cubic) }),
    );

    const temporizador = setTimeout(
      () => setLista(true),
      REGISTRO_EXITO.SUCCESS_SCREEN_READY_MS,
    );
    return () => clearTimeout(temporizador);
  }, [
    reducirMovimiento,
    opacidadPantalla,
    escalaPin,
    opacidadPin,
    halo,
    titulo,
  ]);

  useEffect(() => {
    if (!omitir) return;
    opacidadPantalla.value = withTiming(1, { duration: REGISTRO_EXITO.SCREEN_FADE_MS });
    escalaPin.value = 1;
    opacidadPin.value = 1;
    halo.value = 1;
    titulo.value = 1;
    setLista(true);
  }, [omitir, opacidadPantalla, escalaPin, opacidadPin, halo, titulo]);

  const estiloPantalla = useAnimatedStyle(() => ({ opacity: opacidadPantalla.value }));
  const estiloPin = useAnimatedStyle(() => ({
    opacity: opacidadPin.value,
    transform: [{ scale: escalaPin.value }],
  }));
  const estiloHalo = useAnimatedStyle(() => ({
    opacity: reducirMovimiento ? 0 : interpolate(halo.value, [0, 0.35, 1], [0.28, 0.18, 0]),
    transform: [{ scale: interpolate(halo.value, [0, 1], [0.65, 2.35]) }],
  }));
  const estiloTitulo = useAnimatedStyle(() => ({
    opacity: titulo.value,
    transform: [{ translateY: interpolate(titulo.value, [0, 1], [reducirMovimiento ? 0 : 14, 0]) }],
  }));

  async function continuar() {
    if (continuando) return;
    setContinuando(true);
    try {
      await onContinuar();
    } catch {
      setContinuando(false);
    }
  }

  return (
    <ScreenContainer>
      <Animated.View style={[styles.pantalla, estiloPantalla]}>
        {!reducirMovimiento ? CONFETI.map((particula, indice) => (
          <ParticulaConfeti
            key={indice}
            {...particula}
            alto={height}
            reducirMovimiento={reducirMovimiento}
            omitir={omitir}
          />
        )) : null}

        {!lista && !reducirMovimiento ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Omitir animación de éxito"
            onPress={() => setOmitir(true)}
            style={styles.omitir}
            hitSlop={8}
          >
            <Text style={styles.textoOmitir}>Omitir</Text>
          </Pressable>
        ) : null}

        <Pressable style={styles.centro} onPress={() => !lista && !reducirMovimiento && setOmitir(true)}>
          <View style={styles.marcaContenedor}>
            <Animated.View style={[styles.halo, estiloHalo]} />
            <Animated.View style={[styles.fondoPin, estiloPin]}>
              <LogoPin tamano={66} color="#B45309" colorPunto="#FFFFFF" />
            </Animated.View>
          </View>
          <Animated.View style={[styles.textos, estiloTitulo]}>
            <Text accessibilityRole="header" style={styles.titulo}>¡Tu correo está verificado!</Text>
            <Text style={styles.subtitulo}>
              Tu cuenta está lista. Ya podés empezar a compartir viajes.
            </Text>
            {error ? (
              <Text style={styles.error} accessibilityLiveRegion="polite">
                {error}
              </Text>
            ) : null}
          </Animated.View>
        </Pressable>

        <View style={styles.pie}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Entrar a Ruta Compartida"
            accessibilityState={{ disabled: !lista || continuando, busy: continuando }}
            disabled={!lista || continuando}
            onPress={() => void continuar()}
            style={({ pressed }) => [styles.boton, (!lista || continuando) && styles.botonDeshabilitado, pressed && styles.botonPresionado]}
          >
            {continuando ? (
              <View style={styles.contenidoBoton}>
                <ActivityIndicator color="#FFFFFF" size="small" />
                <Text style={styles.textoBoton}>Ingresando…</Text>
              </View>
            ) : (
              <Text style={styles.textoBoton}>Entrar a Ruta Compartida</Text>
            )}
          </Pressable>
        </View>
      </Animated.View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, justifyContent: 'space-between', alignItems: 'center', paddingVertical: 28 },
  particula: { position: 'absolute', top: -24, borderRadius: 2 },
  omitir: { position: 'absolute', top: 4, right: 4, zIndex: 5, minWidth: 64, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  textoOmitir: { color: '#5B6478', fontSize: 13, fontWeight: '600' },
  centro: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  marcaContenedor: { width: 120, height: 140, alignItems: 'center', justifyContent: 'center', marginBottom: 28 },
  halo: { position: 'absolute', width: 92, height: 92, borderRadius: 46, borderWidth: 2, borderColor: '#B45309' },
  fondoPin: { width: 108, height: 108, borderRadius: 54, backgroundColor: '#FFE9D2', alignItems: 'center', justifyContent: 'center' },
  textos: { width: '100%', alignItems: 'center', gap: 10 },
  titulo: { color: '#111B3A', fontSize: 25, lineHeight: 31, fontWeight: '800', textAlign: 'center' },
  subtitulo: { color: '#5B6478', fontSize: 15, lineHeight: 22, textAlign: 'center', maxWidth: 310 },
  error: { color: '#D92D20', fontSize: 13, lineHeight: 19, fontWeight: '600', textAlign: 'center', maxWidth: 320, marginTop: 12 },
  pie: { width: '100%', paddingHorizontal: 4, paddingBottom: 8 },
  boton: { minHeight: 56, borderRadius: 16, backgroundColor: '#B45309', alignItems: 'center', justifyContent: 'center', shadowColor: '#B45309', shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 3 },
  botonDeshabilitado: { opacity: 0.65 },
  botonPresionado: { opacity: 0.9, transform: [{ scale: 0.99 }] },
  contenidoBoton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  textoBoton: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});
