// Archivo: mobile/src/presentation/components/LoadingView.tsx
/** Presenta el estado de carga de una sección o pantalla. */
// Estado de carga compartido: visual claro, sin contornos y con contexto para la persona.
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, typography } from '../../core/theme/design-system';
import { LogoPin } from './marca/LogoPin';

interface Props {
  /** Mensaje principal de la operación en curso. */
  mensaje?: string;
  /** Explicación opcional cuando una operación tarda unos segundos. */
  detalle?: string;
  /** Adapta el texto a una búsqueda de resultados. */
  modo?: 'cargando' | 'buscando';
}

export function LoadingView({ mensaje, detalle, modo = 'cargando' }: Props) {
  const titulo = mensaje ?? (modo === 'buscando' ? 'Buscando opciones' : 'Preparando tu experiencia');
  const explicacion = detalle ?? (modo === 'buscando'
    ? 'Estamos encontrando resultados para tu ruta.'
    : 'Esto puede tardar unos segundos.');

  return (
    <View
      style={styles.contenedor}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${titulo}. ${explicacion}`}
      accessibilityState={{ busy: true }}
      accessibilityLiveRegion="polite"
    >
      <View style={styles.logoFondo} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <LogoPin tamano={54} />
      </View>
      <ActivityIndicator size="large" color={colors.primaryAction} style={styles.indicador} />
      <Text style={styles.titulo} accessibilityElementsHidden>{titulo}</Text>
      <Text style={styles.detalle} accessibilityElementsHidden>{explicacion}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
    backgroundColor: colors.background,
  },
  logoFondo: {
    width: 92,
    height: 92,
    borderRadius: radius.lg,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  indicador: { marginBottom: spacing.md },
  titulo: {
    color: colors.ink,
    ...typography.heading,
    textAlign: 'center',
    letterSpacing: -0.25,
  },
  detalle: {
    color: colors.textMuted,
    ...typography.body,
    textAlign: 'center',
    marginTop: spacing.xs,
    maxWidth: 300,
  },
});
