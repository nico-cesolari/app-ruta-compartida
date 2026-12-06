// Archivo: mobile/src/presentation/components/reservas/TarjetaPasajeroReserva.tsx
// ¿Para qué sirve? Compone los datos y acciones de un pasajero asociado a un asiento.
// ¿Qué hace? Une identidad, datos personales y medio de pago en una tarjeta independiente.

import { Text, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/theme';
import { Icono } from '../Icono';
import type { TarjetaPasajeroReservaProps } from './TiposPasoPasajerosReserva';
import { SelectorFuentePasajero } from './SelectorFuentePasajero';
import { FormularioDatosPasajeroReserva } from './FormularioDatosPasajeroReserva';
import { SelectorMetodoPagoPasajero } from './SelectorMetodoPagoPasajero';

/** Compone identidad, datos personales y pago de una plaza seleccionada. */
export function TarjetaPasajeroReserva({
  pasajero,
  indice,
  numeroAsiento,
  mismoMetodoPagoParaTodos,
  pasajeros,
  usuario,
  amigos,
  pasajerosGuardados,
  cargandoAcompanantes,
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
}: TarjetaPasajeroReservaProps) {
  return (
    <View style={{
      padding: spacing.md,
      gap: spacing.md,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <View style={{
          width: 34,
          height: 34,
          borderRadius: 11,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.primaryAction,
        }}>
          <Text style={{ color: colors.onPrimary, fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
            {indice + 1}
          </Text>
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text style={{ color: colors.ink, fontWeight: '800', fontSize: 14 }}>
            Pasajero {indice + 1}
          </Text>
          <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '600' }}>
            Datos y forma de pago
          </Text>
        </View>
        <View style={{
          minHeight: 34,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 5,
          paddingHorizontal: spacing.sm,
          borderRadius: radius.md,
          backgroundColor: colors.primarySoft,
          borderWidth: 1,
          borderColor: colors.primarySoftBorder,
        }}>
          <Icono nombre="hash" tamano={13} color={colors.primaryDark} />
          <Text style={{ color: colors.primaryDark, fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
            Asiento {numeroAsiento}
          </Text>
        </View>
      </View>

      <View style={{ height: 1, backgroundColor: colors.border }} />

      <SelectorFuentePasajero
        pasajero={pasajero}
        indice={indice}
        pasajeros={pasajeros}
        usuario={usuario}
        amigos={amigos}
        cargandoAcompanantes={cargandoAcompanantes}
        cambiarModoPasajero={cambiarModoPasajero}
        seleccionarYo={seleccionarYo}
        seleccionarAmigo={seleccionarAmigo}
        identidadBorrador={identidadBorrador}
      />

      {pasajero.modo === 'cargar' ? (
        <FormularioDatosPasajeroReserva
          pasajero={pasajero}
          indice={indice}
          pasajeros={pasajeros}
          pasajerosGuardados={pasajerosGuardados}
          identidadBorrador={identidadBorrador}
          identidadGuardada={identidadGuardada}
          seleccionarGuardado={seleccionarGuardado}
          editarPasajero={editarPasajero}
          formatearFechaNacimiento={formatearFechaNacimiento}
          validarFechaNacimiento={validarFechaNacimiento}
        />
      ) : null}

      <SelectorMetodoPagoPasajero
        pasajero={pasajero}
        indice={indice}
        metodosPagoDisponibles={metodosPagoDisponibles}
        etiquetaMetodoPago={etiquetaMetodoPago}
        enviando={enviando}
        mismoMetodoPagoParaTodos={mismoMetodoPagoParaTodos}
        cambiarMetodoPago={cambiarMetodoPago}
      />
    </View>
  );
}
