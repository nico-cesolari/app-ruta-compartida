// Archivo: mobile/src/presentation/components/ChipEstado.tsx
/** Chip semántico compartido para estados visibles de viajes, reservas y perfiles. */
import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors, dimensions, fontSize, radius, spacing } from '../../core/theme/design-system';
import { Icono, type NombreIcono } from './Icono';

export type EstadoChip =
  | 'publicado' | 'programado' | 'listo_para_salir' | 'en_curso' | 'finalizado' | 'cancelado'
  | 'pendiente' | 'confirmada' | 'rechazada' | 'cancelada' | 'verificado' | 'conductor_nuevo';

interface PresentacionEstado {
  etiqueta: string;
  icono: NombreIcono;
  texto: string;
  fondo: string;
  borde: string;
}

const ESTADOS: Record<EstadoChip, PresentacionEstado> = {
  publicado: { etiqueta: 'Publicado', icono: 'check-circle', texto: colors.primaryDark, fondo: colors.primarySoft, borde: colors.primarySoftBorder },
  programado: { etiqueta: 'Programado', icono: 'calendar', texto: colors.primaryDark, fondo: colors.primarySoft, borde: colors.primarySoftBorder },
  listo_para_salir: { etiqueta: 'Listo para salir', icono: 'clock', texto: colors.warning, fondo: colors.warningBg, borde: colors.warningBg },
  en_curso: { etiqueta: 'En curso', icono: 'navigation', texto: colors.success, fondo: colors.successBg, borde: colors.successSoftBorder },
  finalizado: { etiqueta: 'Finalizado', icono: 'check-circle', texto: colors.textMuted, fondo: colors.neutralSoftBg, borde: colors.border },
  cancelado: { etiqueta: 'Cancelado', icono: 'slash', texto: colors.danger, fondo: colors.dangerBg, borde: colors.dangerBorder },
  pendiente: { etiqueta: 'Pendiente', icono: 'clock', texto: colors.warning, fondo: colors.warningBg, borde: colors.warningBg },
  confirmada: { etiqueta: 'Confirmada', icono: 'check-circle', texto: colors.success, fondo: colors.successBg, borde: colors.successSoftBorder },
  rechazada: { etiqueta: 'Rechazada', icono: 'x-circle', texto: colors.danger, fondo: colors.dangerBg, borde: colors.dangerBorder },
  cancelada: { etiqueta: 'Cancelada', icono: 'slash', texto: colors.textMuted, fondo: colors.neutralSoftBg, borde: colors.border },
  verificado: { etiqueta: 'Verificado', icono: 'shield', texto: colors.success, fondo: colors.successBg, borde: colors.successSoftBorder },
  conductor_nuevo: { etiqueta: 'Conductor nuevo', icono: 'user-plus', texto: colors.textMuted, fondo: colors.neutralSoftBg, borde: colors.border },
};

interface Props {
  estado: EstadoChip;
  etiqueta?: string;
  compacto?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
}

/** Mantiene icono, texto, contraste y dimensiones consistentes en todos los estados. */
export function ChipEstado({ estado, etiqueta, compacto = false, testID, style }: Props) {
  const presentacion = ESTADOS[estado];
  const texto = etiqueta?.trim() || presentacion.etiqueta;
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="text"
      accessibilityLabel={texto}
      style={[styles.base, compacto && styles.compacto, { backgroundColor: presentacion.fondo, borderColor: presentacion.borde }, style]}
    >
      <View accessible={false} style={styles.icono}>
        <Icono nombre={presentacion.icono} tamano={compacto ? 12 : 14} color={presentacion.texto} />
      </View>
      <Text style={[styles.etiqueta, { color: presentacion.texto }]} numberOfLines={2} ellipsizeMode="tail">{texto}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: dimensions.statusChipHeight, maxWidth: '100%', alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center',
    gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: 5, borderRadius: radius.pill, borderWidth: 1,
  },
  compacto: { minHeight: dimensions.statusChipCompactHeight, gap: 4, paddingHorizontal: spacing.xs, paddingVertical: 3 },
  icono: { flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
  etiqueta: { flexShrink: 1, fontSize: fontSize.xs, lineHeight: 16, fontWeight: '700' },
});
