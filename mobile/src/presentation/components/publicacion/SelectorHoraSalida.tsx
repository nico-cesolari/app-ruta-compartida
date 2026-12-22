// Archivo: mobile/src/presentation/components/publicacion/SelectorHoraSalida.tsx
import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import { BotonAccion } from '../BotonAccion';
import { Icono } from '../Icono';

interface Props {
  visible: boolean;
  hora: string;
  onCambiar: (hora: string) => void;
  onConfirmar: () => void;
  onCerrar: () => void;
}

/** Selector de hora de 24 horas con intervalos de quince minutos. */
export function SelectorHoraSalida({
  visible,
  hora,
  onCambiar,
  onConfirmar,
  onCerrar,
}: Props) {
  const [horaElegida, minutoElegido] = hora.split(':');
  const horas = Array.from({ length: 24 }, (_, indice) => String(indice).padStart(2, '0'));
  const minutos = ['00', '15', '30', '45'];

  const elegirHora = (valor: string) => onCambiar(`${valor}:${minutoElegido ?? '00'}`);
  const elegirMinuto = (valor: string) => onCambiar(`${horaElegida ?? '18'}:${valor}`);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCerrar}>
      <View style={styles.fondo}>
        <View style={styles.tarjeta}>
          <Text style={styles.titulo}>Hora de salida</Text>
          <Text style={styles.ayuda}>Elegí la hora y después los minutos.</Text>
          <View style={styles.resumenHora}>
            <View style={styles.resumenHoraIcono}>
              <Icono nombre="clock" tamano={18} color={colors.primaryDark} />
            </View>
            <View style={styles.resumenHoraTextos}>
              <Text style={styles.resumenHoraEtiqueta}>SALIDA PROGRAMADA</Text>
              <Text style={styles.resumenHoraValor}>{horaElegida ?? '18'}:{minutoElegido ?? '00'} hs</Text>
            </View>
          </View>
          <Text style={styles.etiqueta}>Hora</Text>
          <ScrollView
            horizontal
            accessibilityRole="radiogroup"
            accessibilityLabel="Elegir hora"
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.opciones}
          >
            {horas.map(valor => (
              <Opcion
                key={valor}
                valor={valor}
                seleccionada={horaElegida === valor}
                etiqueta={`Hora ${valor}`}
                onPress={() => elegirHora(valor)}
              />
            ))}
          </ScrollView>
          <Text style={styles.etiqueta}>Minutos</Text>
          <View style={styles.opciones} accessibilityRole="radiogroup" accessibilityLabel="Elegir minutos">
            {minutos.map(valor => (
              <Opcion
                key={valor}
                valor={valor}
                seleccionada={minutoElegido === valor}
                etiqueta={`Minutos ${valor}`}
                onPress={() => elegirMinuto(valor)}
              />
            ))}
          </View>
          <View style={styles.acciones}>
            <BotonAccion label="Cancelar" onPress={onCerrar} variante="texto" />
            <BotonAccion
              label={`Confirmar ${hora}`}
              onPress={onConfirmar}
              variante="principal"
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

function Opcion({
  valor,
  seleccionada,
  etiqueta,
  onPress,
}: {
  valor: string;
  seleccionada: boolean;
  etiqueta: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={etiqueta}
      accessibilityState={{ selected: seleccionada }}
      accessibilityHint={seleccionada ? "Opción seleccionada." : `Seleccionar ${valor}.`}
      hitSlop={4}
      onPress={onPress}
      style={[styles.opcion, seleccionada && styles.opcionActiva]}
    >
      <Text style={[styles.opcionTexto, seleccionada && styles.opcionTextoActivo]}>
        {valor}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fondo: { flex: 1, justifyContent: 'center', padding: spacing.lg, backgroundColor: colors.overlay },
  tarjeta: { padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  titulo: { color: colors.ink, fontSize: 19, lineHeight: 24, fontWeight: '800', marginBottom: spacing.sm },
  ayuda: { color: colors.textMuted, fontSize: 12, lineHeight: 18, marginBottom: spacing.md },
  resumenHora: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, marginBottom: spacing.md, borderRadius: radius.md, backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primarySoftBorder },
  resumenHoraIcono: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  resumenHoraTextos: { flex: 1, minWidth: 0, gap: 2 },
  resumenHoraEtiqueta: { color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 0.55 },
  resumenHoraValor: { color: colors.primaryDark, fontSize: 18, lineHeight: 22, fontWeight: '800', fontVariant: ['tabular-nums'] },
  etiqueta: { color: colors.ink, fontWeight: '800', fontSize: 13, marginBottom: spacing.xs, marginTop: spacing.xs },
  opciones: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.md },
  opcion: { minWidth: 50, minHeight: 46, paddingHorizontal: spacing.sm, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border },
  opcionActiva: { backgroundColor: colors.primarySoft, borderColor: colors.primaryAction },
  opcionTexto: { color: colors.text, fontWeight: '700', fontVariant: ['tabular-nums'] },
  opcionTextoActivo: { color: colors.primaryDark, fontWeight: '800' },
  acciones: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm },
});
