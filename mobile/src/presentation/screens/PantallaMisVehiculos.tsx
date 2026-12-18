// Archivo: mobile/src/presentation/screens/PantallaMisVehiculos.tsx
/** Permite revisar y administrar los vehículos asociados a la cuenta. */
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing } from '../../core/theme/theme';
import { GestionVehiculosConductor } from '../components/GestionVehiculosConductor';
import { Icono } from '../components/Icono';
import { useServiciosVehiculosConductor } from '../hooks/useServiciosVehiculosConductor';

interface Props {
  onVolver: () => void;
  puedeAsociar: boolean;
}

/** Muestra la flota en filas limpias y deja las operaciones dentro del detalle. */
export function MisVehiculosScreen({ onVolver, puedeAsociar }: Props) {
  const servicios = useServiciosVehiculosConductor();

  return (
    <SafeAreaView edges={['top', 'right', 'bottom', 'left']} style={styles.areaSegura}>
      <View style={styles.pantalla}>
        <View style={styles.encabezado}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Volver"
            hitSlop={8}
            onPress={onVolver}
            style={({ pressed }) => [styles.volver, pressed && styles.volverPresionado]}
          >
            <Icono nombre="arrow-left" tamano={22} color={colors.ink} />
          </Pressable>
          <View style={styles.encabezadoTextos}>
            <Text style={styles.titulo} accessibilityRole="header">Vehículos</Text>
            <Text style={styles.subtitulo}>Elegí con cuál publicar tus viajes.</Text>
          </View>
        </View>

        <View style={styles.separadorGrueso} />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.contenidoLista}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <GestionVehiculosConductor
            servicios={servicios}
            puedeAsociar={puedeAsociar}
            disenoLista
          />
        </ScrollView>

        <View style={styles.pie}>
          <Text style={styles.nota}>
            Los pasajeros ven la marca, el modelo, el color y la patente del vehículo que elijas.
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Listo"
            onPress={onVolver}
            style={({ pressed }) => [styles.botonListo, pressed && styles.botonListoPresionado]}
          >
            <Text style={styles.textoBotonListo}>Listo</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  areaSegura: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  pantalla: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  encabezado: {
    minHeight: 76,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingBottom: spacing.sm,
  },
  volver: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  volverPresionado: {
    opacity: 0.58,
  },
  encabezadoTextos: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  titulo: {
    color: '#111B3A',
    fontSize: 29,
    lineHeight: 35,
    fontWeight: '700',
    letterSpacing: -0.8,
  },
  subtitulo: {
    color: '#5B6478',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
  },
  separadorGrueso: {
    height: 8,
    marginHorizontal: -spacing.md,
    backgroundColor: '#F6F7FB',
  },
  scroll: {
    flex: 1,
  },
  contenidoLista: {
    paddingTop: spacing.xs,
    paddingBottom: spacing.md,
  },
  pie: {
    gap: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
    backgroundColor: '#FFFFFF',
  },
  nota: {
    color: '#5B6478',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '400',
  },
  botonListo: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: 8,
    backgroundColor: '#B45309',
  },
  botonListoPresionado: {
    opacity: 0.86,
  },
  textoBotonListo: {
    color: '#FFFFFF',
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
  },
});
