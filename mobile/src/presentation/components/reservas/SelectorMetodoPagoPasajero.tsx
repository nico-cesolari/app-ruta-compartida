// ¿Para qué sirve? Presenta los medios de pago permitidos para una plaza.
// ¿Qué hace? Informa la opción actual y delega los cambios al hook del wizard.

import { Pressable, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/theme';
import { Icono, type NombreIcono } from '../Icono';
import type { SelectorMetodoPagoProps } from './TiposPasoPasajerosReserva';

function iconoMetodoPago(metodo: string): NombreIcono {
  if (metodo === 'efectivo') return 'banknote';
  if (metodo === 'transferencia') return 'arrow-left-right';
  if (metodo === 'mercadopago') return 'mercado-pago';
  return 'credit-card';
}

/** Muestra opciones de pago con iconografía y selección fáciles de identificar. */
export function SelectorMetodoPagoPasajero({
  pasajero,
  indice,
  metodosPagoDisponibles,
  etiquetaMetodoPago,
  enviando,
  mismoMetodoPagoParaTodos,
  cambiarMetodoPago,
}: SelectorMetodoPagoProps) {
  return (
    <View style={{ gap: spacing.sm, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.border }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }}>
        <Text style={{ color: colors.ink, fontSize: 13, fontWeight: '800' }}>Método de pago</Text>
        {mismoMetodoPagoParaTodos ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.pill, backgroundColor: colors.primarySoft }}>
            <Icono nombre="users" tamano={12} color={colors.primaryDark} />
            <Text style={{ color: colors.primaryDark, fontSize: 11, fontWeight: '700' }}>Para todos</Text>
          </View>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
        {metodosPagoDisponibles.map(metodo => {
          const seleccionado = pasajero.metodoPago === metodo;
          return (
            <Pressable
              key={metodo}
              accessibilityRole="radio"
              accessibilityLabel={`Método de pago del pasajero ${indice + 1}: ${etiquetaMetodoPago(metodo)}`}
              accessibilityState={{ checked: seleccionado, disabled: enviando }}
              onPress={() => cambiarMetodoPago(indice, metodo, mismoMetodoPagoParaTodos)}
              disabled={enviando}
              style={({ pressed }) => ({
                minWidth: 136,
                minHeight: 54,
                flexGrow: 1,
                flexBasis: '46%',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: spacing.xs,
                paddingHorizontal: spacing.sm,
                borderRadius: radius.lg,
                borderWidth: 1,
                borderColor: seleccionado ? colors.primarySoftBorder : colors.border,
                backgroundColor: seleccionado ? colors.primarySoft : colors.surface,
                opacity: enviando ? 0.6 : pressed ? 0.8 : 1,
              })}
            >
              <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <View style={{
                  width: 34,
                  height: 34,
                  flexShrink: 0,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: radius.md,
                  backgroundColor: seleccionado ? colors.surface : colors.background,
                }}>
                  <Icono
                    nombre={iconoMetodoPago(metodo)}
                    tamano={17}
                    color={seleccionado ? colors.primaryDark : colors.textMuted}
                  />
                </View>
                <Text numberOfLines={2} style={{
                  flexShrink: 1,
                  color: seleccionado ? colors.primaryDark : colors.text,
                  fontSize: 12,
                  lineHeight: 16,
                  fontWeight: seleccionado ? '800' : '600',
                }}>
                  {etiquetaMetodoPago(metodo)}
                </Text>
              </View>
              {seleccionado ? <Icono nombre="check-circle" tamano={16} color={colors.primaryDark} /> : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
