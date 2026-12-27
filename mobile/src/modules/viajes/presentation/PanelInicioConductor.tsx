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
  const totalPendientes = Number.isFinite(Number(solicitudesPendientes))
    ? Math.max(0, Math.floor(Number(solicitudesPendientes)))
    : 0;
  const puedeMostrarEstadoSolicitudes = hayResumenDisponible && solicitudesPendientesCompleto;
  const textoSolicitudes = puedeMostrarEstadoSolicitudes
    ? totalPendientes > 0
      ? t('home.driverRequestsWaiting')
      : t('home.driverRequestsEmpty')
    : cargando && !hayResumenDisponible
      ? t('home.driverRequestsCardLoading')
      : t('home.driverRequestsCardUnavailable');

  return (
    <View style={styles.panel}>
      <View style={styles.acciones}>
        <Pressable
          testID="driver-home-publish"
          accessibilityRole="button"
          accessibilityLabel={`${t('home.publishTrip')}. ${t('home.driverPublishSubtitle')}`}
          accessibilityHint="Abre el formulario para ofrecer un viaje."
          onPress={() => onPublicarViaje?.()}
          style={({ pressed }) => [
            styles.tarjetaAccion,
            styles.tarjetaPublicar,
            pressed && styles.tarjetaPresionada,
          ]}
        >
          <View style={styles.iconoPublicarFila}>
            <View testID="driver-home-publish-plus-circle" style={styles.circuloMas}>
              <Icono nombre="plus" tamano={27} color={colors.primaryAction} />
            </View>
          </View>
          <View style={styles.textosAccion}>
            <Text
              style={[styles.tituloAccion, styles.textoPublicar]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.78}
            >
              {t('home.publishTrip')}
            </Text>
            <Text
              style={[styles.subtituloAccion, styles.textoPublicar]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.78}
            >
              {t('home.driverPublishSubtitle')}
            </Text>
          </View>
        </Pressable>

        <Pressable
          testID="driver-home-requests"
          accessibilityRole="button"
          accessibilityLabel={`${t('home.driverRequestsCardTitle')}. ${textoSolicitudes}`}
          accessibilityHint="Abre las solicitudes recibidas para que puedas responderlas."
          onPress={() => onVerSolicitudes?.()}
          style={({ pressed }) => [
            styles.tarjetaAccion,
            styles.tarjetaSolicitudes,
            pressed && styles.tarjetaPresionada,
          ]}
        >
          <View style={styles.solicitudesContenido}>
            <View testID="driver-home-requests-icon" style={styles.solicitudesIcono}>
              <Icono nombre="inbox" tamano={22} color={colors.primaryDark} />
            </View>
            <View style={styles.textosSolicitud}>
              <Text
                style={styles.tituloAccion}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.78}
              >
                {t('home.driverRequestsCardTitle')}
              </Text>
              <Text
                style={[
                  styles.subtituloAccion,
                  puedeMostrarEstadoSolicitudes && totalPendientes > 0 && styles.subtituloPendiente,
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.72}
              >
                {textoSolicitudes}
              </Text>
            </View>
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
    minHeight: 132,
    justifyContent: 'space-between',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  tarjetaPublicar: {
    backgroundColor: colors.primaryAction,
    borderColor: colors.primaryAction,
  },
  tarjetaSolicitudes: {
    backgroundColor: colors.surface,
  },
  tarjetaPresionada: { opacity: 0.82, transform: [{ scale: 0.99 }] },
  iconoPublicarFila: { flexDirection: 'row', justifyContent: 'flex-end' },
  circuloMas: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  textosAccion: { minWidth: 0, justifyContent: 'flex-end', gap: 4 },
  solicitudesContenido: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  solicitudesIcono: {
    width: 42,
    height: 42,
    flexShrink: 0,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textosSolicitud: { flex: 1, minWidth: 0, justifyContent: 'center', gap: spacing.sm },
  tituloAccion: {
    color: colors.ink,
    fontSize: 15,
    lineHeight: 19,
    fontWeight: '800',
    letterSpacing: -0.35,
    includeFontPadding: false,
  },
  subtituloAccion: {
    color: colors.textMuted,
    fontSize: 11.5,
    lineHeight: 15,
    fontWeight: '600',
    letterSpacing: -0.15,
    includeFontPadding: false,
  },
  textoPublicar: { color: colors.onPrimary },
  subtituloPendiente: { color: colors.primaryDark, fontWeight: '800' },
  estadoCarga: { minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.xs },
  textoSecundario: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  avisoError: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, borderRadius: radius.md, backgroundColor: colors.warningBg },
  avisoTexto: { flex: 1, color: colors.textMuted, fontSize: 11, lineHeight: 16 },
});
