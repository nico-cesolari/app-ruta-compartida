/** Presenta un campo que abre una opción de selección. */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { dimensions, fontSize, radius, spacing } from '../../core/theme/design-system';
import { Icono, type NombreIcono } from './Icono';
import { useTema } from '../context/TemaContext';

interface Opcion<T extends string> {
  valor: T;
  etiqueta: string;
  detalle?: string;
  icono?: NombreIcono;
}

interface Props<T extends string> {
  etiqueta: string;
  opciones: Opcion<T>[];
  valor: T;
  onCambiar: (v: T) => void;
}

export function CampoSelector<T extends string>({
  etiqueta,
  opciones,
  valor,
  onCambiar,
}: Props<T>) {
  const { palette } = useTema();

  return (
    <View style={styles.contenedor}>
      <Text style={[styles.etiqueta, { color: palette.text }]}>{etiqueta}</Text>
      <View style={styles.fila} accessibilityRole="radiogroup" accessibilityLabel={etiqueta}>
        {opciones.map(opcion => {
          const activa = opcion.valor === valor;
          return (
            <Pressable
              key={opcion.valor}
              onPress={() => onCambiar(opcion.valor)}
              accessibilityRole="radio"
              accessibilityLabel={opcion.detalle ? `${opcion.etiqueta}. ${opcion.detalle}` : opcion.etiqueta}
              accessibilityState={{ selected: activa }}
              accessibilityHint={activa ? 'Opción seleccionada.' : 'Seleccioná para aplicar esta opción.'}
              style={({ pressed }) => [
                styles.chip,
                {
                  backgroundColor: activa ? palette.primarySoft : palette.surface,
                  borderColor: activa ? palette.primaryAction : palette.border,
                },
                pressed && styles.chipPresionado,
              ]}
            >
              <View style={styles.cabeceraOpcion}>
                {opcion.icono ? (
                  <Icono
                    nombre={opcion.icono}
                    tamano={18}
                    color={activa ? palette.primaryDark : palette.textMuted}
                  />
                ) : null}
                <Text style={[
                  styles.texto,
                  { color: activa ? palette.primaryDark : palette.text },
                ]}>
                  {opcion.etiqueta}
                </Text>
                {activa ? <Icono nombre="check-circle" tamano={17} color={palette.primaryAction} /> : null}
              </View>
              {opcion.detalle ? (
                <Text style={[
                  styles.detalle,
                  { color: activa ? palette.primaryDark : palette.textMuted },
                ]}>
                  {opcion.detalle}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { marginBottom: spacing.md },
  etiqueta: {
    fontSize: fontSize.sm,
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    flexGrow: 1,
    flexBasis: '46%',
    minWidth: 132,
    minHeight: dimensions.controlHeight,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  chipPresionado: { opacity: 0.78 },
  cabeceraOpcion: {
    minHeight: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  texto: {
    flex: 1,
    fontSize: fontSize.sm,
    fontWeight: '700',
    textAlign: 'left',
  },
  detalle: {
    fontSize: fontSize.xs,
    marginTop: spacing.xs,
    lineHeight: 16,
    textAlign: 'left',
  },
});
