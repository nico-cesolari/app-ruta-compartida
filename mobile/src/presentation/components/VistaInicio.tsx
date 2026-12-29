/* Archivo: mobile/src/presentation/components/VisaInicio.tsx */
/** Presenta el splash de Ruta Compartida durante la preparación de la app. */
import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Image,
  StatusBar,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { usePreferenciaMovimientoReducido } from '../hooks/usePreferenciaMovimientoReducido';

const ANCHO_LOGO = 108;
const ALTO_LOGO = ANCHO_LOGO * 1.21;
const LOGO_PIN_SPLASH = require('../../assets/logo-pin-splash.png');

interface Props {
  saliendo?: boolean;
  onSalidaCompleta?: () => void;
}

/** Muestra el fondo concéntrico y la marca mientras arranca la aplicación. */
export function SplashView({
  saliendo = false,
  onSalidaCompleta,
}: Props) {
  const { width, height } = useWindowDimensions();
  const reducirMovimiento = usePreferenciaMovimientoReducido();
  const flotacion = useRef(new Animated.Value(0)).current;
  const opacidad = useRef(new Animated.Value(1)).current;
  const salidaIniciada = useRef(false);

  // Anima el pin en un ciclo completo de tres segundos.
  useEffect(() => {
    if (reducirMovimiento !== false) {
      flotacion.setValue(0);
      return;
    }

    const animacion = Animated.loop(
      Animated.sequence([
        Animated.timing(flotacion, {
          toValue: 1,
          duration: 1500,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(flotacion, {
          toValue: 0,
          duration: 1500,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );

    animacion.start();
    return () => animacion.stop();
  }, [flotacion, reducirMovimiento]);

  // Descubre la pantalla principal mediante un fundido de 300 ms.
  useEffect(() => {
    if (!saliendo || reducirMovimiento === null || salidaIniciada.current) return;

    salidaIniciada.current = true;

    if (reducirMovimiento) {
      opacidad.setValue(0);
      onSalidaCompleta?.();
      return;
    }

    const animacion = Animated.timing(opacidad, {
      toValue: 0,
      duration: 300,
      easing: Easing.out(Easing.ease),
      useNativeDriver: true,
    });

    animacion.start(({ finished }) => {
      if (finished) onSalidaCompleta?.();
    });

    return () => animacion.stop();
  }, [onSalidaCompleta, opacidad, reducirMovimiento, saliendo]);

  const radioExterior = width * 0.77;
  const radioInterior = width * 0.51;
  const desplazamientoLogo = flotacion.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -8],
  });

  return (
    <Animated.View
      style={[styles.fondo, { opacity: opacidad }]}
      accessibilityRole="progressbar"
      accessibilityLabel="Cargando Ruta Compartida"
    >
      <StatusBar barStyle="light-content" />

      <Svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        style={StyleSheet.absoluteFill}
      >
        <Defs>
          <LinearGradient id="fondoBase" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#7A3405" />
            <Stop offset="0.5" stopColor="#8A3D06" />
            <Stop offset="1" stopColor="#A24808" />
          </LinearGradient>
          <LinearGradient id="circuloExterior" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#9C4608" />
            <Stop offset="0.5" stopColor="#B9570C" />
            <Stop offset="1" stopColor="#D2690F" />
          </LinearGradient>
          <LinearGradient id="circuloInterior" x1="0" y1="0.5" x2="1" y2="0.5">
            <Stop offset="0" stopColor="#8F4007" />
            <Stop offset="0.5" stopColor="#AA4D09" />
            <Stop offset="1" stopColor="#C9620F" />
          </LinearGradient>
          <RadialGradient id="resplandorIzquierdoSuperior" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor="#E88A2E" stopOpacity="0.5" />
            <Stop offset="1" stopColor="#E88A2E" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="resplandorIzquierdoMedio" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor="#E88A2E" stopOpacity="0.5" />
            <Stop offset="1" stopColor="#E88A2E" stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="resplandorInferiorDerecho" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor="#F59A3C" stopOpacity="0.6" />
            <Stop offset="1" stopColor="#F59A3C" stopOpacity="0" />
          </RadialGradient>
        </Defs>

        <Rect width={width} height={height} fill="url(#fondoBase)" />
        <Circle
          cx={width / 2}
          cy={height / 2}
          r={radioExterior}
          fill="url(#circuloExterior)"
        />
        <Circle
          cx={width / 2}
          cy={height / 2}
          r={radioInterior}
          fill="url(#circuloInterior)"
        />
        <Circle
          cx={width * 0.13}
          cy={height * 0.25}
          r={width * 0.22}
          fill="url(#resplandorIzquierdoSuperior)"
        />
        <Circle
          cx={width * 0.13}
          cy={height * 0.47}
          r={width * 0.18}
          fill="url(#resplandorIzquierdoMedio)"
        />
        <Circle
          cx={width * 0.8}
          cy={height * 0.78}
          r={width * 0.4}
          fill="url(#resplandorInferiorDerecho)"
        />
      </Svg>

      <Animated.View
        pointerEvents="none"
        style={[
          styles.logo,
          {
            left: (width - ANCHO_LOGO) / 2,
            top: (height - ALTO_LOGO) / 2,
            transform: [{ translateY: desplazamientoLogo }],
          },
        ]}
      >
        <Image
          source={LOGO_PIN_SPLASH}
          resizeMode="contain"
          style={styles.imagenLogo}
          accessibilityLabel="Logo de Ruta Compartida"
        />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fondo: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#7A3405',
    overflow: 'hidden',
  },
  logo: {
    position: 'absolute',
    width: ANCHO_LOGO,
    height: ALTO_LOGO,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imagenLogo: {
    width: ANCHO_LOGO,
    height: ALTO_LOGO,
  },
});
