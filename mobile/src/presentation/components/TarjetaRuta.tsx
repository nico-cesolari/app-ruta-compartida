// Archivo: mobile/src/presentation/components/TarjetaRuta.tsx
/** Presenta el origen, destino y datos principales de un recorrido. */
import React, { type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { colors, radius, spacing, shadow } from '../../core/theme/design-system';

interface Props {
  children: ReactNode;
  rechazada?: boolean;
}

/** Agrupa los campos de ruta en una superficie limpia con entrada suave. */
export function TarjetaRuta({ children, rechazada = false }: Props) {
  return (
    <Animated.View
      entering={FadeInDown.duration(420).springify().damping(18)}
      layout={LinearTransition.duration(180)}
      style={[styles.tarjeta, rechazada && styles.tarjetaRechazada]}
    >
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  tarjeta: {
    overflow: 'visible',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    marginBottom: spacing.md,
    ...shadow.card,
  },
  tarjetaRechazada: {
    backgroundColor: colors.dangerBg,
  },
});
