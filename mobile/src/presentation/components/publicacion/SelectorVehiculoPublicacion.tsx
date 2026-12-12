// Archivo: mobile/src/presentation/components/publicacion/SelectorVehiculoPublicacion.tsx
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { TipoVehiculo } from '../../../data/datasources/ViajesApi';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import { ModeloVehiculo2D } from '../ModeloVehiculo2D';
import { Icono } from '../Icono';

const VEHICULOS: { valor: TipoVehiculo; etiqueta: string; detalle: string }[] = [
  { valor: 'auto', etiqueta: 'Auto', detalle: 'Sedán o compacto' },
  { valor: 'colectivo', etiqueta: 'Colectivo', detalle: 'Bus o micro' },
  { valor: 'trafic', etiqueta: 'Trafic', detalle: 'Van o combi' },
];

interface Props {
  seleccionado: TipoVehiculo;
  onSeleccionar: (tipo: TipoVehiculo) => void;
  deshabilitado?: boolean;
}

/** Selección visual del vehículo que se mostrará en el mapa del viaje. */
export function SelectorVehiculoPublicacion({ seleccionado, onSeleccionar, deshabilitado = false }: Props) {
  return (
    <View>
      <Text style={styles.etiqueta}>Tipo de vehículo</Text>
      <Text style={styles.ayuda}>Elegí la categoría que corresponde al vehículo que asociás a tu cuenta.</Text>
      <View style={styles.opciones} accessibilityRole="radiogroup" accessibilityLabel="Tipo de vehículo">
        {VEHICULOS.map(opcion => {
          const activo = seleccionado === opcion.valor;
          return (
            <Pressable
              key={opcion.valor}
              accessibilityRole="radio"
              accessibilityLabel={`Seleccionar vehículo: ${opcion.etiqueta}, ${opcion.detalle}`}
              accessibilityHint={activo ? 'Tipo de vehículo seleccionado.' : 'Seleccioná este tipo para actualizar la distribución de asientos.'}
              accessibilityState={{ selected: activo, disabled: deshabilitado }}
              disabled={deshabilitado}
              hitSlop={5}
              onPress={() => onSeleccionar(opcion.valor)}
              style={({ pressed }) => [
                styles.opcion,
                activo && styles.opcionActiva,
                deshabilitado && styles.deshabilitado,
                pressed && styles.opcionPresionada,
              ]}
            >
              <View style={styles.ilustracion}>
                <ModeloVehiculo2D tipo={opcion.valor} tamano={62} color={activo ? colors.primary : colors.textMuted} />
              </View>
              <Text style={[styles.titulo, activo && styles.tituloActivo]}>{opcion.etiqueta}</Text>
              <Text style={styles.detalle}>{opcion.detalle}</Text>
              {activo ? (
                <View style={styles.marcaSeleccion}>
                  <Icono nombre="check" color={colors.onPrimary} tamano={12} />
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  etiqueta: { color: colors.ink, fontWeight: '700', fontSize: 13, marginBottom: spacing.xs, marginTop: spacing.xs },
  ayuda: { color: colors.textMuted, fontSize: 12, lineHeight: 18, marginBottom: spacing.md },
  opciones: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  opcion: { flex: 1, minWidth: 0, minHeight: 152, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xs, paddingVertical: spacing.sm, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, position: 'relative' },
  opcionActiva: { backgroundColor: colors.primarySoft, borderColor: colors.primary, borderWidth: 1.5 },
  opcionPresionada: { opacity: 0.82, transform: [{ scale: 0.985 }] },
  deshabilitado: { opacity: 0.55 },
  ilustracion: { width: '100%', height: 68, alignItems: 'center', justifyContent: 'center' },
  titulo: { color: colors.ink, fontSize: 13, fontWeight: '700', textAlign: 'center', marginTop: 3 },
  tituloActivo: { color: colors.primaryDark },
  detalle: { color: colors.textMuted, fontSize: 11, lineHeight: 14, textAlign: 'center', marginTop: 3 },
  marcaSeleccion: { position: 'absolute', top: 7, right: 7, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary },
});
