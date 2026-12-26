// Archivo: mobile/src/modules/viajes/presentation/PanelInicioConductor.tsx
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing, shadow } from '../../../core/theme/theme';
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

/** Accesos principales del conductor: publicar un viaje y responder solicitudes. */
export function PanelInicioConductor({
  cargando,
  hayResumenDisponible,
  solicitudesPendientes,
  solicitudesPendientesCompleto = true,
  error = null,
  onReintentar,
  onVerSolicitudes,
  onPublicarViaje,
}: PanelInicioConductorProps) {
  const { t } = useIdioma();
  const puedeMostrarTotalSolicitudes = hayResumenDisponible && solicitudesPendientesCompleto;
  const totalPendientes = Number.isFinite(Number(solicitudesPendientes))
    ? Math.max(0, Math.floor(Number(solicitudesPendientes)))
    : 0;
  const textoPendientes = puedeMostrarTotalSolicitudes
    ? t('nav.pendingCount').replace('{count}', String(totalPendientes))
    : cargando && !hayResumenDisponible
      ? t('home.driverRequestsCardLoading')
      : t('home.driverRequestsCardUnavailable');
  const contadorPendientes = totalPendientes > 99 ? '99+' : String(totalPendientes);

  return (
    <View style={styles.panel}>
      <View style={styles.acciones}>
        <Pressable
          testID="driver-home-publish"
          accessibilityRole="button"
          accessibilityLabel={t('home.publishTrip')}
          accessibilityHint="Abre el formulario para ofrecer un viaje."
          onPress={() => onPublicarViaje?.()}
          style={({ pressed }) => [styles.tarjetaAccion, pressed && styles.tarjetaPresionada]}
        >
          <View style={styles.textosAccion}>
            <Text style={styles.tituloAccion} numberOfLines={2}>
              {t('home.publishTrip')}
            </Text>
            <Text style={styles.subtituloAccion} numberOfLines={2}>
              {t('home.driverPublishSubtitle')}
            </Text>
          </View>
          <View style={styles.iconoAccion}>
            <Icono nombre="car-front" tamano={25} color={colors.primaryDark} />
            <View style={styles.masIcono}>
              <Icono nombre="plus" tamano={12} color={colors.primaryDark} />
            </View>
          </View>
        </Pressable>

        <Pressable
          testID="driver-home-requests"
          accessibilityRole="button"
          accessibilityLabel={`${t('home.driverRequestsCardTitle')}. ${textoPendientes}`}
          accessibilityHint="Abre las solicitudes recibidas para que puedas responderlas."
          onPress={() => onVerSolicitudes?.()}
          style={({ pressed }) => [styles.tarjetaAccion, pressed && styles.tarjetaPresionada]}
        >
          <View style={styles.textosAccion}>
            <Text style={styles.tituloAccion} numberOfLines={2}>
              {t('home.driverRequestsCardTitle')}
            </Text>
            <Text
              style={[
                styles.subtituloAccion,
                puedeMostrarTotalSolicitudes && totalPendientes > 0 && styles.subtituloPendiente,
              ]}
              numberOfLines={2}
            >
              {textoPendientes}
            </Text>
          </View>
          <View style={styles.iconoAccion}>
            <Icono nombre="inbox" tamano={25} color={colors.primaryDark} />
            {puedeMostrarTotalSolicitudes ? (
              <View style={[styles.contador, totalPendientes === 0 && styles.contadorVacio]}>
                <Text style={styles.contadorTexto}>{contadorPendientes}</Text>
              </View>
            ) : null}
          </View>
        </Pressable>
      </View>

      {cargando && !hayResumenDisponible ? (
        <View style={styles.estadoCarga} accessibilityRole="progressbar">
          <ActivityIndicator size="small" color={colors.primaryAction} />
          <Text style={styles.textoSecundario}>{t('home.driverRequestsCardLoading')}</Text>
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
  panel: { marginTop: spacing.md, gap: spacing.md },
  acciones: { flexDirection: 'row', alignItems: 'stretch', gap: spacing.sm },
  tarjetaAccion: {
    flex: 1,
    minWidth: 0,
    minHeight: 124,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  tarjetaPresionada: { opacity: 0.78, transform: [{ scale: 0.99 }] },
  textosAccion: { flex: 1, minWidth: 0, justifyContent: 'center', gap: spacing.sm },
  tituloAccion: { color: colors.ink, fontSize: 16, lineHeight: 20, fontWeight: '800', letterSpacing: -0.2 },
  subtituloAccion: { color: colors.textMuted, fontSize: 12, lineHeight: 17, fontWeight: '500' },
  subtituloPendiente: { color: colors.primaryDark, fontWeight: '700' },
  iconoAccion: {
    width: 56,
    height: 56,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 19,
    backgroundColor: colors.primarySoft,
    position: 'relative',
  },
  masIcono: {
    position: 'absolute',
    top: 1,
    right: 0,
    width: 19,
    height: 19,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoftSurface,
    borderWidth: 1,
    borderColor: colors.surface,
  },
  contador: {
    position: 'absolute',
    top: -5,
    right: -5,
    minWidth: 22,
    height: 22,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.primaryAction,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  contadorVacio: { backgroundColor: colors.textMuted },
  contadorTexto: { color: colors.onPrimary, fontSize: 11, lineHeight: 14, fontWeight: '900' },
  estadoCarga: { minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.xs },
  textoSecundario: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  avisoError: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, borderRadius: radius.md, backgroundColor: colors.warningBg },
  avisoTexto: { flex: 1, color: colors.textMuted, fontSize: 11, lineHeight: 16 },
});
