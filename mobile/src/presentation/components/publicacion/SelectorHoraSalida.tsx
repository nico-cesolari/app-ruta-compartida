// Archivo: mobile/src/presentation/components/publicacion/SelectorHoraSalida.tsx
import React, { useEffect, useState } from 'react';
import { Modal, Platform, StyleSheet, Text, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import { BotonAccion } from '../BotonAccion';

interface Props {
  visible: boolean;
  hora: string;
  onCambiar: (hora: string) => void;
  onConfirmar: (hora: string) => void;
  onCerrar: () => void;
}

function fechaDesdeHora(hora: string): Date {
  const fecha = new Date();
  const [horas, minutos] = hora.split(':').map(Number);
  if (
    Number.isInteger(horas) && horas >= 0 && horas <= 23
    && Number.isInteger(minutos) && minutos >= 0 && minutos <= 59
  ) {
    fecha.setHours(horas, minutos, 0, 0);
  } else {
    fecha.setHours(18, 0, 0, 0);
  }
  return fecha;
}

function horaDesdeFecha(fecha: Date): string {
  const horas = String(fecha.getHours()).padStart(2, '0');
  const minutos = String(fecha.getMinutes()).padStart(2, '0');
  return `${horas}:${minutos}`;
}

/** Reutiliza el selector nativo de hora que usa Alertas de viaje. */
export function SelectorHoraSalida({
  visible,
  hora,
  onCambiar,
  onConfirmar,
  onCerrar,
}: Props) {
  const [horaSeleccionada, setHoraSeleccionada] = useState(() => fechaDesdeHora(hora));

  useEffect(() => {
    if (visible) setHoraSeleccionada(fechaDesdeHora(hora));
  }, [hora, visible]);

  if (!visible) return null;

  const confirmar = (seleccion: Date) => {
    const valor = horaDesdeFecha(seleccion);
    onCambiar(valor);
    onConfirmar(valor);
  };

  const selectorNativo = (
    <DateTimePicker
      value={horaSeleccionada}
      mode="time"
      display={Platform.OS === 'ios' ? 'spinner' : 'default'}
      is24Hour
      locale="en_GB"
      onChange={(_evento, seleccion) => {
        if (!seleccion) {
          if (Platform.OS !== 'ios') onCerrar();
          return;
        }
        setHoraSeleccionada(seleccion);
        if (Platform.OS !== 'ios') confirmar(seleccion);
      }}
    />
  );

  if (Platform.OS !== 'ios') return selectorNativo;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCerrar}>
      <View style={styles.fondo}>
        <View style={styles.tarjeta}>
          <Text style={styles.titulo}>Hora de salida</Text>
          <Text style={styles.ayuda}>Elegí el horario de salida de tu viaje.</Text>
          {selectorNativo}
          <View style={styles.acciones}>
            <BotonAccion label="Cancelar" onPress={onCerrar} variante="secundario" />
            <BotonAccion label="Confirmar" onPress={() => confirmar(horaSeleccionada)} variante="principal" />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, justifyContent: 'center', padding: spacing.lg, backgroundColor: colors.overlay },
  tarjeta: { padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, gap: spacing.sm },
  titulo: { color: colors.ink, fontSize: 19, lineHeight: 24, fontWeight: '800' },
  ayuda: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  acciones: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm },
});
