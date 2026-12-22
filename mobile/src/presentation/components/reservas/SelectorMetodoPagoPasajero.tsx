// Archivo: mobile/src/presentation/components/reservas/SelectorMetodoPagoPasajero.tsx
// ¿Para qué sirve? Presenta los medios de pago permitidos para una plaza.
// ¿Qué hace? Informa la opción actual y delega los cambios al hook del wizard.

import { Pressable, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/theme';
import { Icono, type NombreIcono } from '../Icono';
import type { SelectorMetodoPagoProps } from './TiposPasoPasajerosReserva';

function iconoMetodoPago(metodo: string): NombreIcono {
  if (metodo === 'efectivo') return 'dollar-sign';
  if (metodo === 'transferencia') return 'repeat';
  if (metodo === 'mercadopago') return 'mercado-pago';
  return 'credit-card';
}

/** Muestra los métodos disponibles y entrega la selección al controlador del wizard. */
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
        <Text style={{ color: colors.ink, fontSize: 12, fontWeight: '800' }}>Método de pago</Text>
        {mismoMetodoPagoParaTodos ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Icono nombre="users" tamano={12} color={colors.primaryDark} />
            <Text style={{ color: colors.primaryDark, fontSize: 11, fontWeight: '700' }}>Para todos</Text>
          </View>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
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
                minHeight: 44,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: spacing.xs,
                paddingHorizontal: spacing.md,
                borderRadius: radius.md,
                borderWidth: 1,
                borderColor: seleccionado ? colors.primaryAction : colors.border,
                backgroundColor: seleccionado ? colors.primarySoft : colors.background,
                opacity: enviando ? 0.6 : pressed ? 0.78 : 1,
              })}
            >
              <Icono
                nombre={iconoMetodoPago(metodo)}
                tamano={15}
                color={seleccionado ? colors.primaryDark : colors.textMuted}
              />
              <Text style={{
                color: seleccionado ? colors.primaryDark : colors.text,
                fontSize: 12,
                fontWeight: seleccionado ? '800' : '600',
              }}>
                {etiquetaMetodoPago(metodo)}
              </Text>
              {seleccionado ? (
                <Icono nombre="check-circle" tamano={14} color={colors.primaryDark} />
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
