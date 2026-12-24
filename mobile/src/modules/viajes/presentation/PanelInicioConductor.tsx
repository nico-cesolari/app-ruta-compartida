// Archivo: mobile/src/modules/viajes/presentation/PanelInicioConductor.tsx
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../../../core/theme/theme';
import { BotonAccion } from '../../../presentation/components/BotonAccion';
import { Icono } from '../../../presentation/components/Icono';
import { useIdioma } from '../../../presentation/context/IdiomaContext';
import type { ViajeProximoConductor } from '../domain/ResumenConductor';

export interface PanelInicioConductorProps {
  cargando: boolean;
  hayResumenDisponible: boolean;
  /** Se mantiene en el contrato porque el resumen lo utiliza Mis viajes. */
  proximoViaje: ViajeProximoConductor | null;
  solicitudesPendientes: number;
  solicitudesPendientesCompleto?: boolean;
  error?: string | null;
  onReintentar?: () => void;
  onVerSolicitudes?: () => void;
  /** Se conserva para compatibilidad con el contenedor. */
  onVerMisViajes?: () => void;
  onPublicarViaje?: () => void;
}

/** Muestra en Inicio únicamente las solicitudes que el conductor debe responder. */
export function PanelInicioConductor({
  cargando,
  hayResumenDisponible,
  solicitudesPendientes,
  solicitudesPendientesCompleto = true,
  error = null,
  onReintentar,
  onVerSolicitudes,
}: PanelInicioConductorProps) {
  const { t } = useIdioma();
  const puedeMostrarTotalSolicitudes = hayResumenDisponible && solicitudesPendientesCompleto;
  const textoSolicitudes = solicitudesPendientes === 1
    ? t('home.driverRequestsPendingOne').replace('{count}', String(solicitudesPendientes))
    : t('home.driverRequestsPendingMany').replace('{count}', String(solicitudesPendientes));

  return (
    <View style={styles.panel}>
      {puedeMostrarTotalSolicitudes && solicitudesPendientes > 0 && onVerSolicitudes ? (
        <Pressable
          testID="driver-home-pending-requests"
          accessibilityRole="button"
          accessibilityLabel={textoSolicitudes}
          accessibilityHint="Abre las solicitudes de reserva recibidas para gestionarlas."
          onPress={onVerSolicitudes}
          style={({ pressed }) => [styles.solicitudesCompactas, pressed && styles.solicitudesCompactasPresionadas]}
        >
          <Text style={styles.solicitudesCompactasTexto}>{textoSolicitudes}</Text>
          <Icono nombre="chevron-right" tamano={17} color={colors.primaryDark} />
        </Pressable>
      ) : cargando && !hayResumenDisponible ? (
        <View style={styles.cargando} accessibilityRole="progressbar">
          <ActivityIndicator size="small" color={colors.primaryAction} />
          <Text style={styles.textoSecundario}>Consultando solicitudes…</Text>
        </View>
      ) : null}

      {error && !hayResumenDisponible ? (
        <View style={styles.avisoError} accessibilityRole="alert">
          <Icono nombre="alert-circle" tamano={17} color={colors.warning} />
          <Text style={styles.avisoTexto}>{error}</Text>
          {onReintentar ? <BotonAccion label="Reintentar" variante="texto" compacto onPress={onReintentar} /> : null}
        </View>
      ) : null}

      {error && hayResumenDisponible ? (
        <View style={styles.avisoError} accessibilityRole="alert">
          <Icono nombre="alert-circle" tamano={17} color={colors.warning} />
          <Text style={styles.avisoTexto}>Te mostramos el último resumen disponible.</Text>
          {onReintentar ? <BotonAccion label="Reintentar" variante="texto" compacto onPress={onReintentar} /> : null}
        </View>
      ) : null}

      {hayResumenDisponible && !solicitudesPendientesCompleto ? (
        <View style={styles.avisoError} accessibilityRole="alert">
          <Icono nombre="alert-circle" tamano={17} color={colors.warning} />
          <Text style={styles.avisoTexto}>No pudimos consultar todas las solicitudes; el total puede estar incompleto.</Text>
          {onReintentar ? <BotonAccion label="Reintentar" variante="texto" compacto onPress={onReintentar} /> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { marginTop: spacing.md, gap: spacing.xs },
  solicitudesCompactas: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.md,
  },
  solicitudesCompactasPresionadas: { opacity: 0.65 },
  solicitudesCompactasTexto: { color: colors.primaryDark, fontSize: fontSize.sm, lineHeight: 20, fontWeight: '800' },
  cargando: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.xs },
  textoSecundario: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 19 },
  avisoError: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, borderRadius: radius.md, backgroundColor: colors.warningBg },
  avisoTexto: { flex: 1, color: colors.textMuted, fontSize: 11, lineHeight: 16 },
});
