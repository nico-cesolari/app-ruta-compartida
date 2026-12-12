// Archivo: mobile/src/presentation/components/BotonPrincipal.tsx
/** Presenta el botón principal con estados de carga y deshabilitado. */
import React from 'react';
import type { StyleProp, TextStyle, ViewStyle } from 'react-native';
import type { VarianteBotonAccion } from './BotonAccion';
import { PrimaryButton } from './PrimaryButton';

interface Props {
  titulo: string;
  onPress: () => void;
  deshabilitado?: boolean;
  cargando?: boolean;
  secundario?: boolean;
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

/** Reutiliza el botón estándar de la app, evitando duplicar estilos en cada pantalla. */
export function BotonPrincipal(props: Props) {
  return <PrimaryButton {...props} />;
}
