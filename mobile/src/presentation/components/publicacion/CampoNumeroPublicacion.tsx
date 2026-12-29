// Archivo: mobile/src/presentation/components/publicacion/CampoNumeroPublicacion.tsx
import React from 'react';
import { StyleSheet, TextInput } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/design-system';

interface Props {
  value: string;
  placeholder: string;
  accessibilityLabel: string;
  permitirDecimales?: boolean;
  maxDecimales?: number;
  modoCentavos?: boolean;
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
  maxDecimales = 2,
  modoCentavos = false,
  deshabilitado = false,
  onCampoEnfocado,
  onChange,
}: Props) {
  const cambiarValor = (texto: string) => {
    if (modoCentavos) {
      const digitos = texto.replace(/\D/g, '').slice(0, 12);
      if (!digitos) {
        onChange('');
        return;
      }
      const decimales = Math.max(0, Math.min(2, Math.floor(maxDecimales)));
      onChange((Number(digitos) / (10 ** decimales)).toFixed(decimales));
      return;
    }

    if (!permitirDecimales) {
      onChange(texto.replace(/[^0-9]/g, '').slice(0, 10));
      return;
    }

    const normalizado = texto.replace(',', '.').replace(/[^0-9.]/g, '');
    const separador = normalizado.indexOf('.');
    const limite = Math.max(0, Math.min(2, Math.floor(maxDecimales)));
    const enteros = (separador < 0 ? normalizado : normalizado.slice(0, separador)).slice(0, 10);
    const fraccion = separador < 0
      ? ''
      : normalizado.slice(separador + 1).replace(/\./g, '').slice(0, limite);
    onChange(separador < 0 ? enteros : `${enteros}.${fraccion}`);
  };

  return (
    <TextInput
      value={value}
      onChangeText={cambiarValor}
      onFocus={evento => onCampoEnfocado?.(evento.nativeEvent.target)}
      editable={!deshabilitado}
      placeholder={placeholder}
      placeholderTextColor={colors.textMuted}
      keyboardType={modoCentavos ? 'number-pad' : permitirDecimales ? 'decimal-pad' : 'numeric'}
      selection={modoCentavos ? { start: value.length, end: value.length } : undefined}
      style={styles.input}
      accessibilityLabel={accessibilityLabel}
    />
  );
}

const styles = StyleSheet.create({
  input: { flex: 1, minWidth: 0, borderRadius: radius.md, backgroundColor: colors.surface, paddingHorizontal: spacing.xs, paddingVertical: spacing.sm, fontSize: 29, lineHeight: 36, fontWeight: '900', fontVariant: ['tabular-nums'], color: colors.ink, minHeight: 64, textAlignVertical: 'center', includeFontPadding: false },
});
