// Archivo: mobile/src/presentation/components/errors/BannerError.tsx
/** Presenta un error y, cuando corresponde, permite reintentar la operación. */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../../../core/theme/theme';
import { Icono } from '../Icono';

interface Props {
  mensaje: string;
  onCerrar?: () => void;
  accionTitulo?: string;
  onAccion?: () => void;
  /** Variante cálida para superficies de notificaciones que evitan alertas rojas. */
  tono?: 'error' | 'calido';
}

export function ErrorBanner({ mensaje, onCerrar, accionTitulo, onAccion, tono = 'error' }: Props) {
  const calido = tono === 'calido';
  const colorIcono = calido ? colors.warning : colors.danger;
  return (
    <View style={[styles.banner, calido && styles.bannerCalido]} accessibilityRole="alert">
      <View style={styles.filaMensaje}>
        <View style={styles.icono} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Icono nombre={calido ? 'info' : 'alert-circle'} tamano={18} color={colorIcono} />
        </View>
        <Text style={[styles.texto, calido && styles.textoCalido]} accessibilityLiveRegion="polite">{mensaje}</Text>
        {onCerrar ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Cerrar mensaje" hitSlop={6} onPress={onCerrar}
            style={({ pressed }) => [styles.cerrar, pressed && styles.presionada]}>
            <Icono nombre="x" tamano={17} color={colorIcono} />
          </Pressable>
        ) : null}
      </View>
      {accionTitulo && onAccion ? (
        <Pressable accessibilityRole="button" accessibilityLabel={accionTitulo} hitSlop={6} onPress={onAccion}
          style={({ pressed }) => [styles.accion, pressed && styles.presionada]}>
          <Text style={[styles.accionTexto, calido && styles.accionTextoCalido]}>{accionTitulo}</Text>
          <Icono nombre="arrow-right" tamano={14} color={colorIcono} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { backgroundColor: colors.dangerBg, borderRadius: radius.md, padding: spacing.sm, marginBottom: spacing.md, gap: spacing.xs },
  bannerCalido: { backgroundColor: colors.warningBg },
  filaMensaje: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  icono: { width: 30, height: 30, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  texto: { flex: 1, minWidth: 0, color: colors.danger, fontSize: fontSize.sm, lineHeight: 20 },
  textoCalido: { color: colors.warning },
  accion: {
    minHeight: 40, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center',
    gap: spacing.xs, paddingHorizontal: spacing.xs, borderRadius: radius.sm,
  },
  accionTexto: { color: colors.danger, fontSize: fontSize.sm, fontWeight: '800', textDecorationLine: 'underline' },
  accionTextoCalido: { color: colors.warning },
  cerrar: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  presionada: { opacity: 0.65 },
});
