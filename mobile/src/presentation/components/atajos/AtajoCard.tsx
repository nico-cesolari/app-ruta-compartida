// Archivo: mobile/src/presentation/components/atajos/AtajoCard.tsx
import React, { memo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '../../../core/theme/theme';
import { Icono } from '../Icono';
import type { NombreIcono } from '../Icono';

interface Props {
  etiqueta: string;
  icono: NombreIcono;
  ancho: number;
  deshabilitado?: boolean;
  motivoDeshabilitado?: string;
  onPress: () => void;
}

function AtajoCardComponent({
  etiqueta,
  icono,
  ancho,
  deshabilitado = false,
  motivoDeshabilitado,
  onPress,
}: Props) {
  const [enFoco, setEnFoco] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${etiqueta}, botón`}
      accessibilityHint={deshabilitado && motivoDeshabilitado
        ? motivoDeshabilitado
        : `Abre ${etiqueta.toLocaleLowerCase('es-AR')}.`}
      accessibilityState={{ disabled: deshabilitado }}
      onPress={onPress}
      onFocus={() => setEnFoco(true)}
      onBlur={() => setEnFoco(false)}
      style={({ pressed }) => [
        styles.tarjeta,
        { width: ancho },
        enFoco && styles.enFoco,
        pressed && styles.presionada,
        deshabilitado && styles.deshabilitada,
      ]}
    >
      <View style={styles.iconoFondo}>
        <Icono nombre={icono} tamano={20} color={colors.primaryAction} />
      </View>
      <Text style={styles.etiqueta} numberOfLines={2}>{etiqueta}</Text>
      <Icono nombre="chevron-right" tamano={16} color={colors.textMuted} />
    </Pressable>
  );
}

export const AtajoCard = memo(AtajoCardComponent);

const styles = StyleSheet.create({
  tarjeta: {
    minHeight: 74,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  iconoFondo: {
    width: 40,
    height: 40,
    flexShrink: 0,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  etiqueta: {
    flex: 1,
    minWidth: 0,
    color: colors.text,
    fontSize: 13,
    lineHeight: 17,
    fontWeight: '700',
    textAlign: 'left',
    includeFontPadding: false,
  },
  deshabilitada: {
    opacity: 0.52,
    backgroundColor: colors.disabledBg,
    borderStyle: 'dashed',
  },
  enFoco: {
    borderColor: colors.primaryAction,
    borderWidth: 2,
  },
  presionada: {
    transform: [{ scale: 0.985 }],
    backgroundColor: colors.primarySoft,
    opacity: 0.92,
  },
});
