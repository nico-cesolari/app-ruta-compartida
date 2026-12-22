// Archivo: mobile/src/presentation/components/TarjetaRuta.tsx
/** Presenta el origen, destino y datos principales de un recorrido. */
import React, { type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { colors, radius, spacing, shadow } from '../../core/theme/design-system';

interface Props {
  children: ReactNode;
  rechazada?: boolean;
  sinMargenInferior?: boolean;
}

/** Agrupa los campos de ruta en una superficie limpia con entrada suave. */
export function TarjetaRuta({
  children,
  rechazada = false,
  sinMargenInferior = false,
}: Props) {
  return (
    <Animated.View
      entering={FadeInDown.duration(420).springify().damping(18)}
      layout={LinearTransition.duration(180)}
      style={[
        styles.tarjeta,
        sinMargenInferior && styles.sinMargenInferior,
        rechazada && styles.tarjetaRechazada,
      ]}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  tarjeta: {
    width: '100%',
    marginHorizontal: 0,
    overflow: 'visible',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    marginBottom: spacing.sm,
    ...shadow.card,
  },

  tarjetaRechazada: {
    backgroundColor: colors.dangerBg,
  },

  sinMargenInferior: {
    marginBottom: 0,
  },
});