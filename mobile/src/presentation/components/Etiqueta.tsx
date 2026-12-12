// Archivo: mobile/src/presentation/components/Etiqueta.tsx
/** Muestra una etiqueta breve para identificar un estado o categoría. */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../../core/theme/design-system';
import { Icono, NombreIcono } from './Icono';

export type TonoEtiqueta = 'marca' | 'ok' | 'aviso' | 'error' | 'neutro';

const TONOS: Record<TonoEtiqueta, { fondo: string; texto: string }> = {
  marca: { fondo: colors.primarySoft, texto: colors.primaryDark },
  ok: { fondo: colors.successBg, texto: colors.success },
  aviso: { fondo: colors.warningBg, texto: colors.warning },
  error: { fondo: colors.dangerBg, texto: colors.danger },
  neutro: { fondo: colors.neutralSoftBg, texto: colors.textMuted },
};

interface Props {
  texto: string;
  tono?: TonoEtiqueta;
  icono?: NombreIcono;
}

export function Etiqueta({ texto, tono = 'neutro', icono }: Props) {
  const t = TONOS[tono];
  return (
    <View style={[styles.caja, { backgroundColor: t.fondo }]}>
      {icono ? <Icono nombre={icono} tamano={12} color={t.texto} /> : null}
      <Text style={[styles.texto, { color: t.texto }]}>{texto}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  caja: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.smPlus,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  texto: { fontSize: fontSize.xs, fontWeight: '700' },
});
