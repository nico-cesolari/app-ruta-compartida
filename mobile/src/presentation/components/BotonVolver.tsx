// Archivo: mobile/src/presentation/components/BotonVolver.tsx
/** Botón compartido para volver a la pantalla anterior. */
import React from 'react';
import {
  Pressable,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface Props {
  onPress: () => void;
  accessibilityLabel?: string;
  colorIcono?: string;
  tamanoIcono?: number;
  style?: StyleProp<ViewStyle>;
}

/** Renderiza el botón volver con dimensiones adaptables a cada encabezado. */
export function BotonVolver({
  onPress,
  accessibilityLabel = 'Volver',
  colorIcono = '#B45309',
  tamanoIcono = 20,
  style,
}: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={8}
      style={({ pressed }) => [
        styles.boton,
        style,
        pressed && styles.presionado,
      ]}
    >
      <Ionicons
        name="arrow-back"
        size={tamanoIcono}
        color={colorIcono}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  boton: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    shadowColor: '#111B3A',
    shadowOpacity: 0.12,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  presionado: {
    opacity: 0.85,
    transform: [{ scale: 0.96 }],
  },
});