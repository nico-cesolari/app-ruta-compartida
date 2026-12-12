// Archivo: mobile/src/presentation/components/ChipFecha.tsx
/** Presenta una fecha seleccionable en formato compacto. */
import React from 'react';
import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, dimensions, fontSize, radius, spacing } from '../../core/theme/design-system';

interface Props {
  etiqueta: string;
  seleccionado: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
}

/** Presenta una fecha rápida, distinguiendo la selección sin borde decorativo. */
export function ChipFecha({ etiqueta, seleccionado, onPress, accessibilityLabel }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || etiqueta}
      accessibilityState={{ selected: seleccionado }}
      onPress={() => {
        if (seleccionado) return;
        void Haptics.selectionAsync().catch(() => undefined);
        onPress();
      }}
      style={({ pressed }) => [
        styles.chip,
        seleccionado && styles.activo,
        pressed && styles.presionado,
      ]}
    >
      <Text style={[styles.texto, seleccionado && styles.textoActivo]}>{etiqueta}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: dimensions.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  activo: { backgroundColor: colors.primaryAction },
  presionado: { opacity: 0.78, transform: [{ scale: 0.98 }] },
  texto: { color: colors.text, fontSize: fontSize.sm, fontWeight: '700' },
  textoActivo: { color: colors.onPrimary, fontWeight: '700' },
});
