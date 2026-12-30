// Archivo: mobile/src/presentation/components/publicacion/SelectorEventoPublicacion.tsx
import React from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import type { Evento } from '../../../modules/eventos';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import { BotonPrincipal } from '../BotonPrincipal';
import { Encabezado } from '../Encabezado';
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

/** Pantalla de búsqueda y selección de eventos del recorrido. */
export function SelectorEventoPublicacion({
  visible, busqueda, eventos, cargando, error, onBuscar, onReintentar, onSeleccionar, onCrear, onCerrar,
}: Props) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onCerrar}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScreenContainer edges={['top', 'left', 'right', 'bottom']} sinPaddingInferior={false}>
          <View style={styles.pantalla}>
            <Encabezado titulo="Elegir evento" subtitulo="Buscá un evento o creá uno nuevo." onVolver={onCerrar} />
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
                autoCorrect={false}
              />
              {busqueda.length > 0 ? (
                <Pressable accessibilityRole="button" accessibilityLabel="Limpiar búsqueda de eventos"
                  onPress={() => onBuscar('')} hitSlop={8} style={styles.limpiarBusqueda}>
                  <Icono nombre="x" tamano={17} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </View>

            <View style={styles.resultados}>
              {error ? (
                <ErrorBanner mensaje={error} accionTitulo="Reintentar" onAccion={onReintentar} />
              ) : cargando ? (
                <ScrollView style={styles.lista} contentContainerStyle={styles.listaEventos} keyboardShouldPersistTaps="handled">
                  <SkeletonLista cantidad={4} variante="tarjeta" />
                </ScrollView>
              ) : (
                <ScrollView style={styles.lista} contentContainerStyle={styles.listaEventos}
                  keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                  {eventos.map(evento => (
                    <Pressable key={evento.id} accessibilityRole="button"
                      accessibilityLabel={`Seleccionar evento ${evento.nombre}, ${evento.ubicacion}`}
                      onPress={() => onSeleccionar(evento)}
                      style={({ pressed }) => [styles.evento, pressed && styles.eventoPresionado]}>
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
                  {eventos.length === 0 ? <EstadoVacio icono="calendar" titulo="No hay eventos con ese nombre." /> : null}
                </ScrollView>
              )}
            </View>

            <View style={styles.footer}>
              <BotonPrincipal
                titulo="Crear evento"
                onPress={onCrear}
                leadingIcon={<Icono nombre="plus" tamano={17} color={colors.onPrimary} />}
                style={styles.botonCrear}
              />
            </View>
          </View>
        </ScreenContainer>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pantalla: { flex: 1, minHeight: 0 },
  busquedaContenedor: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.md, marginBottom: spacing.md },
  busqueda: { flex: 1, minWidth: 0, minHeight: 50, paddingVertical: spacing.sm, fontSize: 14, color: colors.text },
  limpiarBusqueda: { width: 34, height: 34, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  resultados: { flex: 1, minHeight: 0 },
  lista: { flex: 1, minHeight: 0 },
  listaEventos: { paddingBottom: spacing.md, gap: spacing.sm },
  evento: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.surface, padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border },
  eventoPresionado: { backgroundColor: colors.primarySoft, borderColor: colors.primarySoftBorder, opacity: 0.9 },
  eventoIcono: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  eventoDatos: { flex: 1, minWidth: 0, gap: 5 },
  eventoNombre: { color: colors.ink, fontSize: 14, lineHeight: 19, fontWeight: '700' },
  eventoUbicacionFila: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  eventoUbicacion: { flex: 1, color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  footer: { paddingTop: spacing.md },
  botonCrear: { minHeight: 54 },
});
