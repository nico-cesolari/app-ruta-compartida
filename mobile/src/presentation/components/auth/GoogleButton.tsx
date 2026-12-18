// Archivo: mobile/src/presentation/components/auth/GoogleButton.tsx
/** Presenta el botón de acceso mediante Google. */
import React, { useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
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
  const progresoPresion = useRef(new Animated.Value(0)).current;
  const escalaPresion = progresoPresion.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.98],
  });
  const opacidadPresion = progresoPresion.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.92],
  });

  // Anima la respuesta visual al presionar el botón.
  const animarPresion = (presionado: boolean) => {
    Animated.timing(progresoPresion, {
      toValue: presionado ? 1 : 0,
      duration: 100,
      useNativeDriver: true,
    }).start();
  };
  return (
    <Animated.View
      style={{
        width: '100%',
        opacity: opacidadPresion,
        transform: [{ scale: escalaPresion }],
      }}
    >
      <Pressable
        onPress={onPress}
        onPressIn={() => animarPresion(true)}
        onPressOut={() => animarPresion(false)}
        disabled={cargando || deshabilitado}
        accessibilityRole="button"
        accessibilityLabel={titulo}
        accessibilityState={{ disabled: cargando || deshabilitado, busy: cargando }}
        style={[
          styles.boton,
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
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  boton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    minHeight: 56,
    paddingVertical: 0,
    borderRadius: 28,
    borderWidth: 0,
    backgroundColor: '#FFFFFF',
    shadowColor: '#1B2A4A',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  deshabilitado: { opacity: 0.7 },
  icono: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  texto: {
    fontSize: fontSize.md + 1,
    fontWeight: '600',
    color: colors.ink,
  },
});
