// Archivo: mobile/src/presentation/components/ToastAplicacion.tsx
/**
 * Mensaje breve de éxito, no bloqueante y accesible.
 */
import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, shadow, spacing, typography } from '../../core/theme/theme';
import { Icono } from './Icono';

interface Props {
  visible: boolean;
  mensaje: string;
  onOcultar: () => void;
}

export function ToastAplicacion({ visible, mensaje, onOcultar }: Props) {
  useEffect(() => {
    if (!visible) return undefined;
    const temporizador = setTimeout(onOcultar, 2800);
    return () => clearTimeout(temporizador);
  }, [visible, mensaje, onOcultar]);

  if (!visible) return null;

  return (
    <View pointerEvents="none" accessibilityRole="alert" accessibilityLiveRegion="polite" style={styles.contenedor}>
      <View style={styles.icono}>
        <Icono nombre="check" tamano={17} color={colors.success} />
      </View>
      <Text style={styles.mensaje}>{mensaje}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    bottom: spacing.lg,
    zIndex: 100,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 0,
    backgroundColor: colors.ink,
    ...shadow.raised,
  },
  icono: {
    width: 30,
    height: 30,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.successBg,
  },
  mensaje: {
    flex: 1,
    color: colors.background,
    ...typography.label,
  },
});
