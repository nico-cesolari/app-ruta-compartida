// Archivo: mobile/src/presentation/components/publicacion/CampoNumeroPublicacion.tsx
import React from 'react';
import { StyleSheet, TextInput } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/design-system';

interface Props {
  value: string;
  placeholder: string;
  accessibilityLabel: string;
  permitirDecimales?: boolean;
  deshabilitado?: boolean;
  onCampoEnfocado?: (target: number) => void;
  onChange: (valor: string) => void;
}

/** Campo numérico controlado para capacidad y precio por asiento. */
export function CampoNumeroPublicacion({
  value,
  placeholder,
  accessibilityLabel,
  permitirDecimales = false,
  deshabilitado = false,
  onCampoEnfocado,
  onChange,
}: Props) {
  const cambiarValor = (texto: string) => {
    if (!permitirDecimales) {
      onChange(texto.replace(/[^0-9]/g, ''));
      return;
    }
    const normalizado = texto.replace(',', '.').replace(/[^0-9.]/g, '');
    const separador = normalizado.indexOf('.');
    onChange(separador < 0
      ? normalizado
      : normalizado.slice(0, separador + 1) + normalizado.slice(separador + 1).replace(/\./g, ''));
  };

  return (
    <TextInput
      value={value}
      onChangeText={cambiarValor}
      onFocus={evento => onCampoEnfocado?.(evento.nativeEvent.target)}
      editable={!deshabilitado}
      placeholder={placeholder}
      placeholderTextColor={colors.textMuted}
      keyboardType={permitirDecimales ? 'decimal-pad' : 'numeric'}
      style={styles.input}
      accessibilityLabel={accessibilityLabel}
    />
  );
}

const styles = StyleSheet.create({
  input: { borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.md, paddingVertical: spacing.md, fontSize: 15, lineHeight: 20, fontWeight: '700', fontVariant: ['tabular-nums'], color: colors.ink, marginBottom: spacing.md, minHeight: 54 },
});
