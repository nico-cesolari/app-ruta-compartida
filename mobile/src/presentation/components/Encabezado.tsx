// Archivo: mobile/src/presentation/components/Encabezado.tsx
/** Presenta el título de una sección y sus acciones de navegación. */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, spacing, typography } from '../../core/theme/theme';
import { useIdioma } from '../context/IdiomaContext';
import { BotonVolver } from './BotonVolver';

interface Props {
  titulo: string;
  /** Admite texto o fragmentos Text anidados para resaltar partes del subtítulo. */
  subtitulo?: React.ReactNode;
  onVolver?: () => void;
  colorTitulo?: string;
  colorSubtitulo?: string;
  colorFondoVolver?: string;
  colorIconoVolver?: string;
  margenInferior?: number;
  accionDerecha?: React.ReactNode;
}

/** Presenta el título, el subtítulo enriquecido y la acción de volver. */
export function Encabezado({ titulo, subtitulo, onVolver, colorTitulo, colorSubtitulo, colorFondoVolver, colorIconoVolver, margenInferior, accionDerecha }: Props) {
  const { t } = useIdioma();

  return (
    <View style={[styles.fila, accionDerecha ? styles.filaConAccion : null, margenInferior !== undefined ? { marginBottom: margenInferior } : null]}>
      {onVolver ? (
        <BotonVolver
          onPress={onVolver}
          accessibilityLabel={t('common.back')}
          style={[styles.volver, colorFondoVolver ? { backgroundColor: colorFondoVolver } : null]}
        colorIcono={colorIconoVolver}
        />
      ) : null}

      <View style={styles.textos}>
        <Text style={[styles.titulo, colorTitulo ? { color: colorTitulo } : null]} accessibilityRole="header" numberOfLines={2}>
          {titulo}
        </Text>

        {subtitulo ? (
          <Text style={[styles.subtitulo, colorSubtitulo ? { color: colorSubtitulo } : null]}>{subtitulo}</Text>
        ) : null}
      </View>
      {accionDerecha ?? null}
    </View>
  );
}

const styles = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  filaConAccion: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  volver: {
    marginTop: 8,
    marginLeft: 4,
    marginRight: spacing.smPlus,
  },
  textos: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    paddingTop: 2,
  },
  titulo: {
    ...typography.title,
    color: colors.ink,
    letterSpacing: -0.45,
    flexShrink: 1,
  },
  subtitulo: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: spacing.xs,
  },
});