// Archivo: mobile/src/presentation/components/ScreenContainer.tsx
/** Proporciona el contenedor base y las áreas seguras de una pantalla. */
import React from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { colors, spacing } from '../../core/theme/design-system';

interface Props {
  /** Contenido de la pantalla. */
  children: React.ReactNode;
  /** Bordes seguros que la pantalla necesita; por defecto reserva arriba y laterales. */
  edges?: Edge[];
  /** Quita el margen interno para pantallas inmersivas, como una conversación abierta. */
  sinPadding?: boolean;
}

/** Envuelve el contenido en un área segura con el fondo de la app. */
export function ScreenContainer({ children, edges = ['top', 'left', 'right'], sinPadding = false }: Props) {
  const { width } = useWindowDimensions();
  const pantallaAmplia = width >= 700;

  return (
    <SafeAreaView style={styles.seguro} edges={edges}>
      <View style={[styles.contenido, pantallaAmplia && styles.contenidoAmplio, sinPadding && styles.contenidoSinPadding]}>
        {children}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  seguro: { flex: 1, backgroundColor: colors.background },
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
  contenidoSinPadding: { padding: 0 },
});
