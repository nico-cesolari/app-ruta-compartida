// Archivo: mobile/src/presentation/components/ScreenContainer.tsx
/** Proporciona el contenedor base y las áreas seguras de una pantalla. */
import React from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, spacing } from '../../core/theme/design-system';

interface Props {
  children: React.ReactNode;
  edges?: Edge[];
  sinPadding?: boolean;
  paddingTop?: number;
  sinPaddingInferior?: boolean;
  fondo?: string;
  degradado?: [string, string];
  alturaDegradado?: number;
}

/** Envuelve el contenido y permite configurar la altura del degradado. */
export function ScreenContainer({
  children,
  edges = ['top', 'left', 'right'],
  sinPadding = false,
  sinPaddingInferior = true,
  fondo,
  degradado,
  alturaDegradado = 260,
  paddingTop,
}: Props) {
  const { width } = useWindowDimensions();
  const pantallaAmplia = width >= 700;

  return (
    <View
      style={[
        styles.raiz,
        { backgroundColor: fondo ?? colors.background },
      ]}
    >
      {degradado ? (
        <LinearGradient
          colors={degradado}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={[
            styles.degradadoSuperior,
            { height: alturaDegradado },
          ]}
          pointerEvents="none"
        />
      ) : null}

      <SafeAreaView style={styles.seguro} edges={edges}>
        <View
          style={[
            styles.contenido,
            pantallaAmplia && styles.contenidoAmplio,
            sinPadding && styles.contenidoSinPadding,
            sinPaddingInferior && styles.contenidoSinPaddingInferior,
            paddingTop !== undefined ? { paddingTop } : null,
          ]}
        >
          {children}
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  raiz: {
    flex: 1,
  },
  degradadoSuperior: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  seguro: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  contenido: {
    flex: 1,
    padding: spacing.md,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  contenidoAmplio: {
    maxWidth: 760,
    paddingHorizontal: spacing.xl,
  },
  contenidoSinPadding: {
    padding: 0,
  },
  contenidoSinPaddingInferior: {
    paddingBottom: 0,
  },
});