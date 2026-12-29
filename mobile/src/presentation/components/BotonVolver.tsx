// Archivo: mobile/src/presentation/components/BotonVolver.tsx
/** Botón compartido para volver a la pantalla anterior. */
import React from 'react';
import {
  Pressable,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { colors } from '../../core/theme/theme';
import { Ionicons } from '@expo/vector-icons';

interface Props {
  onPress: () => void;
  accessibilityLabel?: string;
  /** @deprecated La flecha conserva siempre el naranja del sistema. */
  colorIcono?: string;
  /** @deprecated El tamaño del icono es común en todas las pantallas. */
  tamanoIcono?: number;
  /** Permite ajustar la ubicación; la apariencia del botón no se puede sobrescribir. */
  style?: StyleProp<ViewStyle>;
}

/** Renderiza el botón de navegación con una única apariencia en toda la app. */
export function BotonVolver({
  onPress,
  accessibilityLabel = 'Volver',
  style,
}: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={8}
      android_ripple={{ color: colors.primarySoft, borderless: false }}
      style={({ pressed }) => [
        style,
        styles.boton,
        pressed && styles.presionado,
      ]}
    >
      <Ionicons
        name="arrow-back"
        size={20}
        color={colors.primaryAction}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  boton: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  presionado: {
    opacity: 0.76,
  },
});
