// Archivo: mobile/src/presentation/components/HojaInferior.tsx
/**
 * Hoja inferior compartida: handle, safe area y gesto de cierre unificados.
 * Se monta dentro de un Modal transparente con animationType="none".
 */
import React, { useMemo } from 'react';
import {
  PanResponder,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing, colors, radius } from '../../core/theme/theme';
import { PanelInferiorAnimado } from './PanelInferiorAnimado';

interface Props {
  visible: boolean;
  onCerrar: () => void;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  mostrarHandle?: boolean;
  cerrarAlArrastrar?: boolean;
  reducirMovimiento?: boolean;
  duracionEntrada?: number;
  onEntradaCompleta?: () => void;
  accessibilityViewIsModal?: boolean;
}

/** Contenedor visual de hojas modales; el Modal y su fondo quedan a cargo del llamador. */
export function HojaInferior({
  visible,
  onCerrar,
  children,
  style,
  mostrarHandle = true,
  cerrarAlArrastrar = true,
  reducirMovimiento = false,
  duracionEntrada = 320,
  onEntradaCompleta,
  accessibilityViewIsModal = true,
}: Props) {
  const insets = useSafeAreaInsets();
  const estiloPersonalizado = StyleSheet.flatten(style);
  const paddingInferiorPropio = typeof estiloPersonalizado?.paddingBottom === 'number'
    ? estiloPersonalizado.paddingBottom
    : 0;
  const panHandlers = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_evento, gesto) =>
      cerrarAlArrastrar && gesto.dy > 10 && Math.abs(gesto.dy) > Math.abs(gesto.dx) * 1.25,
    onPanResponderRelease: (_evento, gesto) => {
      if (cerrarAlArrastrar && (gesto.dy > 72 || (gesto.dy > 24 && gesto.vy > 0.85))) {
        onCerrar();
      }
    },
  }), [cerrarAlArrastrar, onCerrar]);

  return (
    <PanelInferiorAnimado
      visible={visible}
      reducirMovimiento={reducirMovimiento}
      duracion={duracionEntrada}
      onEntradaCompleta={onEntradaCompleta}
      accessibilityViewIsModal={accessibilityViewIsModal}
      style={[
        style,
        styles.contenedorSafeArea,
        { paddingBottom: Math.max(insets.bottom, spacing.sm) + paddingInferiorPropio },
      ]}
    >
      {mostrarHandle ? (
        <View
          {...(cerrarAlArrastrar ? panHandlers.panHandlers : undefined)}
          style={styles.zonaHandle}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <View style={styles.handle} />
        </View>
      ) : null}
      {children}
    </PanelInferiorAnimado>
  );
}

const styles = StyleSheet.create({
  contenedorSafeArea: {
    paddingTop: spacing.xs,
  },
  zonaHandle: {
    minHeight: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.textMuted,
    opacity: 0.45,
  },
});
