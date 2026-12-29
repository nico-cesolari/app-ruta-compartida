/** Permite elegir qué estado aplicar a una plaza del vehículo. */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/theme';
import { Icono } from '../Icono';
import type { ModoGestionAsientos } from './ModeloSelectorAsientos';

interface Props {
  valor: ModoGestionAsientos;
  deshabilitado?: boolean;
  onCambiar: (valor: ModoGestionAsientos) => void;
}

const OPCIONES: {
  valor: ModoGestionAsientos;
  etiqueta: string;
  icono: 'ban' | 'users';
  descripcion: string;
}[] = [
  {
    valor: 'no-disponible',
    etiqueta: 'Marcar como no disponible',
    icono: 'ban',
    descripcion: 'Estas plazas no se ofrecerán a los pasajeros.',
  },
  {
    valor: 'ocupado',
    etiqueta: 'Marcar como acompañantes',
    icono: 'users',
    descripcion: 'Estas plazas quedan ocupadas por tus acompañantes y no se pueden reservar.',
  },
];

/** Selector de dos modos de gestión con una explicación concreta de cada efecto. */
export function SelectorModoGestionAsientos({
  valor,
  deshabilitado = false,
  onCambiar,
}: Props) {
  const opcionActiva = OPCIONES.find(opcion => opcion.valor === valor);

  return (
    <View style={styles.contenedor}>
      <View
        style={styles.opciones}
        accessible
        accessibilityRole="radiogroup"
        accessibilityLabel="Tipo de gestión de asientos"
        accessibilityState={{ disabled: deshabilitado }}
      >
        {OPCIONES.map(opcion => {
          const activa = valor === opcion.valor;
          return (
            <Pressable
              key={opcion.valor}
              accessibilityRole="radio"
              accessibilityLabel={opcion.etiqueta}
              accessibilityState={{ selected: activa, disabled: deshabilitado }}
              disabled={deshabilitado}
              onPress={() => onCambiar(opcion.valor)}
              style={({ pressed }) => [
                styles.opcion,
                activa && styles.opcionActiva,
                deshabilitado && styles.deshabilitada,
                pressed && !deshabilitado && styles.presionada,
              ]}
            >
              <View style={[styles.iconoMarco, activa && styles.iconoMarcoActivo]}>
                <Icono
                  nombre={opcion.icono}
                  tamano={19}
                  color={activa ? colors.primaryDark : colors.textMuted}
                />
              </View>
              <Text style={[styles.texto, activa && styles.textoActivo]}>
                {opcion.etiqueta}
              </Text>
              <View style={[styles.radio, activa && styles.radioActivo]}>
                {activa ? <View style={styles.radioCentro} /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>

      {opcionActiva ? (
        <View
          style={styles.descripcionSeleccionada}
          accessibilityLiveRegion="polite"
        >
          <Icono nombre="info" tamano={16} color={colors.primaryDark} />
          <Text style={styles.descripcionTexto}>{opcionActiva.descripcion}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  opciones: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  opcion: {
    flex: 1,
    minWidth: 0,
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  opcionActiva: {
    borderColor: colors.primarySoftBorder,
    backgroundColor: colors.primarySoft,
  },
  iconoMarco: {
    width: 32,
    height: 32,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.background,
  },
  iconoMarcoActivo: {
    backgroundColor: colors.surface,
  },
  texto: {
    flex: 1,
    minWidth: 0,
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
  },
  textoActivo: {
    color: colors.primaryDark,
    fontWeight: '800',
  },
  radio: {
    width: 18,
    height: 18,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  radioActivo: {
    borderColor: colors.primaryAction,
  },
  radioCentro: {
    width: 8,
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryAction,
  },
  descripcionSeleccionada: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
  },
  descripcionTexto: {
    flex: 1,
    color: colors.primaryDark,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
  },
  deshabilitada: { opacity: 0.5 },
  presionada: { opacity: 0.78 },
});
