// Archivo: mobile/src/presentation/components/marca/FondoAcceso.tsx
/** Dibuja el fondo cálido, las ondas y el recorrido de la pantalla de acceso. */
import React from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { FondoEntrance } from '../auth/Entrada';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

/** Dibuja la base crema, los halos superiores y la onda suave del medio. */
export function FondoAccesoContenido() {
  const { height } = useWindowDimensions();
  const topOndaMedia = 120 + Math.round(height * 0.31);

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={styles.fondoBase}
    >
      <View style={styles.colorBase} />
      <FondoEntrance id="contenido-acceso" style={StyleSheet.absoluteFill}>

      {/* Arcos superiores recortados desde la esquina, como en la referencia. */}
      <Svg
        pointerEvents="none"
        width="100%"
        height={235}
        viewBox="0 0 390 235"
        preserveAspectRatio="none"
        style={styles.resplandorSuperior}
      >
        <Defs>
          <RadialGradient
            id="loginTopHaloOuter"
            cx={-2}
            cy={-4}
            rx={190}
            ry={190}
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0%" stopColor="#F9D5B5" stopOpacity={0.46} />
            <Stop offset="52%" stopColor="#FCE5D4" stopOpacity={0.38} />
            <Stop offset="82%" stopColor="#FCEDE4" stopOpacity={0.20} />
            <Stop offset="100%" stopColor="#FCF8F3" stopOpacity={0} />
          </RadialGradient>
          <RadialGradient
            id="loginTopHaloMiddle"
            cx={-4}
            cy={-2}
            rx={146}
            ry={156}
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0%" stopColor="#F9C58E" stopOpacity={0.52} />
            <Stop offset="58%" stopColor="#FBD9BC" stopOpacity={0.46} />
            <Stop offset="88%" stopColor="#FCE9DB" stopOpacity={0.18} />
            <Stop offset="100%" stopColor="#FCF8F3" stopOpacity={0} />
          </RadialGradient>
          <RadialGradient
            id="loginTopCore"
            cx={-5}
            cy={-6}
            rx={112}
            ry={142}
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0%" stopColor="#FBA443" stopOpacity={0.98} />
            <Stop offset="48%" stopColor="#F9A348" stopOpacity={0.94} />
            <Stop offset="78%" stopColor="#F9B56E" stopOpacity={0.80} />
            <Stop offset="100%" stopColor="#F9C58F" stopOpacity={0.12} />
          </RadialGradient>
          <RadialGradient
            id="loginRightHaze"
            cx={390}
            cy={218}
            rx={118}
            ry={145}
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0%" stopColor="#EFEAE7" stopOpacity={0.30} />
            <Stop offset="58%" stopColor="#F5F0EC" stopOpacity={0.14} />
            <Stop offset="100%" stopColor="#FCF8F3" stopOpacity={0} />
          </RadialGradient>
        </Defs>

        {/* Halo exterior: el arco más amplio y casi imperceptible. */}
        <Path
          d="M0 0 H151 C148 43 132 82 104 113 C75 145 34 169 0 181 Z"
          fill="url(#loginTopHaloOuter)"
        />
        {/* Segundo arco durazno, siguiendo el mismo barrido curvo. */}
        <Path
          d="M0 0 H119 C116 38 101 72 77 99 C53 124 22 144 0 155 Z"
          fill="url(#loginTopHaloMiddle)"
        />
        {/* Núcleo naranja recortado por el borde superior e izquierdo. */}
        <Path
          d="M0 0 H86 C84 33 72 65 52 89 C31 112 10 127 0 131 Z"
          fill="url(#loginTopCore)"
        />

        {/* Sombra cálida muy difusa en el lateral derecho. */}
        <Ellipse
          cx={390}
          cy={218}
          rx={118}
          ry={145}
          fill="url(#loginRightHaze)"
        />
      </Svg>

      {/* Onda intermedia: una banda rosada tenue que sube hacia la derecha. */}
      <Svg
        pointerEvents="none"
        width="100%"
        height={250}
        viewBox="0 0 390 250"
        preserveAspectRatio="none"
        style={[styles.ondaMedia, { top: topOndaMedia }]}
      >
        <Defs>
          <LinearGradient
            id="loginMidWaveFill"
            x1="0%"
            y1="0%"
            x2="0%"
            y2="100%"
          >
            <Stop offset="0%" stopColor="#F9E6D8" stopOpacity={0.46} />
            <Stop offset="42%" stopColor="#F9E6D8" stopOpacity={0.34} />
            <Stop offset="78%" stopColor="#FBEBDD" stopOpacity={0.16} />
            <Stop offset="100%" stopColor="#FCF8F3" stopOpacity={0} />
          </LinearGradient>
          <RadialGradient
            id="loginMidRightGlow"
            cx={390}
            cy={48}
            rx={174}
            ry={128}
            gradientUnits="userSpaceOnUse"
          >
            <Stop offset="0%" stopColor="#FACE9A" stopOpacity={0.34} />
            <Stop offset="42%" stopColor="#FBDAB8" stopOpacity={0.20} />
            <Stop offset="82%" stopColor="#F9E6D8" stopOpacity={0.07} />
            <Stop offset="100%" stopColor="#FCF8F3" stopOpacity={0} />
          </RadialGradient>
        </Defs>

        <Path
          d="M0 108 C62 82 112 98 171 120 C236 144 312 96 390 38 L390 190 C330 217 266 222 202 211 C130 199 64 202 0 232 Z"
          fill="url(#loginMidWaveFill)"
        />
        <Path
          d="M210 158 C276 145 334 92 390 38 L390 190 C328 217 269 220 210 211 Z"
          fill="url(#loginMidRightGlow)"
        />
      </Svg>
      </FondoEntrance>
    </View>
  );
}

/** Ancla las olas inferiores a la zona visible inicial y las desplaza con el scroll. */
export function FondoAccesoOlas() {
  const { height } = useWindowDimensions();
  const extensionInferior = 120;
  const alturaSvg = 320;
  // La cresta queda en el último quinto de pantalla, no al final del contenido largo.
  const topOlas = Math.max(0, height - 190);

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={[
        styles.fondoOlas,
        {
          top: topOlas,
          height: alturaSvg + extensionInferior,
        },
      ]}
    >
      <FondoEntrance id="olas-acceso" style={StyleSheet.absoluteFill}>
      <Svg
        pointerEvents="none"
        width="100%"
        height={alturaSvg}
        viewBox="0 0 390 320"
        preserveAspectRatio="none"
        style={styles.olasInferiores}
      >
        <Defs>
          <LinearGradient
            id="loginBottomBackFill"
            x1="0%"
            y1="0%"
            x2="100%"
            y2="0%"
          >
            <Stop offset="0%" stopColor="#FBE7D2" stopOpacity={0.88} />
            <Stop offset="56%" stopColor="#F9DCC0" stopOpacity={0.91} />
            <Stop offset="100%" stopColor="#F6C18F" stopOpacity={0.96} />
          </LinearGradient>
          <LinearGradient
            id="loginBottomMiddleFill"
            x1="0%"
            y1="0%"
            x2="100%"
            y2="0%"
          >
            <Stop offset="0%" stopColor="#F8DAB9" stopOpacity={0.86} />
            <Stop offset="54%" stopColor="#F6D0AA" stopOpacity={0.91} />
            <Stop offset="100%" stopColor="#F3B77B" stopOpacity={0.96} />
          </LinearGradient>
          <LinearGradient
            id="loginBottomFrontFill"
            x1="0%"
            y1="0%"
            x2="100%"
            y2="0%"
          >
            <Stop offset="0%" stopColor="#E9781E" />
            <Stop offset="43%" stopColor="#F18420" />
            <Stop offset="76%" stopColor="#F99A38" />
            <Stop offset="100%" stopColor="#FDB35C" />
          </LinearGradient>
          <LinearGradient
            id="loginBottomHighlight"
            x1="0%"
            y1="0%"
            x2="100%"
            y2="0%"
          >
            <Stop offset="0%" stopColor="#FFF9F2" stopOpacity={0.52} />
            <Stop offset="56%" stopColor="#FFFFFF" stopOpacity={0.36} />
            <Stop offset="100%" stopColor="#FFF1E2" stopOpacity={0.20} />
          </LinearGradient>
        </Defs>

        {/* Ola posterior: nace baja a la izquierda y asciende en diagonal a la derecha. */}
        <Path
          d="M0 320 V134 C68 112 132 130 197 151 C264 173 326 95 390 28 L390 320 Z"
          fill="url(#loginBottomBackFill)"
        />
        <Path
          d="M0 140 C68 116 132 133 197 154 C264 176 326 108 390 50"
          fill="none"
          stroke="url(#loginBottomHighlight)"
          strokeWidth={3}
          strokeLinecap="round"
        />

        {/* Ola intermedia: acompaña el movimiento sin tapar el registro. */}
        <Path
          d="M0 320 V160 C69 138 135 153 198 173 C267 193 333 126 390 78 L390 320 Z"
          fill="url(#loginBottomMiddleFill)"
        />
        <Path
          d="M0 160 C69 138 135 153 198 173 C267 193 333 126 390 78"
          fill="none"
          stroke="#FFF9F2"
          strokeOpacity={0.48}
          strokeWidth={2}
          strokeLinecap="round"
        />

        {/* Ola frontal naranja, intensa en el borde inferior y más clara a la derecha. */}
        <Path
          d="M0 320 V198 C67 174 134 181 198 199 C270 219 336 145 390 88 L390 320 Z"
          fill="url(#loginBottomFrontFill)"
        />
      </Svg>

      {/* Extensión inferior del mismo naranja para evitar huecos en el rebote de iOS. */}
      <Svg
        pointerEvents="none"
        width="100%"
        height={extensionInferior}
        viewBox="0 0 390 120"
        preserveAspectRatio="none"
        style={styles.extensionInferior}
      >
        <Defs>
          <LinearGradient
            id="loginBottomExtensionGradient"
            x1="0%"
            y1="0%"
            x2="100%"
            y2="0%"
          >
            <Stop offset="0%" stopColor="#E9781E" />
            <Stop offset="43%" stopColor="#F18420" />
            <Stop offset="76%" stopColor="#F99A38" />
            <Stop offset="100%" stopColor="#FDB35C" />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={390} height={120} fill="url(#loginBottomExtensionGradient)" />
      </Svg>
      </FondoEntrance>
    </View>
  );
}

const styles = StyleSheet.create({
  fondoBase: {
    ...StyleSheet.absoluteFill,
    top: -120,
    bottom: -120,
    zIndex: 0,
  },
  colorBase: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#FCF8F3',
  },
  resplandorSuperior: {
    position: 'absolute',
    top: 120,
    left: 0,
    right: 0,
  },
  ondaMedia: {
    position: 'absolute',
    left: 0,
    right: 0,
  },
  fondoOlas: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 2,
    elevation: 2,
  },
  olasInferiores: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  extensionInferior: {
    position: 'absolute',
    top: 320,
    left: 0,
    right: 0,
  },
  rutaDesplazable: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 1,
  },
  pinesDesplazables: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 4,
  },
});
