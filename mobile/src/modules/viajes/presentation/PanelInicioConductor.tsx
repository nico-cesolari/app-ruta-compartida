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
  const hayPendientes = puedeMostrarEstadoSolicitudes && totalPendientes > 0;
  const textoSolicitudes = puedeMostrarEstadoSolicitudes
    ? totalPendientes > 0
      ? t('home.driverRequestsWaiting')
      : t('home.driverRequestsEmpty')
    : cargando && !hayResumenDisponible
      ? t('home.driverRequestsCardLoading')
      : t('home.driverRequestsCardUnavailable');

  const aviso = error
    ? hayResumenDisponible ? 'Te mostramos el último resumen disponible.' : error
    : hayResumenDisponible && !solicitudesPendientesCompleto
      ? 'No pudimos consultar todas las solicitudes; el total puede estar incompleto.'
      : null;

  return (
    <View style={styles.panel}>
      <View style={styles.acciones}>
        <Pressable
          testID="driver-home-publish"
          accessibilityRole="button"
          accessibilityLabel={`${t('home.publishTrip')}. ${t('home.driverPublishSubtitle')}`}
          accessibilityHint="Abre el formulario para ofrecer un viaje."
          onPress={() => onPublicarViaje?.()}
          style={({ pressed }) => [styles.publicar, pressed && styles.presionada]}
        >
          {/* El recorte va adentro para no perder la sombra en iOS. */}
          <View style={styles.decoracion} pointerEvents="none">
            <View style={styles.aro} />
          </View>
          <View style={styles.textos}>
            <Text style={styles.tituloPublicar} numberOfLines={2}>
              {t('home.publishTrip')}
            </Text>
            <Text style={styles.subtituloPublicar} numberOfLines={2}>
              {t('home.driverPublishSubtitle')}
            </Text>
          </View>
          <View testID="driver-home-publish-plus-circle" style={styles.circuloMas}>
            <Icono nombre="plus" tamano={28} color={colors.primaryAction} />
          </View>
        </Pressable>

        <Pressable
          testID="driver-home-requests"
          accessibilityRole="button"
          accessibilityLabel={`${t('home.driverRequestsCardTitle')}. ${hayPendientes ? `${totalPendientes}. ` : ''}${textoSolicitudes}`}
          accessibilityHint="Abre las solicitudes recibidas para que puedas responderlas."
          onPress={() => onVerSolicitudes?.()}
          style={({ pressed }) => [styles.solicitudes, pressed && styles.presionada]}
        >
          <View testID="driver-home-requests-icon" style={styles.icono}>
            <Icono nombre="inbox" tamano={22} color={colors.primaryDark} />
          </View>
          <View style={styles.textos}>
            <Text style={styles.titulo} numberOfLines={1}>
              {t('home.driverRequestsCardTitle')}
            </Text>
            <Text style={[styles.subtitulo, hayPendientes && styles.subtituloPendiente]} numberOfLines={2}>
              {textoSolicitudes}
            </Text>
          </View>
          {hayPendientes ? (
            <View style={styles.contador}>
              <Text style={styles.total}>{totalPendientes > 99 ? '99+' : totalPendientes}</Text>
            </View>
          ) : null}
          <Icono nombre="chevron-right" tamano={20} color={colors.textMuted} />
        </Pressable>
      </View>

      {cargando && !hayResumenDisponible ? (
        <View style={styles.estadoCarga} accessibilityRole="progressbar">
          <ActivityIndicator size="small" color={colors.primaryAction} />
          <Text style={styles.textoCarga}>{t('home.driverRequestsCardLoading')}</Text>
        </View>
      ) : null}

      {aviso ? (
        <View style={styles.aviso} accessibilityRole="alert">
          <Icono nombre="alert-circle" tamano={17} color={colors.warning} />
          <Text style={styles.avisoTexto}>{aviso}</Text>
          {onReintentar ? <BotonAccion label="Reintentar" variante="texto" compacto onPress={onReintentar} /> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { marginTop: spacing.md, gap: spacing.md },
  acciones: { gap: spacing.sm },
  publicar: {
    minHeight: 108, flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    padding: spacing.md, borderRadius: 22, backgroundColor: colors.primaryAction,
    ...shadow.card,
  },
  decoracion: { ...StyleSheet.absoluteFill, borderRadius: 22, overflow: 'hidden' },
  aro: {
    position: 'absolute', width: 180, height: 180, borderRadius: 90, right: -55, top: -36,
    borderWidth: 26, borderColor: 'rgba(255,255,255,0.10)',
  },
  circuloMas: {
    width: 56, height: 56, alignItems: 'center', justifyContent: 'center',
    borderRadius: radius.pill, backgroundColor: colors.surface,
  },
  tituloPublicar: {
    color: colors.onPrimary, fontSize: 21, lineHeight: 26, fontWeight: '800', letterSpacing: -0.4,
  },
  subtituloPublicar: { color: colors.onPrimary, fontSize: 14, lineHeight: 19, fontWeight: '500' },
  solicitudes: {
    minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: spacing.sm,
    padding: spacing.md, borderRadius: 22, backgroundColor: colors.surface,
    ...shadow.card,
  },
  presionada: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  icono: {
    width: 44, height: 44, alignItems: 'center', justifyContent: 'center',
    borderRadius: radius.md, backgroundColor: colors.primarySoft,
  },
  contador: {
    minWidth: 36, height: 36, paddingHorizontal: spacing.xs, borderRadius: radius.pill,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primaryAction,
  },
  total: { color: colors.onPrimary, fontSize: 17, fontWeight: '800', fontVariant: ['tabular-nums'] },
  textos: { flex: 1, minWidth: 0, gap: 3 },
  titulo: { color: colors.ink, fontSize: 16, lineHeight: 21, fontWeight: '800', letterSpacing: -0.3 },
  subtitulo: { color: colors.textMuted, fontSize: 13, lineHeight: 17, fontWeight: '600' },
  subtituloPendiente: { color: colors.primaryDark },
  estadoCarga: { minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.xs },
  textoCarga: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  aviso: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.xs, padding: spacing.sm,
    borderRadius: radius.md, backgroundColor: colors.warningBg,
  },
  avisoTexto: { flex: 1, color: colors.textMuted, fontSize: 12, lineHeight: 16 },
});