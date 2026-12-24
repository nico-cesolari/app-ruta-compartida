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

/** Tramo punteado del recorrido que une origen y destino. */
function Tramo() {
  return (
    <View style={styles.tramo}>
      {[0, 1, 2, 3].map(punto => <View key={punto} style={styles.punto} />)}
    </View>
  );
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
<<<<<<< ours
        <View style={styles.parada} />
        <View style={styles.tramo} />
        <View style={styles.circulo}>
          <Icono nombre={icono} tamano={27} color={colors.primary} />
        </View>
        <View style={styles.tramo} />
        <View style={styles.parada} />
=======
        <View style={styles.origen} />
        <Tramo />
        <View style={styles.circulo}>
          <Icono nombre={icono} tamano={27} color={colors.primary} />
        </View>
        <Tramo />
        <View style={styles.destino} />
>>>>>>> theirs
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
<<<<<<< ours
  escenaRuta: { flexDirection: 'row', gap: spacing.xs, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md },
=======
  escenaRuta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, marginBottom: spacing.md },
  origen: { width: 10, height: 10, borderRadius: radius.pill, borderWidth: 2, borderColor: colors.primary },
  destino: { width: 10, height: 10, borderRadius: radius.pill, backgroundColor: colors.primary },
  tramo: { flexDirection: 'row', gap: 5 },
  punto: { width: 4, height: 4, borderRadius: radius.pill, backgroundColor: colors.primary, opacity: 0.35 },
>>>>>>> theirs
  circulo: {
    width: dimensions.emptyStateIcon,
    height: dimensions.emptyStateIcon,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tramo: { width: 44, borderTopWidth: 2, borderStyle: 'dashed', borderColor: colors.primarySoftBorder },
  parada: { width: 10, height: 10, borderRadius: radius.pill, borderWidth: 2, borderColor: colors.primary },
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
