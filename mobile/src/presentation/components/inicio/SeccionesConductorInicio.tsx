// Archivo: mobile/src/presentation/components/inicio/SeccionesConductorInicio.tsx
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, dimensions, radius, spacing, shadow } from '../../../core/theme/theme';
import { BotonAccion } from '../BotonAccion';
import { Icono } from '../Icono';
import { useIdioma } from '../../context/IdiomaContext';

interface Props {
  onConsultarViajes: () => void;
  onPublicarViaje: () => void;
  onAlertasPasajeros: () => void;
  solicitudesPendientes?: number | null;
}

/** Inicio del conductor: dos acciones principales y una fila de alertas contextual. */
export function SeccionesConductorInicio({
  onConsultarViajes,
  onPublicarViaje,
  onAlertasPasajeros,
  solicitudesPendientes = null,
}: Props) {
  const { t } = useIdioma();
  const totalDisponible = solicitudesPendientes !== null;
  const pendientes = Math.max(0, solicitudesPendientes ?? 0);

  return (
    <View style={styles.contenedor}>
      <View style={styles.encabezado}>
        <Text style={styles.eyebrow}>{t('home.driverWorkspace')}</Text>
        <Text accessibilityRole="header" style={styles.titulo}>{t('home.driverNextStep')}</Text>
        <Text style={styles.subtitulo}>{t('home.driverPanelDescription')}</Text>
      </View>
      <View style={styles.acciones}>
        <BotonAccion
          testID="driver-publish-trip"
          label={t('home.publishTrip')}
          onPress={onPublicarViaje}
          leadingIcon={<Icono nombre="plus-circle" tamano={18} color={colors.onPrimary} />}
          style={styles.accion}
        />
        <BotonAccion
          testID="driver-consult-trips"
          label={t('home.findTrips')}
          variante="contorno"
          onPress={onConsultarViajes}
          leadingIcon={<Icono nombre="search" tamano={18} color={colors.primaryAction} />}
          style={styles.accion}
        />
      </View>
      <Pressable
        testID="driver-passenger-alerts"
        accessibilityRole="button"
        accessibilityLabel={totalDisponible
          ? t('home.passengerAlertsCount').replace('{count}', String(pendientes))
          : t('home.passengerAlertsUnavailable')}
        accessibilityHint={t('home.passengerAlertsHint')}
        onPress={onAlertasPasajeros}
        style={({ pressed }) => [styles.alertas, pressed && styles.alertasPresionadas]}
      >
        <View style={styles.alertasIcono}>
          <Icono nombre="inbox" tamano={20} color={colors.primaryDark} />
        </View>
        <View style={styles.alertasTextos}>
          <Text style={styles.alertasTitulo}>{t('home.passengerAlerts')}</Text>
          <Text style={styles.alertasDetalle}>
            {totalDisponible
              ? t(pendientes > 0 ? 'home.pendingRequestsDetail' : 'home.noPendingRequests')
              : t('home.checkPassengerRequests')}
          </Text>
        </View>
        {totalDisponible ? (
          <View style={[styles.contador, pendientes > 0 && styles.contadorActivo]}>
            <Text style={[styles.contadorTexto, pendientes > 0 && styles.contadorTextoActivo]}>{pendientes}</Text>
          </View>
        ) : null}
        <Icono nombre="chevron-right" tamano={18} color={colors.primaryDark} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { marginTop: spacing.md, marginBottom: spacing.sm, gap: spacing.md },
  encabezado: { gap: 3, paddingHorizontal: spacing.xs },
  eyebrow: { color: colors.primaryDark, fontSize: 12, lineHeight: 16, fontWeight: '800', letterSpacing: 0.8 },
  titulo: { color: colors.ink, fontSize: 18, lineHeight: 24, fontWeight: '800', letterSpacing: -0.3 },
  subtitulo: { color: colors.textMuted, fontSize: 13, lineHeight: 18 },
  acciones: { gap: spacing.sm },
  accion: { minHeight: dimensions.buttonHeight },
  alertas: {
    minHeight: dimensions.touchTarget + 8, flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    padding: spacing.sm, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.surface, ...shadow.card,
  },
  alertasPresionadas: { opacity: 0.78 },
  alertasIcono: { width: 42, height: 42, borderRadius: radius.md, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  alertasTextos: { flex: 1, minWidth: 0, gap: 2 },
  alertasTitulo: { color: colors.ink, fontSize: 14, lineHeight: 19, fontWeight: '800' },
  alertasDetalle: { color: colors.textMuted, fontSize: 12, lineHeight: 16 },
  contador: { minWidth: 28, height: 28, borderRadius: radius.pill, backgroundColor: colors.neutralSoftBg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xs },
  contadorActivo: { backgroundColor: colors.primaryAction },
  contadorTexto: { color: colors.ink, fontSize: 13, fontWeight: '800' },
  contadorTextoActivo: { color: colors.onPrimary },
});
