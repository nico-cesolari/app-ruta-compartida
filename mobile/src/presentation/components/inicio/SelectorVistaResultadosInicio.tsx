// Archivo: mobile/src/presentation/components/inicio/SelectorVistaResultadosInicio.tsx
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import { Icono } from '../Icono';

export type VistaResultadosInicio = 'lista' | 'mapa';

interface Props {
  vista: VistaResultadosInicio;
  onCambiar: (vista: VistaResultadosInicio) => void;
}

/** Selector compacto de presentación para los resultados de viajes. */
export function SelectorVistaResultadosInicio({ vista, onCambiar }: Props) {
  return (
    <View style={styles.encabezado} accessibilityRole="tablist" accessibilityLabel="Vista de resultados">
      <OpcionVista vista="lista" activa={vista === 'lista'} onPress={() => onCambiar('lista')} />
      <OpcionVista vista="mapa" activa={vista === 'mapa'} onPress={() => onCambiar('mapa')} />
    </View>
  );
}

function OpcionVista({
  vista,
  activa,
  onPress,
}: {
  vista: VistaResultadosInicio;
  activa: boolean;
  onPress: () => void;
}) {
  const etiqueta = vista === 'lista' ? 'Lista' : 'Mapa';
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: activa }}
      accessibilityHint={activa ? `Ya estás viendo los resultados en ${etiqueta.toLowerCase()}` : `Cambia la presentación de los viajes a ${etiqueta.toLowerCase()}`}
      accessibilityLabel={vista === 'lista' ? 'Ver resultados en lista' : 'Ver resultados en mapa'}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [styles.opcion, activa && styles.opcionActiva, pressed && styles.opcionPresionada]}
    >
      <Icono nombre={vista === 'lista' ? 'list' : 'map'} tamano={16} color={activa ? colors.primaryDark : colors.textMuted} />
      <Text style={[styles.opcionTexto, activa && styles.opcionTextoActivo]}>{etiqueta}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  encabezado: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: spacing.xs, marginTop: spacing.md, marginBottom: spacing.xs },
  opcion: { minHeight: 36, width: 104, flexDirection: 'row', gap: 6, paddingHorizontal: spacing.md, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  opcionActiva: { borderColor: colors.primaryTint, backgroundColor: colors.primarySoft },
  opcionPresionada: { opacity: 0.76, transform: [{ scale: 0.97 }] },
  opcionTexto: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  opcionTextoActivo: { color: colors.primaryDark, fontWeight: '800' },
});
