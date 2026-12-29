// Archivo: mobile/src/presentation/components/publicacion/ParadasSugeridasPublicacion.tsx
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import type { LocalidadArgentina } from '../../../modules/localidades';
import { Icono } from '../Icono';
import { limitarCaracteresUnicode } from '../../utils/TextoUnicode';

interface Props {
  sugerencias: LocalidadArgentina[];
  seleccionadas: string[];
  onAlternar: (nombre: string) => void;
  onAgregar: (nombre: string) => boolean;
  onEliminar: (indice: number) => void;
}

/** Permite elegir ciudades del recorrido y agregar una parada manual. */
export function ParadasSugeridasPublicacion({ sugerencias, seleccionadas, onAlternar, onAgregar, onEliminar }: Props) {
  const [nuevaCiudad, setNuevaCiudad] = useState('');
  const agregadas = new Set(seleccionadas.map(valor => valor.trim().toLocaleLowerCase('es-AR')));

  return (
    <View style={styles.contenedor}>
      {sugerencias.length ? (
        <View style={styles.lista}>
          {sugerencias.map(ciudad => {
            const seleccionada = agregadas.has(ciudad.nombre.trim().toLocaleLowerCase('es-AR'))
              || agregadas.has(ciudad.etiqueta.trim().toLocaleLowerCase('es-AR'));
            return (
              <Pressable
                key={ciudad.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: seleccionada }}
                onPress={() => onAlternar(ciudad.etiqueta)}
                style={[styles.fila, seleccionada && styles.filaActiva]}
              >
                <View style={styles.filaIcono}>
                  <Icono nombre="map-pin" tamano={17} color={seleccionada ? colors.primaryDark : colors.textMuted} />
                </View>
                <View style={styles.textos}>
                  <Text style={styles.nombre}>{ciudad.nombre}</Text>
                  {ciudad.provincia ? <Text style={styles.provincia}>{ciudad.provincia}</Text> : null}
                </View>
                <Icono nombre={seleccionada ? 'check-circle' : 'plus-circle'} tamano={20} color={seleccionada ? colors.primaryDark : colors.textMuted} />
              </Pressable>
            );
          })}
        </View>
      ) : (
        <View style={styles.sinSugerencias}>
          <Icono nombre="map" tamano={20} color={colors.textMuted} />
          <Text style={styles.sinSugerenciasTexto}>No hay localidades sugeridas. Podés agregar una.</Text>
        </View>
      )}

      <View style={styles.agregarBloque}>
        <Text style={styles.etiqueta}>Otra localidad</Text>
        <View style={styles.agregarFila}>
          <TextInput
            value={nuevaCiudad}
            onChangeText={valor => setNuevaCiudad(limitarCaracteresUnicode(valor, 80))}
            placeholder="Nombre de la localidad"
            placeholderTextColor={colors.textMuted}
            style={styles.input}
            returnKeyType="done"
            onSubmitEditing={() => {
              if (onAgregar(nuevaCiudad)) setNuevaCiudad('');
            }}
            accessibilityLabel="Nombre de otra ciudad para agregar como parada"
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Agregar ciudad"
            disabled={nuevaCiudad.trim().length < 2 || seleccionadas.length >= 20}
            onPress={() => { if (onAgregar(nuevaCiudad)) setNuevaCiudad(''); }}
            style={[styles.botonAgregar, (nuevaCiudad.trim().length < 2 || seleccionadas.length >= 20) && styles.deshabilitado]}
          >
            <Icono nombre="plus" tamano={19} color={colors.primaryDark} />
          </Pressable>
        </View>
      </View>

      {seleccionadas.length ? (
        <View style={styles.seleccionadas}>
          <Text style={styles.etiqueta}>Paradas elegidas</Text>
          {seleccionadas.map((nombre, indice) => (
            <View key={nombre + indice} style={styles.filaSeleccionada}>
              <Text style={styles.nombreSeleccionado}>{indice + 1}. {nombre}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Quitar parada ${nombre}`}
                onPress={() => onEliminar(indice)}
                hitSlop={8}
                style={styles.quitar}
              >
                <Icono nombre="x" tamano={17} color={colors.textMuted} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      {seleccionadas.length >= 20 ? <Text style={styles.contador}>Máximo de 20 paradas.</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { gap: spacing.md },
  lista: { gap: spacing.xs },
  fila: { minHeight: 65, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  filaActiva: { borderColor: colors.primarySoftBorder, backgroundColor: colors.primarySoft },
  filaIcono: { width: 34, height: 34, borderRadius: 11, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' },
  textos: { flex: 1, minWidth: 0, gap: 2 },
  nombre: { color: colors.ink, fontSize: 14, lineHeight: 19, fontWeight: '800' },
  provincia: { color: colors.textMuted, fontSize: 11, lineHeight: 15 },
  sinSugerencias: { minHeight: 74, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface },
  sinSugerenciasTexto: { flex: 1, color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  agregarBloque: { gap: spacing.xs, marginTop: spacing.sm },
  etiqueta: { color: colors.ink, fontSize: 13, fontWeight: '800' },
  agregarFila: { flexDirection: 'row', gap: spacing.xs },
  input: { flex: 1, minHeight: 50, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, color: colors.ink, paddingHorizontal: spacing.md, textAlignVertical: 'center', includeFontPadding: false },
  botonAgregar: { width: 50, height: 50, borderRadius: radius.md, backgroundColor: colors.primarySoft, justifyContent: 'center', alignItems: 'center' },
  deshabilitado: { opacity: 0.45 },
  seleccionadas: { gap: spacing.xs, marginTop: spacing.sm },
  filaSeleccionada: { minHeight: 46, flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  nombreSeleccionado: { flex: 1, color: colors.text, fontSize: 13, lineHeight: 18 },
  quitar: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  contador: { color: colors.textMuted, fontSize: 11, textAlign: 'right' },
});
