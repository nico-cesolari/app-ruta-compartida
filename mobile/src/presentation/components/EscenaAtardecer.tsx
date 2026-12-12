// Archivo: mobile/src/presentation/components/EscenaAtardecer.tsx
/** Compone la escena animada que acompaña la confirmación de una reserva. */
import React from 'react';
import {
  Animated,
  StyleSheet,
  View,
  type ViewInstance,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from 'react-native-svg';
import { RutaCarretera } from './RutaCarretera';

export interface EscenaAtardecerProps {
  ancho: number;
  altoEscena: number;
  compacto: boolean;
  xAuto: Animated.Value | Animated.AnimatedInterpolation<number>;
  scroll: Animated.Value;
  cocheRef: React.RefObject<ViewInstance | null>;
  ruedas: Animated.Value;
}

function CapaParalaje({
  ancho,
  scroll,
  velocidad,
  tile,
  alto = 200,
  children,
}: {
  ancho: number;
  scroll: Animated.Value;
  velocidad: number;
  tile?: number;
  alto?: number;
  children: React.ReactNode;
}) {
  const anchoTile = tile ?? 394;
  const recorrido = velocidad * 1.9;
  const copias = Math.ceil((ancho + recorrido) / anchoTile) + 1;
  const desplazamiento = scroll.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -recorrido],
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        height: alto,
        width: anchoTile * copias,
        flexDirection: 'row',
        transform: [{ translateX: desplazamiento }],
      }}
    >
      {Array.from({ length: copias }, (_, indice) => (
        <Svg
          key={indice}
          width={anchoTile}
          height={alto}
          viewBox={`0 0 394 ${alto}`}
          preserveAspectRatio="none"
        >
          {children}
        </Svg>
      ))}
    </Animated.View>
  );
}

function arbol(x: number) {
  return (
    <G key={x}>
      <Circle cx={x} cy={133} r={10} />
      <Rect x={x - 1.5} y={139} width={3} height={10} />
    </G>
  );
}

export function EscenaAtardecer({
  ancho,
  altoEscena,
  compacto,
  xAuto,
  scroll,
  cocheRef,
  ruedas,
}: EscenaAtardecerProps) {
  const giro = ruedas.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });
  const escalaEscena = altoEscena / 200;
  const anchoRender = (ancho + 36) / escalaEscena;
  const desplazamientoX = (anchoRender - ancho) / 2;
  const posicionSolX = anchoRender - 88;

  return (
    <View
      style={[styles.escena, { height: altoEscena }, compacto && styles.escenaCompacta]}
      accessibilityLabel="Paisaje de atardecer con un auto en ruta"
    >
      <View
        style={[
          styles.escenaContenido,
          {
            width: anchoRender,
            height: 200,
            left: -desplazamientoX,
            // El transform scale se aplica desde el centro. Este offset alinea
            // el borde superior escalado con el viewport y evita cortar la ruta.
            top: (altoEscena - 200) / 2,
            transform: [{ scale: escalaEscena }],
          },
        ]}
      >
        <Svg
          width="100%"
          height="100%"
          viewBox={`0 0 ${anchoRender} 200`}
          preserveAspectRatio="none"
          style={StyleSheet.absoluteFill}
        >
          <Defs>
            <LinearGradient id="degradeAtardecer" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#FFD3AA" />
              <Stop offset="58%" stopColor="#FFE8D5" />
              <Stop offset="100%" stopColor="#F6F4F0" />
            </LinearGradient>
          </Defs>
          <Rect width={anchoRender} height="200" fill="url(#degradeAtardecer)" />
          <Circle cx={posicionSolX} cy="84" r="38" fill="#FFB877" opacity={0.18} />
          <Circle cx={posicionSolX} cy="84" r="21" fill="#FDBA74" opacity={0.95} />
        </Svg>

        <CapaParalaje ancho={anchoRender} scroll={scroll} velocidad={10}>
          <G fill="#FFFFFF" opacity={0.6}>
            <Rect x={30} y={38} width={72} height={14} rx={7} />
            <Rect x={52} y={29} width={38} height={14} rx={7} />
            <Rect x={220} y={56} width={80} height={14} rx={7} />
            <Rect x={246} y={47} width={40} height={14} rx={7} />
          </G>
        </CapaParalaje>

        <CapaParalaje ancho={anchoRender} scroll={scroll} velocidad={30}>
          <Path
            d="M0 122C50 102 120 114 197 120S340 102 394 122V176H0Z"
            fill="#F8C9A3"
            opacity={0.7}
          />
        </CapaParalaje>

        <CapaParalaje ancho={anchoRender} scroll={scroll} velocidad={55}>
          <G fill="#EBA06E" opacity={0.55}>
            <Rect x={24} y={118} width={14} height={32} rx={3} />
            <Rect x={42} y={108} width={12} height={42} rx={3} />
            <Rect x={58} y={124} width={16} height={26} rx={3} />
            <Rect x={170} y={122} width={12} height={28} rx={3} />
            <Rect x={186} y={112} width={14} height={38} rx={3} />
            <Rect x={300} y={120} width={14} height={30} rx={3} />
          </G>
        </CapaParalaje>

        <CapaParalaje ancho={anchoRender} scroll={scroll} velocidad={90}>
          <Path
            d="M0 142C80 126 140 140 197 138S320 124 394 142V176H0Z"
            fill="#F2B184"
            opacity={0.85}
          />
        </CapaParalaje>

        <CapaParalaje ancho={anchoRender} scroll={scroll} velocidad={170}>
          <G fill="#E08F5A" opacity={0.75}>
            {[34, 98, 150, 262, 338].map(arbol)}
          </G>
        </CapaParalaje>

        <RutaCarretera escalaEscena={escalaEscena} />

        <Animated.View
          ref={cocheRef}
          style={[styles.autoEscena, { transform: [{ translateX: xAuto }] }]}
          accessibilityLabel="Auto naranja avanzando por la ruta"
        >
          <Svg width={86} height={38} viewBox="0 0 86 38">
            <Defs>
              <LinearGradient id="degradeCarroceriaRuta" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor="#FB923C" />
                <Stop offset="48%" stopColor="#F97316" />
                <Stop offset="100%" stopColor="#D9480F" />
              </LinearGradient>
              <LinearGradient id="vidrioCarroceriaRuta" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor="#E3F1F9" />
                <Stop offset="100%" stopColor="#B5CADB" />
              </LinearGradient>
            </Defs>
            <Path
              d="M4 25V19c0-2 1.3-3.4 3.6-4L20 12c3.1-5.4 7.4-8.2 14.3-8.2h14.2c6 0 10.8 3 14.2 8.1l10.1 2.7c2.5.7 3.8 2.3 3.8 4.5V25c0 1.7-1.1 2.8-2.9 2.8H7C5.2 27.8 4 26.7 4 25Z"
              fill="url(#degradeCarroceriaRuta)"
            />

            <Path d="M25 12.8c2.5-4.8 5.8-6.5 10-6.5h10v6.5Z" fill="url(#vidrioCarroceriaRuta)" />
            <Path d="M49 6.3h2c4.5.6 7.6 2.8 10 6.5H49Z" fill="url(#vidrioCarroceriaRuta)" />

            <Path d="M47.4 6.2v6.6" stroke="#D9480F" strokeWidth={1.4} />
            <Path d="M8 23.5c18.8.6 49.6.6 68.3 0" stroke="#B94310" strokeWidth={0.8} fill="none" opacity={0.72} />

            {/* Neumáticos con aro metálico; los radios giran en una capa independiente. */}
            <Circle cx="22" cy="28" r="7.4" fill="#1C2430" />
            <Circle cx="64" cy="28" r="7.4" fill="#1C2430" />
            <Circle cx="22" cy="28" r="5.3" fill="#3B4756" />
            <Circle cx="64" cy="28" r="5.3" fill="#3B4756" />
            <Circle cx="22" cy="28" r="3.5" fill="#D7E0E8" />
            <Circle cx="64" cy="28" r="3.5" fill="#D7E0E8" />
            <Circle cx="22" cy="28" r="2.1" fill="#8793A1" />
            <Circle cx="64" cy="28" r="2.1" fill="#8793A1" />
            <Circle cx="22" cy="28" r="1" fill="#F4C18B" />
            <Circle cx="64" cy="28" r="1" fill="#F4C18B" />

            <Path d="M4.8 17.2h2.1v3.2H4.8Z" fill="#F7C5AE" />
            <Rect x="76" y="17" width="4" height="3" rx="1.5" fill="#FFF1BB" />
          </Svg>

          <Animated.View style={[styles.ruedaGiro, styles.ruedaPrimera, { transform: [{ rotate: giro }] }]}>
            <View style={styles.ruedaRadio} />
            <View style={[styles.ruedaRadio, styles.ruedaRadioDiagonalUno]} />
            <View style={[styles.ruedaRadio, styles.ruedaRadioDiagonalDos]} />
            <View style={styles.ruedaCentro} />
          </Animated.View>
          <Animated.View style={[styles.ruedaGiro, styles.ruedaSegunda, { transform: [{ rotate: giro }] }]}>
            <View style={styles.ruedaRadio} />
            <View style={[styles.ruedaRadio, styles.ruedaRadioDiagonalUno]} />
            <View style={[styles.ruedaRadio, styles.ruedaRadioDiagonalDos]} />
            <View style={styles.ruedaCentro} />
          </Animated.View>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  escena: {
    height: 200,
    marginHorizontal: -18,
    marginBottom: 14,
    overflow: 'hidden',
    backgroundColor: '#FFE4CC',
    position: 'relative',
  },
  escenaCompacta: { marginBottom: 8 },
  escenaContenido: { position: 'absolute' },
  autoEscena: {
    position: 'absolute',
    left: 0,
    top: 141,
    width: 86,
    height: 38,
    zIndex: 5,
  },
  ruedaGiro: {
    position: 'absolute',
    width: 9,
    height: 9,
    top: 23.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ruedaPrimera: { left: 17.5 },
  ruedaSegunda: { left: 59.5 },
  ruedaRadio: {
    position: 'absolute',
    width: 1.1,
    height: 6.3,
    borderRadius: 1,
    backgroundColor: '#566271',
  },
  ruedaRadioDiagonalUno: { transform: [{ rotate: '60deg' }] },
  ruedaRadioDiagonalDos: { transform: [{ rotate: '120deg' }] },
  ruedaCentro: {
    width: 2,
    height: 2,
    borderRadius: 1,
    backgroundColor: '#F7C08B',
  },
});
