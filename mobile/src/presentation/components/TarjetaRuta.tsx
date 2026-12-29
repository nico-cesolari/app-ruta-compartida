// Archivo: mobile/src/presentation/components/TarjetaRuta.tsx
/** Presenta el origen, destino y datos principales de un recorrido. */
import React, { type ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, FadeInDown, LinearTransition } from 'react-native-reanimated';
import { colors, radius, spacing, shadow } from '../../core/theme/design-system';

interface Props {
  children: ReactNode;
  rechazada?: boolean;
  sinMargenInferior?: boolean;
  entradaSinRebote?: boolean;
  estilo?: StyleProp<ViewStyle>;
}

/** Agrupa los campos de ruta en una superficie limpia con entrada suave. */
export function TarjetaRuta({
  children,
  rechazada = false,
  sinMargenInferior = false,
  entradaSinRebote = false,
  estilo,
}: Props) {
  return (
    <Animated.View
      entering={entradaSinRebote
        ? FadeInDown.duration(360).easing(Easing.out(Easing.cubic))
        : FadeInDown.duration(420).springify().damping(18)}
      layout={LinearTransition.duration(180)}
      style={[
        styles.tarjeta,
        sinMargenInferior && styles.sinMargenInferior,
        estilo,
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