/**
 * Archivo: mobile/src/presentation/components/asientos/SelectorModoGestionAsientos.tsx
 * Responsabilidad: permite elegir qué tipo de estado aplicar a los asientos del viaje.
 * Qué hace: agrupa las opciones como radio accesible y explica el efecto de la opción activa.
 */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, shadow, spacing } from '../../../core/theme/theme';
import type { ModoGestionAsientos } from './ModeloSelectorAsientos';
import { Icono } from '../Icono';

interface Props {
  valor: ModoGestionAsientos;
  deshabilitado?: boolean;
  onCambiar: (valor: ModoGestionAsientos) => void;
}

/** Presenta opciones mutuamente excluyentes y evita cambios mientras se guardan. */
export function SelectorModoGestionAsientos({
  valor,
  deshabilitado = false,
  onCambiar,
}: Props) {
  const noDisponibleActivo = valor === 'no-disponible';

  return (
    <View style={styles.contenedor}>
      <Text style={styles.descripcion}>
        Elegí qué querés cambiar en el plano del vehículo.
      </Text>
      <View
        style={styles.opciones}
        accessible
        accessibilityRole="radiogroup"
        accessibilityLabel="Tipo de gestión de asientos"
        accessibilityState={{ disabled: deshabilitado }}
      >
        <Pressable
          accessibilityRole="radio"
          accessibilityLabel="Marcar como no disponible"
          accessibilityHint="La plaza no se ofrecerá para reservar."
          accessibilityState={{ selected: noDisponibleActivo, disabled: deshabilitado }}
          disabled={deshabilitado}
          onPress={() => onCambiar('no-disponible')}
          style={({ pressed }) => [
            styles.opcion,
            noDisponibleActivo && styles.opcionActiva,
            deshabilitado && styles.opcionDeshabilitada,
            pressed && !deshabilitado && styles.opcionPresionada,
          ]}
        >
          <Icono
            nombre="slash"
            tamano={16}
            color={noDisponibleActivo ? colors.primaryDark : colors.textMuted}
          />
          <Text style={[styles.opcionTexto, noDisponibleActivo && styles.opcionTextoActivo]}>
            Marcar como no disponible
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="radio"
          accessibilityLabel="Marcar como acompañantes"
          accessibilityHint="La plaza queda ocupada por alguien que viaja con vos y no podrá reservarse."
          accessibilityState={{ selected: !noDisponibleActivo, disabled: deshabilitado }}
          disabled={deshabilitado}
          onPress={() => onCambiar('ocupado')}
          style={({ pressed }) => [
            styles.opcion,
            !noDisponibleActivo && styles.opcionActiva,
            deshabilitado && styles.opcionDeshabilitada,
            pressed && !deshabilitado && styles.opcionPresionada,
          ]}
        >
          <Icono
            nombre="users"
            tamano={16}
            color={!noDisponibleActivo ? colors.primaryDark : colors.textMuted}
          />
          <Text style={[styles.opcionTexto, !noDisponibleActivo && styles.opcionTextoActivo]}>
            Marcar como acompañantes
          </Text>
        </Pressable>
      </View>
      <View style={styles.ayuda} accessibilityLiveRegion="polite">
        <Icono nombre="info" tamano={15} color={colors.primaryDark} />
        <Text style={styles.ayudaTexto}>
          {noDisponibleActivo
            ? 'Estas plazas no se ofrecerán a los pasajeros.'
            : 'Estas plazas quedan ocupadas por tus acompañantes y no se pueden reservar.'}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { marginBottom: spacing.md },
  descripcion: { color: colors.textMuted, fontSize: 13, lineHeight: 19, marginBottom: spacing.sm },
  opciones: { flexDirection: 'row', gap: spacing.sm },
  opcion: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.xs,
  },
  opcionActiva: { backgroundColor: colors.primarySoft, borderColor: colors.primaryAction, ...shadow.card },
  opcionDeshabilitada: { opacity: 0.48 },
  opcionPresionada: { opacity: 0.76, transform: [{ scale: 0.985 }] },
  opcionTexto: { color: colors.textMuted, fontWeight: '700', fontSize: 12, lineHeight: 16, textAlign: 'center' },
  opcionTextoActivo: { color: colors.primaryDark },
  ayuda: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    marginTop: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
  },
  ayudaTexto: { flex: 1, color: colors.primaryDark, fontSize: 12, lineHeight: 17, fontWeight: '600' },
});
