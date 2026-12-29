// Archivo: mobile/src/presentation/components/publicacion/SelectorEventoPublicacion.tsx
import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { Evento } from '../../../modules/eventos';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import { BotonAccion } from '../BotonAccion';
import { Icono } from '../Icono';
import { limitarCaracteresUnicode } from '../../utils/TextoUnicode';
import { EstadoVacio } from '../EstadoVacio';
import { ErrorBanner } from '../errors/BannerError';
import { ScreenContainer } from '../ScreenContainer';
import { SkeletonLista } from '../SkeletonLista';

interface Props {
  visible: boolean;
  busqueda: string;
  eventos: Evento[];
  cargando: boolean;
  error: string | null;
  onBuscar: (valor: string) => void;
  onReintentar: () => void;
  onSeleccionar: (evento: Evento) => void;
  onCrear: () => void;
  onCerrar: () => void;
}

/** Búsqueda y selección de eventos usados como extremos del recorrido. */
export function SelectorEventoPublicacion({
  visible,
  busqueda,
  eventos,
  cargando,
  error,
  onBuscar,
  onReintentar,
  onSeleccionar,
  onCrear,
  onCerrar,
}: Props) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCerrar}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScreenContainer>
          <View style={styles.cabecera}>
            <Text style={styles.titulo}>Elegir evento</Text>
            <BotonAccion label="Cerrar" onPress={onCerrar} variante="texto" />
          </View>

          <View style={styles.busquedaContenedor}>
            <Icono nombre="search" tamano={18} color={colors.primary} />
            <TextInput
              value={busqueda}
              onChangeText={valor => onBuscar(limitarCaracteresUnicode(valor, 120))}
              placeholder="Buscar evento por nombre o ubicación"
              placeholderTextColor={colors.textMuted}
              style={styles.busqueda}
              accessibilityLabel="Buscar evento por nombre o ubicación"
              returnKeyType="search"
              autoCapitalize="sentences"
            />
            {busqueda.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Limpiar búsqueda de eventos"
                onPress={() => onBuscar('')}
                hitSlop={8}
                style={styles.limpiarBusqueda}
              >
                <Icono nombre="x" tamano={17} color={colors.textMuted} />
              </Pressable>
            ) : null}
          </View>

          {error ? (
            <ErrorBanner mensaje={error} accionTitulo="Reintentar" onAccion={onReintentar} />
          ) : cargando ? (
            <SkeletonLista cantidad={4} variante="tarjeta" />
          ) : (
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.listaEventos}>
              {eventos.map(evento => (
                <Pressable
                  key={evento.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Seleccionar evento ${evento.nombre}, ${evento.ubicacion}`}
                  onPress={() => onSeleccionar(evento)}
                  style={({ pressed }) => [styles.evento, pressed && styles.eventoPresionado]}
                >
                  <View style={styles.eventoIcono}>
                    <Icono nombre="calendar" tamano={17} color={colors.primaryDark} />
                  </View>
                  <View style={styles.eventoDatos}>
                    <Text style={styles.eventoNombre} numberOfLines={2}>{evento.nombre}</Text>
                    <View style={styles.eventoUbicacionFila}>
                      <Icono nombre="map-pin" tamano={13} color={colors.textMuted} />
                      <Text style={styles.eventoUbicacion} numberOfLines={2}>{evento.ubicacion}</Text>
                    </View>
                  </View>
                  <Icono nombre="chevron-right" tamano={18} color={colors.textMuted} />
                </Pressable>
              ))}
              {eventos.length === 0 ? (
                <EstadoVacio icono="calendar" titulo="No hay eventos con ese nombre." />
              ) : null}
            </ScrollView>
          )}

          <BotonAccion
            label="＋ Crear evento"
            onPress={onCrear}
            variante="principal"
            anchoCompleto
          />
        </ScreenContainer>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  cabecera: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  titulo: { color: colors.ink, fontSize: 20, lineHeight: 26, fontWeight: '800', letterSpacing: -0.3 },
  busquedaContenedor: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.md, marginBottom: spacing.md },
  busqueda: { flex: 1, minWidth: 0, minHeight: 50, paddingVertical: spacing.sm, fontSize: 14, color: colors.text },
  limpiarBusqueda: { width: 34, height: 34, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  listaEventos: { paddingBottom: spacing.md, gap: spacing.sm },
  evento: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.surface, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border },
  eventoPresionado: { backgroundColor: colors.primarySoft, borderColor: colors.primarySoftBorder, opacity: 0.9 },
  eventoIcono: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  eventoDatos: { flex: 1, minWidth: 0, gap: 5 },
  eventoNombre: { color: colors.ink, fontSize: 14, lineHeight: 19, fontWeight: '700' },
  eventoUbicacionFila: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  eventoUbicacion: { flex: 1, color: colors.textMuted, fontSize: 12, lineHeight: 17 },
});
