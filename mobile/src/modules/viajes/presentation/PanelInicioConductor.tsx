// Archivo: mobile/src/modules/viajes/presentation/PanelInicioConductor.tsx
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../../../core/theme/theme';
import { formatearDuracion, formatearFechaHoraRuta } from '../../../core/utils/formato';
import { BotonAccion } from '../../../presentation/components/BotonAccion';
import { Icono } from '../../../presentation/components/Icono';
import { PanelSuperficie } from '../../../presentation/components/PanelSuperficie';
import type { ViajeProximoConductor } from '../domain/ResumenConductor';

export interface PanelInicioConductorProps {
  cargando: boolean;
  hayResumenDisponible: boolean;
  proximoViaje: ViajeProximoConductor | null;
  solicitudesPendientes: number;
  solicitudesPendientesCompleto?: boolean;
  error?: string | null;
  onReintentar?: () => void;
  onVerSolicitudes?: () => void;
  onVerMisViajes?: () => void;
  onPublicarViaje?: () => void;
}

/** Prioriza las tareas operativas: responder solicitudes y preparar la próxima salida. */
export function PanelInicioConductor({
  cargando,
  hayResumenDisponible,
  proximoViaje,
  solicitudesPendientes,
  solicitudesPendientesCompleto = true,
  error = null,
  onReintentar,
  onVerSolicitudes,
  onVerMisViajes,
  onPublicarViaje,
}: PanelInicioConductorProps) {
  const [cuentaRegresiva, setCuentaRegresiva] = useState<string | null>(null);

  useEffect(() => {
    const actualizar = () => {
      if (!proximoViaje?.fechaSalida) {
        setCuentaRegresiva(null);
        return;
      }
      const salida = new Date(proximoViaje.fechaSalida).getTime();
      if (!Number.isFinite(salida)) {
        setCuentaRegresiva(null);
        return;
      }
      const minutos = Math.ceil((salida - Date.now()) / 60000);
      setCuentaRegresiva(minutos > 0
        ? `Faltan ${formatearDuracion(minutos)}`
        : minutos === 0 ? 'Sale ahora' : 'La salida ya comenzó');
    };
    actualizar();
    const intervalo = setInterval(actualizar, 60000);
    return () => clearInterval(intervalo);
  }, [proximoViaje?.fechaSalida]);

  const errorInicial = Boolean(error && !hayResumenDisponible);
  const resumenDesactualizado = Boolean(error && hayResumenDisponible);
  const puedeMostrarTotalSolicitudes = hayResumenDisponible && solicitudesPendientesCompleto;
  const ayudaSolicitudes = !hayResumenDisponible
    ? cargando ? 'Consultando solicitudes…' : error ? 'No pudimos consultar este dato.' : 'Todavía no hay datos disponibles.'
    : !solicitudesPendientesCompleto
      ? 'El total de solicitudes todavía no está disponible.'
      : resumenDesactualizado
        ? solicitudesPendientes > 0
          ? 'Último dato: hay pasajeros esperando respuesta.'
          : 'Último dato: no había reservas pendientes.'
        : solicitudesPendientes > 0
          ? 'Tenés pasajeros esperando tu respuesta.'
          : 'No hay reservas por responder.';

  return (
    <PanelSuperficie style={styles.panel}>
      <View style={styles.encabezado}>
        <View style={styles.iconoCabecera}>
          <Icono nombre="car-front" tamano={21} color={colors.primaryDark} />
        </View>
        <View style={styles.encabezadoTexto}>
          <Text style={styles.eyebrow}>TU JORNADA</Text>
          <Text accessibilityRole="header" style={styles.titulo}>Centro de operaciones</Text>
          <Text style={styles.subtitulo}>Atendé reservas y prepará tus próximos recorridos.</Text>
        </View>
      </View>

      {onPublicarViaje ? (
        <Pressable
          testID="driver-home-publish-trip"
          accessibilityRole="button"
          accessibilityLabel="Publicar un viaje"
          accessibilityHint="Abre el formulario para ofrecer lugares en un nuevo recorrido."
          onPress={onPublicarViaje}
          style={({ pressed }) => [
            styles.accionPublicar,
            pressed && styles.accionPublicarPresionada,
          ]}
        >
          <Icono nombre="plus-circle" tamano={19} color={colors.onPrimary} />
          <Text style={styles.accionPublicarTexto}>Publicar un viaje</Text>
          <Icono nombre="arrow-right" tamano={18} color={colors.onPrimary} />
        </Pressable>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Revisar solicitudes"
        accessibilityHint="Abre las solicitudes de reserva que recibiste."
        disabled={!onVerSolicitudes}
        onPress={onVerSolicitudes}
        style={({ pressed }) => [
          styles.solicitudes,
          puedeMostrarTotalSolicitudes && solicitudesPendientes > 0 && styles.solicitudesConPendientes,
          pressed && styles.solicitudesPresionadas,
          !onVerSolicitudes && styles.accionDeshabilitada,
        ]}
      >
        <View style={styles.solicitudesIcono}>
          <Icono
            nombre="inbox"
            tamano={20}
            color={puedeMostrarTotalSolicitudes && solicitudesPendientes > 0 ? colors.primaryAction : colors.textMuted}
          />
        </View>
        <View style={styles.solicitudesDato}>
          <Text style={[
            styles.solicitudesNumero,
            puedeMostrarTotalSolicitudes && solicitudesPendientes > 0 && styles.solicitudesNumeroPendiente,
          ]}>
            {puedeMostrarTotalSolicitudes ? solicitudesPendientes : '—'}
          </Text>
          <Text style={styles.solicitudesEtiqueta}>Solicitudes por responder</Text>
          <Text style={styles.solicitudesAyuda}>{ayudaSolicitudes}</Text>
        </View>
        <View style={[
          styles.solicitudesAccion,
          puedeMostrarTotalSolicitudes && solicitudesPendientes > 0 && styles.solicitudesAccionPendientes,
        ]}>
          <Text style={[
            styles.solicitudesAccionTexto,
            puedeMostrarTotalSolicitudes && solicitudesPendientes > 0 && styles.solicitudesAccionTextoPendientes,
          ]}>Revisar</Text>
          <Icono
            nombre="chevron-right"
            tamano={16}
            color={puedeMostrarTotalSolicitudes && solicitudesPendientes > 0 ? colors.onPrimary : colors.primaryDark}
          />
        </View>
      </Pressable>

      <View style={styles.proximoViaje}>
        <View style={styles.filaEtiqueta}>
          <Icono nombre="calendar" tamano={15} color={colors.primaryDark} />
          <Text style={styles.etiqueta}>PRÓXIMA SALIDA</Text>
        </View>
        {errorInicial ? (
          <View style={styles.errorResumen} accessibilityRole="alert">
            <Text style={styles.textoSecundario}>{error}</Text>
            {onReintentar ? <BotonAccion label="Reintentar" variante="texto" compacto onPress={onReintentar} /> : null}
          </View>
        ) : cargando && !hayResumenDisponible ? (
          <View accessibilityRole="progressbar" accessibilityLabel="Buscando tu próxima salida" style={styles.cargando}>
            <View style={styles.skeletonRuta} />
            <View style={styles.skeletonFecha} />
          </View>
        ) : proximoViaje ? (
          <>
            <Text numberOfLines={2} style={styles.ruta}>{proximoViaje.origen} → {proximoViaje.destino}</Text>
            <View style={styles.metaProximoViaje}>
              <Text style={styles.fecha}>{formatearFechaHoraRuta(proximoViaje.fechaSalida)}</Text>
              {cuentaRegresiva ? (
                <View style={styles.cuentaRegresivaChip}>
                  <Icono nombre="clock" tamano={13} color={colors.primaryDark} />
                  <Text style={styles.cuentaRegresivaTexto}>{cuentaRegresiva}</Text>
                </View>
              ) : null}
            </View>
          </>
        ) : hayResumenDisponible ? (
          <View style={styles.sinViaje}>
            <Text style={styles.sinViajeTitulo}>No tenés una salida próxima</Text>
            <Text style={styles.textoSecundario}>Consultá tus recorridos publicados o prepará uno nuevo.</Text>
          </View>
        ) : (
          <View style={styles.sinViaje}>
            <Text style={styles.sinViajeTitulo}>No pudimos cargar tus recorridos</Text>
            <Text style={styles.textoSecundario}>
              {error ? 'Volvé a consultar cuando tengas conexión.' : 'Consultaremos tus viajes al volver a Inicio.'}
            </Text>
          </View>
        )}
        {onVerMisViajes ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ver mis viajes"
            onPress={onVerMisViajes}
            style={({ pressed }) => [styles.accionViajes, pressed && styles.accionViajesPresionada]}
          >
            <Text style={styles.accionViajesTexto}>Ver mis viajes</Text>
            <Icono nombre="arrow-right" tamano={17} color={colors.primaryDark} />
          </Pressable>
        ) : null}
      </View>

      {resumenDesactualizado ? (
        <View style={styles.avisoDesactualizado} accessibilityRole="alert" accessibilityLiveRegion="polite">
          <Icono nombre="alert-circle" tamano={18} color={colors.warning} />
          <View style={styles.avisoDesactualizadoTextos}>
            <Text style={styles.avisoDesactualizadoTitulo}>No pudimos actualizar el resumen</Text>
            <Text style={styles.avisoDesactualizadoDetalle}>Te mostramos la última información disponible.</Text>
          </View>
          {onReintentar ? <BotonAccion label="Reintentar" variante="texto" compacto onPress={onReintentar} /> : null}
        </View>
      ) : null}

      {hayResumenDisponible && !solicitudesPendientesCompleto ? (
        <View style={styles.avisoSolicitudesParciales} accessibilityRole="alert">
          <Icono nombre="alert-circle" tamano={18} color={colors.warning} />
          <View style={styles.avisoDesactualizadoTextos}>
            <Text style={styles.avisoDesactualizadoTitulo}>No pudimos consultar todas las solicitudes</Text>
            <Text style={styles.avisoDesactualizadoDetalle}>El total puede estar incompleto.</Text>
          </View>
          {onReintentar ? <BotonAccion label="Reintentar" variante="texto" compacto onPress={onReintentar} /> : null}
        </View>
      ) : null}
    </PanelSuperficie>
  );
}

const styles = StyleSheet.create({
  panel: { marginTop: spacing.lg, gap: spacing.md },
  accionPublicar: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.primaryAction,
  },
  accionPublicarPresionada: { opacity: 0.82, transform: [{ scale: 0.99 }] },
  accionPublicarTexto: { color: colors.onPrimary, fontSize: fontSize.sm, fontWeight: '800', flex: 1 },
  encabezado: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  iconoCabecera: { width: 42, height: 42, borderRadius: 13, backgroundColor: colors.primarySoftSurface, alignItems: 'center', justifyContent: 'center' },
  encabezadoTexto: { flex: 1, minWidth: 0, gap: 1 },
  eyebrow: { color: colors.textMuted, fontSize: 11, lineHeight: 14, letterSpacing: 0.8, fontWeight: '800' },
  titulo: { color: colors.ink, fontSize: fontSize.lg, lineHeight: 24, fontWeight: '800' },
  subtitulo: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 19, marginTop: 1 },
  solicitudes: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  solicitudesConPendientes: { borderColor: colors.primarySoftBorder, backgroundColor: colors.primarySoftSurface },
  solicitudesPresionadas: { opacity: 0.78 },
  accionDeshabilitada: { opacity: 0.65 },
  solicitudesIcono: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  solicitudesDato: { flex: 1, minWidth: 0, gap: 2 },
  solicitudesNumero: { color: colors.ink, fontSize: 22, lineHeight: 26, fontWeight: '800', fontVariant: ['tabular-nums'] },
  solicitudesNumeroPendiente: { color: colors.primaryDark },
  solicitudesEtiqueta: { color: colors.ink, fontSize: 12, lineHeight: 16, fontWeight: '800' },
  solicitudesAyuda: { color: colors.textMuted, fontSize: 11, lineHeight: 15 },
  solicitudesAccion: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: spacing.sm, borderRadius: radius.pill, backgroundColor: colors.primarySoft },
  solicitudesAccionPendientes: { backgroundColor: colors.primaryAction },
  solicitudesAccionTexto: { color: colors.primaryDark, fontSize: 12, fontWeight: '800' },
  solicitudesAccionTextoPendientes: { color: colors.onPrimary },
  proximoViaje: { backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, borderLeftWidth: 3, borderLeftColor: colors.primaryAction, padding: spacing.md, gap: spacing.sm },
  filaEtiqueta: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  etiqueta: { color: colors.textMuted, fontSize: 11, lineHeight: 14, letterSpacing: 0.7, fontWeight: '800' },
  ruta: { color: colors.ink, fontSize: fontSize.lg, lineHeight: 25, fontWeight: '800' },
  metaProximoViaje: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs },
  fecha: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 19, flexShrink: 1 },
  cuentaRegresivaChip: { minHeight: 27, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.primarySoft },
  cuentaRegresivaTexto: { color: colors.primaryDark, fontSize: 11, lineHeight: 15, fontWeight: '800' },
  cargando: { minHeight: 58, justifyContent: 'center', gap: spacing.sm },
  skeletonRuta: { width: '84%', height: 18, borderRadius: radius.sm, backgroundColor: colors.primarySoftBorder, opacity: 0.55 },
  skeletonFecha: { width: '58%', height: 13, borderRadius: radius.sm, backgroundColor: colors.primarySoftBorder, opacity: 0.45 },
  sinViaje: { gap: 3 },
  sinViajeTitulo: { color: colors.ink, fontSize: fontSize.sm, fontWeight: '700' },
  textoSecundario: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 19 },
  errorResumen: { gap: spacing.xs },
  accionViajes: { minHeight: 40, marginTop: spacing.xs, paddingHorizontal: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.primarySoftBorder, backgroundColor: colors.surface, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  accionViajesPresionada: { opacity: 0.72 },
  accionViajesTexto: { color: colors.primaryDark, fontSize: fontSize.sm, fontWeight: '800' },
  avisoSolicitudesParciales: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.warningBg, backgroundColor: colors.warningBg },
  avisoDesactualizado: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.warningBg, backgroundColor: colors.warningBg },
  avisoDesactualizadoTextos: { flex: 1, minWidth: 0, gap: 2 },
  avisoDesactualizadoTitulo: { color: colors.warning, fontSize: 11, lineHeight: 15, fontWeight: '800' },
  avisoDesactualizadoDetalle: { color: colors.textMuted, fontSize: 11, lineHeight: 15 },
});
