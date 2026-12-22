// Archivo: mobile/src/presentation/components/BotonAccion.tsx
/**
 * Botón base reutilizable para todas las acciones de la aplicación.
 * Centraliza variantes, accesibilidad, estados de espera y objetivo táctil.
 */
import React, { useEffect } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  useAnimatedValue,
  useWindowDimensions,
  Text,
  View,
  type GestureResponderEvent,
  type PressableInstance,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { colors, dimensions, radius, spacing, typography } from '../../core/theme/design-system';
import { usePreferenciaMovimientoReducido } from '../hooks/usePreferenciaMovimientoReducido';

export type VarianteBotonAccion = 'principal' | 'secundario' | 'peligro' | 'texto' | 'contorno';

interface BotonAccionProps {
  label: string;
  onPress?: () => void;
  variante?: VarianteBotonAccion;
  disabled?: boolean;
  /** Bloquea la acción sin cambiar sus colores. */
  conservarAparienciaDeshabilitado?: boolean;
  cargando?: boolean;
  compacto?: boolean;
  anchoCompleto?: boolean;
  detenerPropagacion?: boolean;
  leadingIcon?: React.ReactNode;
  trailingIcon?: React.ReactNode;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  labelStyle?: StyleProp<TextStyle>;
  brillo?: boolean;
  /** Distribuye el texto entre los iconos, alineándolo al inicio de la fila. */
  alinearContenidoIzquierda?: boolean;
}

/** Botón consistente, accesible y preparado para estados ocupados. */
export const BotonAccion = React.forwardRef<PressableInstance, BotonAccionProps>(function BotonAccion({
  label,
  onPress,
  variante = 'principal',
  disabled = false,
  conservarAparienciaDeshabilitado = false,
  cargando = false,
  compacto = false,
  anchoCompleto = false,
  detenerPropagacion = false,
  leadingIcon,
  trailingIcon,
  accessibilityLabel,
  accessibilityHint,
  testID,
  style,
  labelStyle,
  brillo = false,
  alinearContenidoIzquierda = false,
}, ref) {
  const accionDisponible = typeof onPress === 'function';
  const bloqueado = disabled || cargando || !accionDisponible;
  const atenuado = bloqueado && !conservarAparienciaDeshabilitado;

  useEffect(() => {
    if (__DEV__ && !disabled && !cargando && !accionDisponible) {
      console.warn(
        `[BotonAccion] El botón «${accessibilityLabel ?? label}» no recibió una función onPress y quedó deshabilitado.`,
      );
    }
  }, [accionDisponible, accessibilityLabel, cargando, disabled, label]);

  const colorIndicador = atenuado
    ? colors.disabledText
    : variante === 'secundario' || variante === 'contorno' || variante === 'texto'
      ? colors.primaryAction
      : variante === 'peligro' ? colors.danger : colors.onPrimary;

  return (
    <Pressable
      ref={ref}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: bloqueado, busy: cargando }}
      disabled={bloqueado}
      onPress={(evento: GestureResponderEvent) => {
        if (bloqueado || typeof onPress !== 'function') return;
        if (detenerPropagacion) evento.stopPropagation();
        onPress();
      }}
      style={({ pressed }) => [
        styles.base,
        compacto && styles.compacto,
        anchoCompleto && styles.anchoCompleto,
        variante === 'secundario' && styles.secundario,
        variante === 'contorno' && styles.contorno,
        variante === 'peligro' && styles.peligro,
        variante === 'texto' && styles.textoPlano,
        style,
        pressed && !bloqueado && styles.presionado,
        atenuado && (variante === 'texto' ? styles.deshabilitadoTexto : styles.deshabilitado),
      ]}
    >
      {cargando ? <ActivityIndicator size="small" color={colorIndicador} /> : leadingIcon ? <View style={[styles.iconoSolo, atenuado && styles.iconoSoloDeshabilitado]}>{leadingIcon}</View> : null}
      {label ? <View style={[styles.contenido, alinearContenidoIzquierda && styles.contenidoIzquierda]}>
        <Text
          style={[
            styles.etiqueta,
            (variante === 'secundario' || variante === 'contorno') && styles.etiquetaSecundaria,
            variante === 'peligro' && styles.etiquetaPeligro,
            variante === 'texto' && styles.etiquetaTexto,
            labelStyle,
            atenuado && styles.etiquetaDeshabilitada,
          ]}
        >
          {label}
        </Text>
      </View> : null}
      {trailingIcon && !bloqueado ? <View style={[styles.iconoFinal, alinearContenidoIzquierda && styles.iconoFinalDerecha]}>{trailingIcon}</View> : null}
      {brillo && !bloqueado && variante === 'principal' ? <BrilloAccion /> : null}
    </Pressable>
  );
});

/** El brillo solo se anima cuando el sistema permite movimiento. */
function BrilloAccion() {
  const { width } = useWindowDimensions();
  const reducirMovimiento = usePreferenciaMovimientoReducido();
  const progresoBrillo = useAnimatedValue(0);

  useEffect(() => {
    progresoBrillo.stopAnimation();
    // Mientras se consulta la preferencia, priorizamos una interfaz sin movimiento.
    if (reducirMovimiento !== false) {
      progresoBrillo.setValue(0);
      return;
    }
    const animacion = Animated.loop(Animated.sequence([
      Animated.delay(1700),
      Animated.timing(progresoBrillo, {
        toValue: 1,
        duration: 650,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(progresoBrillo, { toValue: 0, duration: 0, useNativeDriver: true }),
    ]));
    animacion.start();
    return () => animacion.stop();
  }, [progresoBrillo, reducirMovimiento]);

  if (reducirMovimiento !== false) return null;

  const brilloX = progresoBrillo.interpolate({
    inputRange: [0, 1],
    outputRange: [-72, width + 72],
  });
  return (
    <Animated.View
      testID="boton-accion-brillo"
      pointerEvents="none"
      style={[styles.brillo, { transform: [{ translateX: brilloX }, { rotate: '18deg' }] }]}
    />
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: dimensions.buttonHeight,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    overflow: 'hidden',
    backgroundColor: colors.primaryAction,
  },
  compacto: { minHeight: dimensions.buttonCompactHeight, paddingVertical: spacing.sm, paddingHorizontal: spacing.md },
  anchoCompleto: { width: '100%' },
  secundario: { backgroundColor: colors.neutralSoftBg },
  contorno: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  peligro: { backgroundColor: colors.dangerBg },
  textoPlano: { minHeight: dimensions.touchTarget, backgroundColor: 'transparent', paddingHorizontal: spacing.sm },
  brillo: { position: 'absolute', left: 0, top: -8, bottom: -8, width: 42, backgroundColor: 'rgba(255,255,255,0.28)' },
  contenido: { alignItems: 'center', justifyContent: 'center', minWidth: 0, flexShrink: 1 },
  contenidoIzquierda: { flex: 1, alignItems: 'flex-start' },
  etiqueta: { ...typography.label, color: colors.onPrimary, textAlign: 'center' },
  etiquetaSecundaria: { color: colors.ink },
  etiquetaPeligro: { color: colors.danger },
  etiquetaTexto: { color: colors.ink },
  iconoSolo: { alignItems: 'center', justifyContent: 'center' },
  iconoSoloDeshabilitado: { opacity: 0.45 },
  iconoFinal: { flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
  iconoFinalDerecha: { marginLeft: 'auto' },
  presionado: { opacity: 0.88, transform: [{ scale: 0.99 }] },
  deshabilitado: { backgroundColor: colors.disabledBg, borderWidth: 0 },
  deshabilitadoTexto: { opacity: 0.72 },
  etiquetaDeshabilitada: { color: colors.disabledText },
});
