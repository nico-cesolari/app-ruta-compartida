import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import { Icono, type NombreIcono } from '../Icono';
import type { MetodoPagoViaje } from '../../utils/ConstruirSolicitudPublicarViaje';

const METODOS: {
  valor: MetodoPagoViaje;
  etiqueta: string;
  icono: NombreIcono;
}[] = [
  { valor: 'efectivo', etiqueta: 'Efectivo', icono: 'banknote' },
  { valor: 'transferencia', etiqueta: 'Transferencia', icono: 'arrow-left-right' },
  { valor: 'mercadopago', etiqueta: 'Mercado Pago', icono: 'mercado-pago' },
];

interface Props {
  seleccionados: MetodoPagoViaje[];
  error?: string;
  onAlternar: (metodo: MetodoPagoViaje) => void;
  deshabilitado?: boolean;
}

/** Selector de medios de pago con símbolos reconocibles y estado inequívoco. */
export function SelectorMetodosPagoPublicacion({
  seleccionados,
  error,
  onAlternar,
  deshabilitado = false,
}: Props) {
  return (
    <View>
      <Text style={styles.etiqueta}>Métodos de pago aceptados</Text>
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
                pressed && !deshabilitado && styles.opcionPresionada,
              ]}
            >
              <View style={styles.contenidoOpcion}>
                <View style={[styles.iconoMarco, activo && styles.iconoMarcoActivo]}>
                  <Icono
                    nombre={metodo.icono}
                    color={activo ? colors.primaryDark : colors.textMuted}
                    tamano={18}
                  />
                </View>
                <Text numberOfLines={1} style={[styles.texto, activo && styles.textoActivo]}>
                  {metodo.etiqueta}
                </Text>
              </View>
              {activo ? <Icono nombre="check-circle" color={colors.primaryDark} tamano={17} /> : null}
            </Pressable>
          );
        })}
      </View>
      {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  etiqueta: {
    color: colors.ink,
    fontWeight: '700',
    fontSize: 13,
    marginBottom: spacing.xs,
    marginTop: spacing.xs,
  },
  opciones: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  opcion: {
    minWidth: 142,
    minHeight: 58,
    flexGrow: 1,
    flexBasis: '46%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  opcionActiva: {
    borderColor: colors.primarySoftBorder,
    backgroundColor: colors.primarySoft,
  },
  opcionPresionada: { opacity: 0.82 },
  deshabilitado: { opacity: 0.55 },
  contenidoOpcion: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  iconoMarco: {
    width: 34,
    height: 34,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.background,
  },
  iconoMarcoActivo: { backgroundColor: colors.surface },
  texto: {
    flexShrink: 1,
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  textoActivo: { color: colors.primaryDark, fontWeight: '800' },
  error: {
    color: colors.danger,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
    marginTop: spacing.xs,
  },
});
