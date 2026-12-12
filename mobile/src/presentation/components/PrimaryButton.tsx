// Archivo: mobile/src/presentation/components/PrimaryButton.tsx
/**
 * Adaptador de compatibilidad: conserva la API histórica de PrimaryButton
 * pero delega toda la presentación e interacción en BotonAccion.
 */
import React from 'react';
import type { StyleProp, TextStyle, ViewStyle } from 'react-native';
import type { VarianteBotonAccion } from './BotonAccion';
import { BotonAccion } from './BotonAccion';

interface Props {
  titulo: string;
  onPress: () => void;
  cargando?: boolean;
  secundario?: boolean;
  peligro?: boolean;
  deshabilitado?: boolean;
  compacto?: boolean;
  anchoCompleto?: boolean;
  detenerPropagacion?: boolean;
  variante?: VarianteBotonAccion;
  leadingIcon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  labelStyle?: StyleProp<TextStyle>;
}

export function PrimaryButton({
  titulo,
  onPress,
  cargando = false,
  secundario = false,
  peligro = false,
  deshabilitado = false,
  compacto = false,
  anchoCompleto = false,
  detenerPropagacion = false,
  variante,
  leadingIcon,
  trailingIcon,
  accessibilityLabel,
  accessibilityHint,
  testID,
  style,
  labelStyle,
}: Props) {
  return (
    <BotonAccion
      label={titulo}
      onPress={onPress}
      variante={variante ?? (peligro ? 'peligro' : secundario ? 'secundario' : 'principal')}
      cargando={cargando}
      disabled={deshabilitado}
      compacto={compacto}
      anchoCompleto={anchoCompleto}
      detenerPropagacion={detenerPropagacion}
      leadingIcon={leadingIcon}
      trailingIcon={trailingIcon}
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      testID={testID}
      style={style}
      labelStyle={labelStyle}
    />
  );
}
