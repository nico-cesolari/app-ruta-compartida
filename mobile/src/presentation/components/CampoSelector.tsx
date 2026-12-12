// Archivo: mobile/src/presentation/components/CampoSelector.tsx
/** Presenta un campo que abre una opción de selección. */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { dimensions, fontSize, radius, spacing } from '../../core/theme/design-system';
import { useTema } from '../context/TemaContext';

interface Opcion<T extends string> {
  valor: T;
  etiqueta: string;
  detalle?: string;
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
        {opciones.map(o => {
          const activa = o.valor === valor;
          return (
            <Pressable
              key={o.valor}
              onPress={() => onCambiar(o.valor)}
              accessibilityRole="radio"
              accessibilityLabel={o.detalle ? `${o.etiqueta}. ${o.detalle}` : o.etiqueta}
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
              <Text style={[styles.texto, { color: activa ? palette.primaryDark : palette.text }]}>
                {o.etiqueta}
              </Text>
              {o.detalle ? (
                <Text style={[styles.detalle, { color: activa ? palette.primaryDark : palette.textMuted }]}>
                  {o.detalle}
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
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  chipPresionado: { opacity: 0.78 },
  texto: { fontSize: fontSize.sm, fontWeight: '700', textAlign: 'center' },
  detalle: { fontSize: fontSize.xs, marginTop: spacing.xs, textAlign: 'center' },
});
