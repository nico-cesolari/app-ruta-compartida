// Archivo: mobile/src/presentation/components/publicacion/FormularioCrearEventoPublicacion.tsx
import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import { BotonAccion } from '../BotonAccion';
import { CalendarPicker } from '../CalendarPicker';
import { HojaInferior } from '../HojaInferior';

interface Props {
  visible: boolean;
  nombre: string;
  ubicacion: string;
  fecha: string;
  guardando: boolean;
  onNombreChange: (valor: string) => void;
  onUbicacionChange: (valor: string) => void;
  onFechaChange: (valor: string) => void;
  onCrear: () => void;
  onCerrar: () => void;
}

/** Formulario aislado para crear y seleccionar un evento desde la publicación. */
export function FormularioCrearEventoPublicacion({
  visible,
  nombre,
  ubicacion,
  fecha,
  guardando,
  onNombreChange,
  onUbicacionChange,
  onFechaChange,
  onCrear,
  onCerrar,
}: Props) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onCerrar}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.fondo}>
          <HojaInferior visible={visible} onCerrar={onCerrar} style={styles.hoja}>
            <Text style={styles.titulo}>Crear evento</Text>
            <Text style={styles.ayuda}>
              Agregá los datos principales para poder asociarlo al recorrido.
            </Text>
            <Text style={styles.etiqueta}>Nombre del evento</Text>
            <TextInput
              value={nombre}
              onChangeText={onNombreChange}
              placeholder="Ej.: Festival de música"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
              accessibilityLabel="Nombre del evento"
              maxLength={120}
              autoCapitalize="sentences"
            />
            <Text style={styles.etiqueta}>Ubicación</Text>
            <TextInput
              value={ubicacion}
              onChangeText={onUbicacionChange}
              placeholder="Localidad o dirección"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
              accessibilityLabel="Ubicación del evento"
              maxLength={160}
              autoCapitalize="words"
            />
            <Text style={styles.etiqueta}>Fecha del evento (opcional)</Text>
            <CalendarPicker
              fecha={fecha}
              permitirRango={false}
              placeholder="Elegir día del evento"
              onChange={seleccion => onFechaChange(seleccion.fecha)}
            />
            <View style={styles.acciones}>
              <BotonAccion label="Cancelar" onPress={onCerrar} variante="texto" />
              <BotonAccion
                label={guardando ? 'Guardando…' : 'Crear y seleccionar'}
                onPress={onCrear}
                variante="principal"
                cargando={guardando}
              />
            </View>
          </HojaInferior>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  fondo: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlay },
  hoja: { backgroundColor: colors.sheetBackground, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, paddingBottom: spacing.xl },
  titulo: { color: colors.ink, fontSize: 21, lineHeight: 27, fontWeight: '800', letterSpacing: -0.35 },
  ayuda: { color: colors.textMuted, fontSize: 13, lineHeight: 19, marginTop: -spacing.sm, marginBottom: spacing.md },
  input: { borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.md, paddingVertical: spacing.md, fontSize: 14, color: colors.text, marginBottom: spacing.md, minHeight: 52 },
  etiqueta: { color: colors.ink, fontWeight: '700', fontSize: 13, marginBottom: spacing.xs, marginTop: spacing.xs },
  acciones: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md },
});
