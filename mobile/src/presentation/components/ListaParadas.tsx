// Archivo: mobile/src/presentation/components/ListaParadas.tsx
/**
 * Lista visual e interactiva de paradas dentro del seguimiento del viaje.
 * Mantiene separadas la presentación de la lista y la orquestación de API.
 */
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, dimensions, fontSize, radius, spacing } from '../../core/theme/theme';
import type { ParadaViajeDto } from '../../data/datasources/ViajesApi';
import { Icono } from './Icono';

interface Props {
  paradas: ParadaViajeDto[];
  puedeEditar: boolean;
  guardando: boolean;
  nuevaParada: string;
  onCambiarNuevaParada: (valor: string) => void;
  onAgregar: () => void;
  onActualizar: (parada: ParadaViajeDto) => void;
  onQuitar: (parada: ParadaViajeDto) => void;
  mostrarAyudaConductor?: boolean;
}

/** Renderiza paradas y controles según el rol y el estado actual del viaje. */
export function ListaParadas({
  paradas,
  puedeEditar,
  guardando,
  nuevaParada,
  onCambiarNuevaParada,
  onAgregar,
  onActualizar,
  onQuitar,
  mostrarAyudaConductor = false,
}: Props) {
  return (
    <View style={styles.contenedor}>
      <View style={styles.encabezado}>
        <View style={styles.iconoEncabezado}>
          <Icono nombre="map-pin" tamano={18} color={colors.primaryDark} />
        </View>
        <View style={styles.encabezadoTexto}>
          <Text style={styles.titulo}>Paradas del recorrido</Text>
          <Text style={styles.subtitulo}>
            {paradas.length
              ? `${paradas.length} ${paradas.length === 1 ? 'parada' : 'paradas'} planificadas`
              : 'Sin paradas agregadas'}
          </Text>
        </View>
      </View>

      {paradas.length ? paradas.map((parada, indice) => (
        <View key={parada.id} style={styles.filaParada}>
          <View style={[
            styles.numeroParada,
            parada.estado === 'completada' && styles.numeroParadaCompletada,
          ]}>
            {parada.estado === 'completada'
              ? <Icono nombre="check" tamano={14} color={colors.success} />
              : <Text style={styles.numeroParadaTexto}>{indice + 1}</Text>}
          </View>
          <View style={styles.detalleParada}>
            <Text style={styles.nombreParada}>{parada.nombre}</Text>
            <Text style={[
              styles.estadoParada,
              parada.estado === 'completada' && styles.estadoParadaCompletada,
            ]}>
              {parada.estado === 'completada' ? 'Parada completada' : 'Pendiente'}
            </Text>
          </View>
          {puedeEditar ? (
            <View style={styles.accionesParada}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={parada.estado === 'completada'
                  ? `Reabrir parada ${parada.nombre}`
                  : `Marcar completada ${parada.nombre}`}
                accessibilityState={{ disabled: guardando, busy: guardando }}

                disabled={guardando}
                onPress={() => onActualizar(parada)}
                style={({ pressed }) => [styles.accionEstado, pressed && styles.presionado]}
              >
                <Icono nombre={parada.estado === 'completada' ? 'rotate-ccw' : 'check'} tamano={15} color={colors.primaryDark} />
              </Pressable>
              {parada.estado !== 'completada' ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Eliminar parada ${parada.nombre}`}
                  accessibilityState={{ disabled: guardando, busy: guardando }}

                  disabled={guardando}
                  onPress={() => onQuitar(parada)}
                  style={({ pressed }) => [styles.accionEliminar, pressed && styles.presionado]}
                >
                  <Icono nombre="trash-2" tamano={15} color={colors.danger} />
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>
      )) : (
        <Text style={styles.vacio}>
          El conductor puede agregar puntos de encuentro, escalas o lugares para recoger pasajeros.
        </Text>
      )}

      {puedeEditar ? (
        <View style={styles.filaAgregar}>
          <TextInput
            value={nuevaParada}
            onChangeText={onCambiarNuevaParada}
            placeholder="Agregar localidad o punto"
            placeholderTextColor={colors.textMuted}
            maxLength={160}
            returnKeyType="done"
            onSubmitEditing={onAgregar}
            style={styles.input}
            accessibilityLabel="Nombre de la nueva parada"
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Guardar nueva parada"
            accessibilityState={{ disabled: guardando || nuevaParada.trim().length < 2, busy: guardando }}

            disabled={guardando || nuevaParada.trim().length < 2}
            onPress={onAgregar}
            style={({ pressed }) => [
              styles.botonAgregar,
              (guardando || nuevaParada.trim().length < 2) && styles.deshabilitado,
              pressed && styles.presionado,
            ]}
          >
            {guardando
              ? <ActivityIndicator size="small" color={colors.onPrimary} />
              : <Icono nombre="plus" tamano={18} color={colors.onPrimary} />}
          </Pressable>
        </View>
      ) : null}
      {mostrarAyudaConductor ? (
        <Text style={styles.ayuda}>
          Podés cargar paradas antes de iniciar el seguimiento y sumar otras durante el recorrido.
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    marginTop: spacing.mdPlus,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    gap: spacing.smPlus,
  },
  encabezado: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  iconoEncabezado: {
    width: dimensions.iconSurface,
    height: dimensions.iconSurface,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  encabezadoTexto: { flex: 1, minWidth: 0 },
  titulo: { color: colors.ink, fontSize: fontSize.md, fontWeight: '700' },
  subtitulo: { color: colors.textMuted, fontSize: fontSize.xs },
  filaParada: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  numeroParada: {
    width: dimensions.iconCompact,
    height: dimensions.iconCompact,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  numeroParadaCompletada: { backgroundColor: colors.successBg },
  numeroParadaTexto: { color: colors.primaryDark, fontSize: fontSize.xs, fontWeight: '700' },
  detalleParada: { flex: 1, minWidth: 0 },
  nombreParada: { color: colors.ink, fontSize: fontSize.sm, fontWeight: '600' },
  estadoParada: { color: colors.textMuted, fontSize: fontSize.xs, marginTop: spacing.xs / 2 },
  estadoParadaCompletada: { color: colors.success },
  accionesParada: { flexDirection: 'row', gap: spacing.xs },
  accionEstado: {
    width: 44,
    height: 44,
    minWidth: 44,
    minHeight: 44,
    borderRadius: radius.sm,
    padding: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  accionEliminar: {
    width: 44,
    height: 44,
    minWidth: 44,
    minHeight: 44,
    borderRadius: radius.sm,
    padding: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.dangerBg,
  },
  filaAgregar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  input: {
    flex: 1,
    minHeight: dimensions.touchTarget,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.smPlus,
    borderWidth: 1,
    borderColor: colors.border,
    color: colors.ink,
    backgroundColor: colors.background,
    fontSize: fontSize.sm,
  },
  botonAgregar: {
    width: 44,
    height: 44,
    minWidth: 44,
    minHeight: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryAction,
  },
  vacio: { color: colors.textMuted, fontSize: fontSize.xs, lineHeight: fontSize.md + spacing.xs },
  ayuda: { color: colors.textMuted, fontSize: fontSize.xs, lineHeight: fontSize.md + spacing.xs },
  deshabilitado: { opacity: 0.5 },
  presionado: { opacity: 0.78 },
});
