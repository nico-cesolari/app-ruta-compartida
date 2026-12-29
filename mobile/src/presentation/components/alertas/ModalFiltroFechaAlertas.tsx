// Archivo: mobile/src/presentation/components/alertas/ModalFiltroFechaAlertas.tsx
/** Selector de fecha para acotar alertas de viaje recibidas por el conductor. */
import React from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { colors, radius, spacing } from '../../../core/theme/theme';
import { BotonAccion } from '../BotonAccion';
import { HojaInferior } from '../HojaInferior';

type CampoFechaFiltro = 'desde' | 'hasta';

interface Props {
  campo: CampoFechaFiltro | null;
  fecha: Date;
  fechaMinima?: Date;
  fechaMaxima?: Date;
  onCambiarFecha: (fecha: Date) => void;
  onCerrar: () => void;
  onConfirmar: () => void;
}

/** Mantiene el modal y sus controles fuera de la pantalla que administra los filtros. */
export function ModalFiltroFechaAlertas({
  campo,
  fecha,
  fechaMinima,
  fechaMaxima,
  onCambiarFecha,
  onCerrar,
  onConfirmar,
}: Props) {
  const visible = campo !== null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onCerrar}
    >
      <View style={styles.fondo}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar selector de fecha"
          onPress={onCerrar}
          style={StyleSheet.absoluteFill}
        />

        <HojaInferior
          visible={visible}
          onCerrar={onCerrar}
          style={styles.hoja}
        >
          <Text style={styles.titulo}>
            {campo === 'desde' ? 'Salidas desde' : 'Salidas hasta'}
          </Text>

          <DateTimePicker
            value={fecha}
            mode="date"
            display={Platform.OS === 'ios' ? 'spinner' : 'calendar'}
            locale="es-AR"
            minimumDate={fechaMinima}
            maximumDate={fechaMaxima}
            onChange={(_evento, seleccion) => {
              if (seleccion) onCambiarFecha(seleccion);
            }}
          />

          <View style={styles.acciones}>
            <BotonAccion
              label="Cancelar"
              onPress={onCerrar}
              variante="secundario"
            />
            <BotonAccion
              label="Aplicar"
              onPress={onConfirmar}
              variante="principal"
            />
          </View>
        </HojaInferior>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fondo: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: colors.overlayDialog,
  },
  hoja: {
    maxHeight: '72%',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    backgroundColor: colors.sheetBackground,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  },
  titulo: {
    color: colors.ink,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '800',
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.sm,
  },
  acciones: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
    paddingTop: spacing.sm,
  },
});
