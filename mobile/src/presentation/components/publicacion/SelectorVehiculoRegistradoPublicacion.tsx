// Archivo: mobile/src/presentation/components/publicacion/SelectorVehiculoRegistradoPublicacion.tsx
/** Resume el vehículo elegido y permite abrir Mis vehículos para cambiarlo. */
import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import type { VehiculoConductorDto } from '../../../data/datasources/ViajesApi';
import { Icono } from '../Icono';
import { IconoVehiculo } from '../IconoVehiculo';

interface Props {
  seleccionado: VehiculoConductorDto | null;
  onAbrirSelector: () => void;
  error?: string | null;
  reintentando?: boolean;
  onReintentar?: () => void;
  deshabilitado?: boolean;
}

export function SelectorVehiculoRegistradoPublicacion({
  seleccionado,
  onAbrirSelector,
  error,
  reintentando = false,
  onReintentar,
  deshabilitado = false,
}: Props) {
  return (
    <View style={styles.contenedor}>
      <Text style={styles.titulo}>Elegí el vehículo con el que viajás</Text>
      {seleccionado ? (
        <View style={styles.vehiculo}>
          <View style={styles.miniatura}>
            {seleccionado.foto_vehiculo ? (
              <Image source={{ uri: seleccionado.foto_vehiculo }} style={styles.foto} resizeMode="cover" />
            ) : (
              <IconoVehiculo tipo={seleccionado.tipo_vehiculo} tamano={28} color={colors.primaryDark} />
            )}
          </View>
          <View style={styles.datos}>
            <Text style={styles.nombre} numberOfLines={1}>{seleccionado.marca_modelo}</Text>
            <Text style={styles.detalle}>{seleccionado.patente}</Text>
          </View>
          <Icono nombre="check-circle" tamano={19} color={colors.primaryDark} />
        </View>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={seleccionado ? 'Cambiar vehículo' : 'Seleccionar vehículo'}
        disabled={deshabilitado}
        onPress={onAbrirSelector}
        style={({ pressed }) => [styles.boton, deshabilitado && styles.deshabilitado, pressed && !deshabilitado && styles.presionado]}
      >
        <Icono nombre="car-front" tamano={17} color={colors.onPrimary} />
        <Text style={styles.botonTexto}>{seleccionado ? 'Cambiar vehículo' : 'Seleccionar vehículo'}</Text>
      </Pressable>
      {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
      {error && onReintentar ? (
        <Pressable accessibilityRole="button" disabled={reintentando} onPress={onReintentar} style={styles.reintentar}>
          <Text style={styles.reintentarTexto}>{reintentando ? 'Actualizando…' : 'Reintentar'}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { gap: spacing.sm, marginBottom: spacing.md },
  titulo: { color: colors.ink, fontSize: 16, lineHeight: 21, fontWeight: '800' },
  vehiculo: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  miniatura: { width: 52, height: 48, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.neutralSoftBg, overflow: 'hidden' },
  foto: { width: '100%', height: '100%' },
  datos: { flex: 1, minWidth: 0, gap: 3 },
  nombre: { color: colors.ink, fontSize: 14, lineHeight: 19, fontWeight: '800' },
  detalle: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  boton: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.primaryAction },
  botonTexto: { color: colors.onPrimary, fontSize: 14, fontWeight: '800' },
  deshabilitado: { opacity: 0.55 },
  presionado: { opacity: 0.82 },
  error: { color: colors.danger, fontSize: 12, lineHeight: 17, fontWeight: '600' },
  reintentar: { alignSelf: 'flex-start', paddingVertical: spacing.xs },
  reintentarTexto: { color: colors.primaryDark, fontSize: 12, fontWeight: '800' },
});
