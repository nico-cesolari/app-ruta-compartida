// Archivo: mobile/src/presentation/components/reservas/PasoPasajerosReserva.tsx
// ¿Para qué sirve? Presenta el paso de asignación de pasajeros de una reserva.
// ¿Qué hace? Coordina una tarjeta por asiento y el control global de métodos de pago.

import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/theme';
import { Icono } from '../Icono';
import { TarjetaPasajeroReserva } from './TarjetaPasajeroReserva';
import type { PasoPasajerosReservaProps } from './TiposPasoPasajerosReserva';

export type { PasoPasajerosReservaProps } from './TiposPasoPasajerosReserva';

/** Compone las tarjetas por asiento y conserva el control global del método de pago. */
export function PasoPasajerosReserva({
  cantidadSeleccionada,
  pasajeros,
  numerosAsientos,
  asientosSeleccionados,
  usuario,
  amigos,
  pasajerosGuardados,
  cargandoAcompanantes,
  mismoMetodoPagoParaTodos,
  setMismoMetodoPagoParaTodos,
  metodosPagoDisponibles,
  enviando,
  editarPasajero,
  cambiarModoPasajero,
  seleccionarYo,
  seleccionarAmigo,
  seleccionarGuardado,
  identidadBorrador,
  identidadGuardada,
  formatearFechaNacimiento,
  validarFechaNacimiento,
  etiquetaMetodoPago,
  cambiarMetodoPago,
}: PasoPasajerosReservaProps) {
  return (
    <View style={{ paddingVertical: spacing.sm, gap: spacing.md }}>
      <View style={{ gap: 4 }}>
        <Text style={{ color: colors.ink, fontWeight: '800', fontSize: 18 }}>Pasajeros</Text>
        <Text style={{ color: colors.textMuted, fontSize: 13, lineHeight: 18 }}>
          Asigná una persona a cada asiento y elegí cómo va a pagar.
        </Text>
      </View>

      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel="Usar el mismo método de pago para todos los pasajeros"
        accessibilityState={{ checked: mismoMetodoPagoParaTodos }}
        onPress={() => setMismoMetodoPagoParaTodos(actual => !actual)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primarySoftBorder }}
      >
        <Icono
          nombre={mismoMetodoPagoParaTodos ? 'check-square' : 'square'}
          tamano={19}
          color={mismoMetodoPagoParaTodos ? colors.primaryDark : colors.textMuted}
        />
        <Text style={{ color: colors.primaryDark, fontSize: 12, lineHeight: 17, fontWeight: '700', flex: 1 }}>
          Usar el mismo método de pago para todos
        </Text>
      </Pressable>

      {pasajeros.slice(0, cantidadSeleccionada).map((pasajero, indice) => (
        <TarjetaPasajeroReserva
          key={pasajero.clave}
          pasajero={pasajero}
          indice={indice}
          numeroAsiento={numerosAsientos.get(asientosSeleccionados[indice]) ?? indice + 1}
          pasajeros={pasajeros}
          usuario={usuario}
          amigos={amigos}
          pasajerosGuardados={pasajerosGuardados}
          cargandoAcompanantes={cargandoAcompanantes}
          mismoMetodoPagoParaTodos={mismoMetodoPagoParaTodos}
          metodosPagoDisponibles={metodosPagoDisponibles}
          enviando={enviando}
          editarPasajero={editarPasajero}
          cambiarModoPasajero={cambiarModoPasajero}
          seleccionarYo={seleccionarYo}
          seleccionarAmigo={seleccionarAmigo}
          seleccionarGuardado={seleccionarGuardado}
          identidadBorrador={identidadBorrador}
          identidadGuardada={identidadGuardada}
          formatearFechaNacimiento={formatearFechaNacimiento}
          validarFechaNacimiento={validarFechaNacimiento}
          etiquetaMetodoPago={etiquetaMetodoPago}
          cambiarMetodoPago={cambiarMetodoPago}
        />
      ))}

      {cargandoAcompanantes ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.xs, paddingVertical: spacing.sm }}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={{ color: colors.textMuted, fontSize: 12, lineHeight: 17 }}>
            Buscando amigos y pasajeros guardados…
          </Text>
        </View>
      ) : null}
    </View>
  );
}
