// Archivo: mobile/src/presentation/components/EstadoVacio.tsx
/** Presenta un estado vacío con icono, título y descripción. */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BotonPrincipal } from './BotonPrincipal';
import { colors, dimensions, radius, spacing, typography } from '../../core/theme/design-system';
import { Icono, type NombreIcono } from './Icono';

interface Props {
  icono: NombreIcono;
  titulo: string;
  detalle?: string;
  accionTitulo?: string;
  onAccion?: () => void;
  accionDetalleAccesible?: string;
  accionSecundariaTitulo?: string;
  onAccionSecundaria?: () => void;
  accionSecundariaDetalleAccesible?: string;
}

export function EstadoVacio({
  icono,
  titulo,
  detalle,
  accionTitulo,
  onAccion,
  accionDetalleAccesible,
  accionSecundariaTitulo,
  onAccionSecundaria,
  accionSecundariaDetalleAccesible,
}: Props) {
  return (
    <View style={styles.caja}>
      <View style={styles.escenaRuta} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={styles.circulo}>
          <Icono nombre={icono} tamano={27} color={colors.primary} />
        </View>
      </View>
      <Text style={styles.titulo} accessibilityRole="header">{titulo}</Text>
      {detalle ? <Text style={styles.detalle}>{detalle}</Text> : null}
      {accionTitulo && onAccion ? (
        <View style={styles.accion}>
          <BotonPrincipal titulo={accionTitulo} onPress={onAccion} compacto anchoCompleto accessibilityHint={accionDetalleAccesible} />
        </View>
      ) : null}
      {accionSecundariaTitulo && onAccionSecundaria ? (
        <View style={styles.accionSecundaria}>
          <BotonPrincipal titulo={accionSecundariaTitulo} onPress={onAccionSecundaria} compacto anchoCompleto secundario accessibilityHint={accionSecundariaDetalleAccesible} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  caja: { alignItems: 'center', paddingHorizontal: spacing.lg, paddingVertical: spacing.xl, width: '100%', maxWidth: 440, alignSelf: 'center' },
  escenaRuta: { alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md },
  circulo: {
    width: dimensions.emptyStateIcon,
    height: dimensions.emptyStateIcon,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  titulo: { ...typography.heading, color: colors.ink, textAlign: 'center', maxWidth: 340, letterSpacing: -0.25 },
  accion: { width: '100%', maxWidth: 280, marginTop: spacing.md },
  accionSecundaria: { width: '100%', maxWidth: 280, marginTop: spacing.xs },
  detalle: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.xs,
    maxWidth: 340,
    paddingHorizontal: spacing.sm,
    lineHeight: 21,
  },
});
