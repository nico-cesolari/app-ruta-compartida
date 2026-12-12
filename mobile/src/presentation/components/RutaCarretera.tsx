// Archivo: mobile/src/presentation/components/RutaCarretera.tsx
/** Dibuja la ruta de carretera utilizada en las transiciones visuales. */
import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

interface Props {
  /** Escala vertical aplicada al paisaje que contiene esta ruta. */
  escalaEscena: number;
}

export function RutaCarretera({ escalaEscena }: Props) {
  // La escena se escala para entrar en pantallas pequeñas. Compensamos esa
  // escala solo en la carretera para conservar sus 34 px visibles completos.
  const escalaSegura = Number.isFinite(escalaEscena) && escalaEscena > 0
    ? escalaEscena
    : 1;

  return (
    <View
      pointerEvents="none"
      style={[
        styles.carretera,
        {
          bottom: 12 / escalaSegura,
          height: 34 / escalaSegura,
        },
      ]}
      accessibilityLabel="Ruta con línea central discontinua"
    >
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 390 42"
        preserveAspectRatio="none"
      >
        {/* Borde superior más fino y adelantado para cubrir el canto de la calzada sin sobresalir. */}
        <Path d="M0 0.5H390" stroke="#D7C9BB" strokeWidth={1.5} />
        <Path
          d="M0 21H390"
          stroke="#FFFFFF"
          strokeWidth={2}
          strokeDasharray="18 12"
          opacity={0.8}
        />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  carretera: {
    position: 'absolute',
    left: 0,
    right: 0,
    backgroundColor: '#3A3733',
  },
});
