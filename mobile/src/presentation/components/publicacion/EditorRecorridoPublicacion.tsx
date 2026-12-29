// Archivo: mobile/src/presentation/components/publicacion/EditorRecorridoPublicacion.tsx
import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import { Icono } from '../Icono';
import {
  contarCaracteresUnicode,
  limitarCaracteresUnicode,
} from '../../utils/TextoUnicode';

interface Props {
  descripcion: string;
  paradas: string[];
  nuevaParada: string;
  onDescripcionChange: (valor: string) => void;
  onNuevaParadaChange: (valor: string) => void;
  onAgregarParada: () => void;
  onEliminarParada: (indice: number) => void;
  deshabilitado?: boolean;
  onCampoEnfocado?: (target: number) => void;
  mostrarParadas?: boolean;
}

/** Edita la descripción del viaje y la lista ordenada de paradas intermedias. */
export function EditorRecorridoPublicacion({
  descripcion,
  paradas,
  nuevaParada,
  onDescripcionChange,
  onNuevaParadaChange,
  onAgregarParada,
  onEliminarParada,
  deshabilitado = false,
  onCampoEnfocado,
  mostrarParadas = true,
}: Props) {
  const normalizarParada = (valor: string) => valor.trim().replace(/\s+/g, ' ')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-AR');
  const paradaNormalizada = normalizarParada(nuevaParada);
  const paradaDuplicada = paradas.some(parada => normalizarParada(parada) === paradaNormalizada);
  const puedeAgregar = Boolean(paradaNormalizada) && !paradaDuplicada && paradas.length < 20;

  return (
    <View>
      <Text style={styles.etiqueta}>Información adicional</Text>
      <TextInput
        value={descripcion}
        onChangeText={valor => onDescripcionChange(limitarCaracteresUnicode(valor, 500))}
        placeholder="Equipaje, punto de encuentro, detalles..."
        placeholderTextColor={colors.textMuted}
        multiline
        onFocus={evento => onCampoEnfocado?.(evento.nativeEvent.target)}
        style={[styles.input, styles.multilinea]}
        accessibilityLabel="Información adicional del viaje"
        accessibilityHint="Podés agregar detalles del equipaje, el punto de encuentro u otra información útil. Máximo 500 caracteres Unicode."
        editable={!deshabilitado}
      />
      <Text style={styles.contadorDescripcion} accessibilityLiveRegion="polite">
        {contarCaracteresUnicode(descripcion)}/500 caracteres
      </Text>
      {mostrarParadas ? (
        <View style={styles.paradas}>
          <Text style={styles.etiqueta}>Paradas del recorrido (opcional)</Text>
          <Text style={styles.ayuda}>
            Podés definirlas antes de publicar y sumar otras durante el viaje.
          </Text>
          {paradas.map((parada, indice) => (
            <View key={`${parada}-${indice}`} style={styles.parada}>
              <Icono nombre="map-pin" color={colors.primaryDark} tamano={17} />
              <Text style={styles.nombreParada}>{indice + 1}. {parada}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Eliminar parada ${parada}`}
                disabled={deshabilitado}
                onPress={() => onEliminarParada(indice)}
                hitSlop={8}
                style={[styles.quitarParada, deshabilitado && styles.deshabilitado]}
              >
                <Icono nombre="x" color={colors.textMuted} tamano={17} />
              </Pressable>
            </View>
          ))}
          <View style={styles.agregarFila}>
            <View style={styles.campoParada}>
              <TextInput
                value={nuevaParada}
                onChangeText={valor => onNuevaParadaChange(limitarCaracteresUnicode(valor, 80))}
                placeholder="Localidad o punto de parada"
                placeholderTextColor={colors.textMuted}
                style={styles.input}
                onFocus={evento => onCampoEnfocado?.(evento.nativeEvent.target)}
                accessibilityLabel="Nueva parada del recorrido"
                accessibilityHint="Ingresá una localidad o punto de referencia. No se permiten paradas repetidas."
                editable={!deshabilitado}
                returnKeyType="done"
                onSubmitEditing={() => { if (!deshabilitado && puedeAgregar) onAgregarParada(); }}
              />
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Agregar parada al viaje"
              accessibilityState={{ disabled: deshabilitado || !puedeAgregar }}
              disabled={deshabilitado || !puedeAgregar}
              onPress={onAgregarParada}
              style={[styles.agregar, (!puedeAgregar || deshabilitado) && styles.deshabilitado]}
            >
              <Icono nombre="plus" color={colors.primaryDark} tamano={19} />
            </Pressable>
          </View>
          <View style={styles.pieParadas}>
            <Text style={styles.contador}>{paradas.length} de 20 paradas</Text>
            {paradaDuplicada ? <Text style={styles.avisoDuplicada}>Esa parada ya está en el recorrido.</Text> : null}
            {paradas.length >= 20 ? <Text style={styles.avisoDuplicada}>Alcanzaste el máximo de paradas.</Text> : null}
          </View>
        </View>
      ) : null}

    </View>
  );
}

const styles = StyleSheet.create({
  etiqueta: { color: colors.ink, fontWeight: '700', fontSize: 13, marginBottom: spacing.xs, marginTop: spacing.xs },
  ayuda: { color: colors.textMuted, fontSize: 12, lineHeight: 18, marginBottom: spacing.md },
  input: { borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.md, paddingVertical: spacing.md, fontSize: 14, color: colors.text, marginBottom: spacing.md, minHeight: 50, textAlignVertical: 'center', includeFontPadding: false },
  multilinea: { minHeight: 86, textAlignVertical: 'top' },
  paradas: { marginTop: spacing.sm, marginBottom: spacing.md, gap: spacing.sm },
  parada: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingLeft: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  nombreParada: { flex: 1, color: colors.text, fontSize: 14, lineHeight: 19 },
  agregarFila: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  campoParada: { flex: 1 },
  quitarParada: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: colors.background },
  agregar: { minWidth: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primarySoftBorder },
  deshabilitado: { opacity: 0.5 },
  contadorDescripcion: { color: colors.textMuted, fontSize: 11, lineHeight: 14, textAlign: 'right', marginTop: -spacing.sm, marginBottom: spacing.sm },
  pieParadas: { gap: 3, alignItems: 'flex-end' },
  contador: { color: colors.textMuted, fontSize: 11, textAlign: 'right' },
  avisoDuplicada: { color: colors.warning, fontSize: 11, lineHeight: 15, textAlign: 'right', fontWeight: '600' },
});
