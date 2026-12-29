// Archivo: mobile/src/presentation/screens/PantallaMisVehiculos.tsx
/** Permite revisar y administrar los vehículos asociados a la cuenta. */
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing } from '../../core/theme/theme';
import { BotonVolver } from '../components/BotonVolver';
import type { VehiculoConductorDto } from '../../data/datasources/ViajesApi';
import { GestionVehiculosConductor } from '../components/GestionVehiculosConductor';
import { useServiciosVehiculosConductor } from '../hooks/useServiciosVehiculosConductor';

interface Props {
  onVolver: () => void;
  puedeAsociar: boolean;
  modoSeleccion?: boolean;
  onSeleccionarVehiculo?: (vehiculo: VehiculoConductorDto) => void;
  onFlotaCambiada?: (vehiculo?: VehiculoConductorDto) => void;
}

/** Presenta la flota y permite administrar los vehículos registrados. */
export function MisVehiculosScreen({ onVolver, puedeAsociar, modoSeleccion = false, onSeleccionarVehiculo, onFlotaCambiada }: Props) {
  const servicios = useServiciosVehiculosConductor();

  return (
    <SafeAreaView
      edges={['top', 'right', 'left']}
      style={styles.areaSegura}
    >
      <View style={styles.pantalla}>
        <View style={styles.encabezado}>
          <BotonVolver onPress={onVolver} />

          <View style={styles.encabezadoTextos}>
            <Text style={styles.titulo} accessibilityRole="header">
              Mis vehículos
            </Text>

            <Text style={styles.subtitulo}>
              {modoSeleccion ? 'Elegí el vehículo con el que vas a viajar.' : 'Administración de tus vehículos.'}
            </Text>
          </View>
        </View>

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
            modoSeleccion={modoSeleccion}
            onSeleccionarVehiculo={onSeleccionarVehiculo}
            onFlotaCambiada={onFlotaCambiada}
          />
        </ScrollView>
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
    minHeight: 88,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E8EAF1',
  },
  encabezadoTextos: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  titulo: {
    color: colors.ink,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800',
    letterSpacing: -0.7,
  },
  subtitulo: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400',
  },
  scroll: {
    flex: 1,
  },
  contenidoLista: {
    width: '100%',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
  },
});