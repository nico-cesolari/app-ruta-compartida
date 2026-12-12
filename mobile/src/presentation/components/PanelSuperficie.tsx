// Archivo: mobile/src/presentation/components/PanelSuperficie.tsx
/**
 * Superficie reutilizable para tarjetas, paneles y bloques de contenido.
 * Centraliza radio, borde, elevación y densidad visual.
 */
import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { radius, spacing, reservationColors as c, shadow } from '../../core/theme/design-system';

interface PanelSuperficieProps {
  children: React.ReactNode;
  densidad?: 'normal' | 'compacta';
  variante?: 'normal' | 'suave' | 'elevada' | 'contorno';
  sinBorde?: boolean;
  recortarContenido?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Compone una superficie del sistema visual sin acoplarla a un caso de uso. */
export function PanelSuperficie({
  children,
  densidad = 'normal',
  variante = 'normal',
  recortarContenido = false,
  sinBorde = false,
  style,
}: PanelSuperficieProps) {
  return (
    <View
      style={[
        styles.base,
        densidad === 'compacta' && styles.compacta,
        variante === 'suave' && styles.suave,
        variante === 'elevada' && styles.elevada,
        variante === 'contorno' && styles.contorno,
        sinBorde && styles.sinBorde,
        recortarContenido && styles.recortar,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: c.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: c.line,
    ...shadow.card,
  },
  compacta: {
    padding: spacing.smPlus,
    borderRadius: radius.md,
  },
  suave: {
    backgroundColor: c.softSurface,
    shadowOpacity: 0,
    elevation: 0,
  },
  elevada: {
    borderWidth: 0,
    ...shadow.raised,
  },
  contorno: {
    backgroundColor: 'transparent',
    borderColor: c.brandSoft,
    shadowOpacity: 0,
    elevation: 0,
  },
  sinBorde: { borderWidth: 0 },
  recortar: {
    overflow: 'hidden',
  },
});
