// Archivo: mobile/src/presentation/screens/PantallaMisVehiculos.tsx
/** Pantalla independiente para registrar y administrar la flota del conductor. */
import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { spacing } from '../../core/theme/theme';
import { Encabezado } from '../components/Encabezado';
import { GestionVehiculosConductor } from '../components/GestionVehiculosConductor';
import { ScreenContainer } from '../components/ScreenContainer';
import { useServiciosVehiculosConductor } from '../hooks/useServiciosVehiculosConductor';

interface Props {
  onVolver: () => void;
  puedeAsociar: boolean;
}

export function MisVehiculosScreen({ onVolver, puedeAsociar }: Props) {
  const servicios = useServiciosVehiculosConductor();

  return (
    <ScreenContainer>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.contenido}
      >
        <Encabezado
          titulo="Mis vehículos"
          subtitulo="Registrá tu vehículo una sola vez y elegí cuál usar al publicar cada viaje."
          onVolver={onVolver}
        />
        <GestionVehiculosConductor
          servicios={servicios}
          puedeAsociar={puedeAsociar}
        />
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  contenido: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
});
