// Archivo: mobile/src/presentation/components/auth/GoogleButton.tsx
/** Presenta el botón de acceso mediante Google. */
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { COLOR_MARCA } from '../../../core/theme/marca';
import { colors, fontSize } from '../../../core/theme/theme';
import { GoogleLogo } from './GoogleLogo';

interface GoogleButtonProps {
  onPress: () => void;
  /** Muestra el spinner (este botón es el que está procesando). */
  cargando?: boolean;
  /** Bloquea el toque sin spinner (otro método de acceso está procesando). */
  deshabilitado?: boolean;
  titulo?: string;
}

/** Renderiza el botón de Google. */
export function GoogleButton({
  onPress,
  cargando = false,
  deshabilitado = false,
  titulo = 'Continuar con Google',
}: GoogleButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={cargando || deshabilitado}
      accessibilityRole="button"
      accessibilityLabel={titulo} accessibilityState={{ disabled: cargando || deshabilitado, busy: cargando }}
      style={({ pressed }) => [
        styles.boton,
        pressed && styles.presionado,
        (cargando || deshabilitado) && styles.deshabilitado,
      ]}
    >
      {cargando ? (
        <ActivityIndicator color={COLOR_MARCA} />
      ) : (
        <>
          <View style={styles.icono}>
            <GoogleLogo />
          </View>
          <Text style={styles.texto}>{titulo}</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  boton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    paddingVertical: 12,
    borderRadius: 24,
    backgroundColor: colors.surface,
    shadowColor: '#7C2D12',
    shadowOpacity: 0.045,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  presionado: { transform: [{ scale: 0.98 }], backgroundColor: colors.primarySoft },
  deshabilitado: { opacity: 0.7 },
  icono: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  texto: {
    fontSize: fontSize.md,
    fontWeight: '600',
    color: '#1F2937',
  },
});
