// Archivo: mobile/src/presentation/components/publicacion/SelectorVehiculoRegistradoPublicacion.tsx
/** Selecciona cuál de los vehículos propios se utilizará en el viaje. */
import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import type { VehiculoConductorDto } from '../../../data/datasources/ViajesApi';
import { Icono } from '../Icono';
import { IconoVehiculo } from '../IconoVehiculo';
import { vehiculoDisponibleParaPublicar } from '../../utils/ResolverVehiculoSeleccionado';

interface Props {
  vehiculos: VehiculoConductorDto[];
  seleccionadoId: string | null;
  onSeleccionar: (id: string) => void;
  deshabilitado?: boolean;
  error?: string;
}

export function SelectorVehiculoRegistradoPublicacion({
  vehiculos,
  seleccionadoId,
  onSeleccionar,
  deshabilitado = false,
  error,
}: Props) {
  const activos = vehiculos.filter(vehiculo => vehiculo.estado === 'activo');
  return (
    <View style={styles.contenedor}>
      <Text style={styles.titulo}>¿Con cuál de tus vehículos vas a viajar?</Text>
      <Text style={styles.ayuda}>Elegí la unidad que vas a utilizar en esta publicación. Ningún vehículo queda predeterminado.</Text>
      <ScrollView
        testID="selector-vehiculos-disponibles"
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.opciones}
        accessibilityRole="radiogroup"
        accessibilityLabel="Vehículos disponibles para publicar"
      >
        {activos.map(vehiculo => {
          const disponible = vehiculoDisponibleParaPublicar(vehiculo);
          const seleccionado = disponible && seleccionadoId === vehiculo.id;
          return (
            <Pressable
              key={vehiculo.id}
              accessibilityRole="radio"
              accessibilityLabel={`${vehiculo.marca_modelo}${vehiculo.version?.trim() ? `, versión ${vehiculo.version.trim()}` : ''}, patente ${vehiculo.patente}${disponible ? '' : ', patente pendiente de verificación, no disponible para publicar'}`}
              accessibilityState={{ selected: seleccionado, disabled: deshabilitado || !disponible }}
              onPress={() => onSeleccionar(vehiculo.id)}
              disabled={deshabilitado || !disponible}
              style={({ pressed }) => [
                styles.tarjeta,
                seleccionado && styles.tarjetaActiva,
                !disponible && styles.tarjetaNoDisponible,
                pressed && styles.tarjetaPresionada,
              ]}
            >
              {vehiculo.foto_vehiculo ? (
                <Image source={{ uri: vehiculo.foto_vehiculo }} style={styles.foto} />
              ) : (
                <View style={styles.fotoRespaldo}>
                  <IconoVehiculo tipo={vehiculo.tipo_vehiculo} tamano={25} color={colors.primaryDark} />
                </View>
              )}
              <View style={styles.datos}>
                <View style={styles.filaTitulo}>
                  <Text style={[styles.nombre, seleccionado && styles.nombreActivo]} numberOfLines={1}>
                    {vehiculo.marca_modelo}
                  </Text>
                  {seleccionado ? <Icono nombre="check-circle" tamano={17} color={colors.primary} /> : null}
                </View>
                <Text style={styles.patente}>{vehiculo.patente}</Text>
                <Text style={styles.meta}>
                  {vehiculo.tipo_vehiculo === 'auto'
                    ? 'Auto'
                    : vehiculo.tipo_vehiculo === 'colectivo'
                      ? 'Colectivo'
                      : vehiculo.tipo_vehiculo === 'camion'
                        ? 'Camión'
                        : 'Trafic / van'}
                  {' · '}{vehiculo.anio} · {vehiculo.color || 'Color no indicado'}
                </Text>
                {vehiculo.version?.trim() ? (
                  <Text style={styles.meta} numberOfLines={1}>Versión · {vehiculo.version.trim()}</Text>
                ) : null}
                {!disponible ? (
                  <Text style={styles.patentePendiente}>
                    Patente pendiente de verificación · No habilitado para publicar
                  </Text>
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
      {!seleccionadoId && activos.some(vehiculoDisponibleParaPublicar) ? (
        <Text style={styles.seleccionPendiente}>Elegí un vehículo para continuar con la publicación.</Text>
      ) : null}
      {error ? <Text style={styles.errorSeleccion}>{error}</Text> : null}
      {activos.length === 0 ? (
        <Text style={styles.estadoVacio}>
          No tenés vehículos activos. Agregá uno desde Tus atajos → Mis vehículos para poder publicar.
        </Text>
      ) : !activos.some(vehiculoDisponibleParaPublicar) ? (
        <Text style={styles.estadoVacio}>
          Tus vehículos activos todavía no están habilitados. Verificá la patente para poder publicar.
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { marginBottom: spacing.md },
  titulo: { color: colors.ink, fontSize: 13, fontWeight: '800', marginBottom: 4 },
  ayuda: { color: colors.textMuted, fontSize: 11, lineHeight: 16, marginBottom: spacing.sm },
  seleccionPendiente: { color: colors.textMuted, fontSize: 12, lineHeight: 17, marginTop: spacing.xs },
  errorSeleccion: { color: colors.danger, fontSize: 12, lineHeight: 17, marginTop: spacing.xs, fontWeight: '700' },
  estadoVacio: { color: colors.textMuted, fontSize: 12, lineHeight: 18, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.neutralSoftBg },
  opciones: { gap: spacing.sm, paddingRight: spacing.sm, paddingBottom: spacing.xs },
  tarjeta: {
    width: 230,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  tarjetaActiva: { borderWidth: 1.5, borderColor: colors.primary, backgroundColor: colors.primarySoft },
  tarjetaNoDisponible: { backgroundColor: colors.background, borderColor: colors.border, opacity: 0.78 },
  tarjetaPresionada: { opacity: 0.82 },
  foto: { width: 66, height: 62, borderRadius: radius.sm, backgroundColor: colors.background },
  fotoRespaldo: { width: 66, height: 62, borderRadius: radius.sm, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' },
  datos: { flex: 1, minWidth: 0, gap: 2 },
  filaTitulo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  nombre: { flex: 1, color: colors.ink, fontSize: 12, fontWeight: '800' },
  nombreActivo: { color: colors.primaryDark },
  patente: { color: colors.ink, fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  meta: { color: colors.textMuted, fontSize: 11 },
  patentePendiente: { color: colors.warning, fontSize: 11, lineHeight: 15, fontWeight: '700', marginTop: 3 },
});
