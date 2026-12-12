// Archivo: mobile/src/presentation/components/publicacion/SelectorMetodosPagoPublicacion.tsx
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import { Icono } from '../Icono';
import type { MetodoPagoViaje } from '../../utils/ConstruirSolicitudPublicarViaje';

const METODOS: { valor: MetodoPagoViaje; etiqueta: string }[] = [
  { valor: 'efectivo', etiqueta: 'Efectivo' },
  { valor: 'transferencia', etiqueta: 'Transferencia' },
  { valor: 'mercadopago', etiqueta: 'Mercado Pago' },
];

interface Props {
  seleccionados: MetodoPagoViaje[];
  error?: string;
  onAlternar: (metodo: MetodoPagoViaje) => void;
  deshabilitado?: boolean;
}

/** Permite elegir las formas de pago que se aceptarán para el viaje. */
export function SelectorMetodosPagoPublicacion({ seleccionados, error, onAlternar, deshabilitado = false }: Props) {
  return (
    <View>
      <Text style={styles.etiqueta}>Métodos de pago aceptados</Text>
      <Text style={styles.ayuda}>
        Elegí una o más formas de pago. Al reservar, el pasajero podrá elegir entre estas opciones.
      </Text>
      <View style={styles.opciones}>
        {METODOS.map(metodo => {
          const activo = seleccionados.includes(metodo.valor);
          return (
            <Pressable
              key={metodo.valor}
              accessibilityRole="checkbox"
              accessibilityLabel={`Aceptar ${metodo.etiqueta}`}
              accessibilityState={{ checked: activo, disabled: deshabilitado }}
              disabled={deshabilitado}
              onPress={() => onAlternar(metodo.valor)}
              style={({ pressed }) => [
                styles.opcion,
                activo && styles.opcionActiva,
                deshabilitado && styles.deshabilitado,
                pressed && styles.opcionPresionada,
              ]}
            >
              <Icono
                nombre={activo ? 'check-circle' : 'circle'}
                color={activo ? colors.primaryDark : colors.textMuted}
                tamano={16}
              />
              <Text style={[styles.texto, activo && styles.textoActivo]}>
                {metodo.etiqueta}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  etiqueta: { color: colors.ink, fontWeight: '700', fontSize: 13, marginBottom: spacing.xs, marginTop: spacing.xs },
  ayuda: { color: colors.textMuted, fontSize: 12, lineHeight: 18, marginBottom: spacing.md },
  opciones: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  opcion: { minHeight: 46, flexGrow: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  opcionActiva: { backgroundColor: colors.primarySoft, borderColor: colors.primary },
  opcionPresionada: { opacity: 0.78, transform: [{ scale: 0.985 }] },
  deshabilitado: { opacity: 0.55 },
  texto: { color: colors.textMuted, fontSize: 13, fontWeight: '700' },
  textoActivo: { color: colors.primaryDark },
  error: { color: colors.danger, fontSize: 12, lineHeight: 17, fontWeight: '600', marginTop: spacing.xs },
});
