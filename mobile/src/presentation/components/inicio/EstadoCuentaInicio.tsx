// Archivo: mobile/src/presentation/components/inicio/EstadoCuentaInicio.tsx
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import type { ResumenConductor } from '../../../modules/viajes';
import { PanelInicioConductor } from '../../../modules/viajes';
import { colors, fontSize, radius, spacing } from '../../../core/theme/theme';
import { localidadVisible } from '../../../core/utils/localidad';
import { Icono } from '../Icono';

interface Props {
  rolesCargando: boolean;
  rolesError: string | null;
  tieneRoles: boolean;
  esConductor: boolean;
  cargandoResumen: boolean;
  errorResumen: string | null;
  resumen: ResumenConductor | null;
  onReintentarRoles: () => void;
  onReintentarResumen: () => void;
  onVerSolicitudes: () => void;
  onVerMisViajes: () => void;
  onPublicarViaje?: () => void;
}

/** Presenta estados de acceso y el panel inicial según los roles habilitados. */
export function EstadoCuentaInicio({
  rolesCargando,
  rolesError,
  tieneRoles,
  esConductor,
  cargandoResumen,
  errorResumen,
  resumen,
  onReintentarRoles,
  onReintentarResumen,
  onVerSolicitudes,
  onVerMisViajes,
  onPublicarViaje,
}: Props) {
  if (rolesCargando && !tieneRoles) return <CargandoRoles />;
  if (rolesError && !tieneRoles) {
    return <ErrorRoles mensaje={rolesError} onReintentar={onReintentarRoles} />;
  }
  if (esConductor) {
    return (
      <PanelInicioConductor
        cargando={cargandoResumen}
        hayResumenDisponible={resumen !== null}
        error={errorResumen}
        proximoViaje={resumen?.proximoViaje ? {
          origen: localidadVisible(resumen.proximoViaje.origen),
          destino: localidadVisible(resumen.proximoViaje.destino),
          fechaSalida: resumen.proximoViaje.fechaSalida,
        } : null}
        solicitudesPendientes={resumen?.solicitudesPendientes ?? 0}
        solicitudesPendientesCompleto={resumen?.solicitudesPendientesCompleto ?? false}
        onReintentar={onReintentarResumen}
        onVerSolicitudes={onVerSolicitudes}
        onVerMisViajes={onVerMisViajes}
        onPublicarViaje={onPublicarViaje}
      />
    );
  }
  return <SinRol />;
}

function CargandoRoles() {
  return (
    <View
      style={[styles.panel, styles.estado]}
      accessibilityRole="progressbar"
      accessibilityLabel="Cargando los permisos de tu cuenta"
    >
      <ActivityIndicator size="small" color={colors.primaryAction} />
      <Text style={styles.titulo}>Preparando tu cuenta</Text>
      <Text style={styles.descripcion}>
        Estamos comprobando si tenés habilitado el modo pasajero o conductor.
      </Text>
      <View style={styles.lineaSkeleton} />
      <View style={[styles.lineaSkeleton, styles.lineaSkeletonCorta]} />
    </View>
  );
}

function ErrorRoles({ mensaje, onReintentar }: { mensaje: string; onReintentar: () => void }) {
  return (
    <View style={[styles.panel, styles.estado]}>
      <View style={styles.icono}>
        <Icono nombre="alert-circle" tamano={23} color={colors.danger} />
      </View>
      <Text style={styles.titulo}>No pudimos cargar tu cuenta</Text>
      <Text style={styles.descripcion}>{mensaje}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Reintentar cargar los roles de la cuenta"
        onPress={onReintentar}
        style={({ pressed }) => [styles.reintentar, pressed && styles.presionado]}
      >
        <Icono nombre="rotate-cw" tamano={16} color={colors.onPrimary} />
        <Text style={styles.textoReintentar}>Reintentar</Text>
      </Pressable>
    </View>
  );
}

function SinRol() {
  return (
    <View style={styles.panel}>
      <View style={styles.icono}>
        <Icono nombre="user-check" tamano={23} color={colors.primary} />
      </View>
      <Text style={styles.titulo}>Configurá tu cuenta</Text>
      <Text style={styles.descripcion}>
        Entrá en Tus atajos y elegí Conductor para habilitar las funciones de manejo.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginTop: spacing.lg,
  },
  estado: { alignItems: 'flex-start', gap: spacing.sm },
  icono: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  titulo: { fontSize: fontSize.lg, color: colors.ink, fontWeight: '700', marginBottom: spacing.xs },
  descripcion: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 20 },
  lineaSkeleton: { width: '92%', height: 10, borderRadius: radius.pill, backgroundColor: colors.border, opacity: 0.75 },
  lineaSkeletonCorta: { width: '64%' },
  reintentar: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.primaryAction,
  },
  textoReintentar: { color: colors.onPrimary, fontSize: fontSize.sm, fontWeight: '700' },
  presionado: { opacity: 0.75 },
});
