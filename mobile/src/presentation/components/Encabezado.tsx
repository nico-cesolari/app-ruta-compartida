// Archivo: mobile/src/presentation/components/Encabezado.tsx
/** Presenta el título de una sección y sus acciones de navegación. */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typography } from '../../core/theme/theme';
import { Icono } from './Icono';
import { useIdioma } from '../context/IdiomaContext';

interface Props {
  titulo: string;
  subtitulo?: string;
  onVolver?: () => void;
}

export function Encabezado({ titulo, subtitulo, onVolver }: Props) {
  const { t } = useIdioma();
  return (
    <View style={styles.fila}>
      {onVolver ? (
        <Pressable
          onPress={onVolver}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          hitSlop={10}
          style={({ pressed }) => [styles.volver, pressed && styles.volverPresionado]}
        >
          <Icono nombre="arrow-left" tamano={20} color={colors.primaryDark} />
        </Pressable>
      ) : null}
      <View style={styles.textos}>
        <Text style={styles.titulo} accessibilityRole="header" numberOfLines={2}>
          {titulo}
        </Text>
        {subtitulo ? <Text style={styles.subtitulo}>{subtitulo}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  volver: {
    width: 44,
    height: 44,
    borderRadius: 16,
    marginTop: 2,
    backgroundColor: colors.primarySoftSurface,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.smPlus,
  },
  volverPresionado: { backgroundColor: colors.primarySoft, transform: [{ scale: 0.96 }] },
  textos: { flex: 1, minWidth: 0, justifyContent: 'center', paddingTop: 2 },
  titulo: {
    ...typography.title,
    color: colors.ink,
    letterSpacing: -0.45,
    flexShrink: 1,
  },
  subtitulo: { ...typography.caption, color: colors.textMuted, marginTop: spacing.xs },
});
