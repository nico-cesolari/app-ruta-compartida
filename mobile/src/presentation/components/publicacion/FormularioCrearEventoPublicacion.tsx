// Archivo: mobile/src/presentation/components/publicacion/FormularioCrearEventoPublicacion.tsx
import React, { useState } from 'react';
import {
  Keyboard,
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
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import type { LocalidadArgentina } from '../../../modules/localidades';
import type { SugerenciaUbicacionPublicacionDto, UbicacionPublicacionDto } from '../../../modules/viajes';
import { CalendarPicker } from '../CalendarPicker';
import { BotonPrincipal } from '../BotonPrincipal';
import { Encabezado } from '../Encabezado';
import { Icono } from '../Icono';
import { ScreenContainer } from '../ScreenContainer';
import { SelectorUbicacionPublicacion } from './SelectorUbicacionPublicacion';

interface Props {
  visible: boolean;
  nombre: string;
  ubicacion: string;
  direccion: string;
  localidad: LocalidadArgentina | null;
  fecha: string;
  guardando: boolean;
  buscarUbicaciones: (consulta: string) => Promise<SugerenciaUbicacionPublicacionDto[]>;
  obtenerDetalleUbicacion: (placeId: string) => Promise<UbicacionPublicacionDto>;
  obtenerUbicacionPorCoordenadas: (latitud: number, longitud: number) => Promise<UbicacionPublicacionDto>;
  onNombreChange: (valor: string) => void;
  onFechaChange: (valor: string) => void;
  onSeleccionarUbicacion: (localidad: LocalidadArgentina, direccion: string) => void;
  onCrear: () => void;
  onCerrar: () => void;
}

/** Pantalla completa para completar los datos de un evento y elegir su punto exacto. */
export function FormularioCrearEventoPublicacion({
  visible, nombre, ubicacion, direccion, localidad, fecha, guardando,
  buscarUbicaciones, obtenerDetalleUbicacion, obtenerUbicacionPorCoordenadas,
  onNombreChange, onFechaChange, onSeleccionarUbicacion, onCrear, onCerrar,
}: Props) {
  const [selectorUbicacionVisible, setSelectorUbicacionVisible] = useState(false);
  const puedeCrear = nombre.trim().length >= 2 && Boolean(localidad) && Boolean(ubicacion.trim()) && !guardando;

  const confirmarUbicacion = (nuevaLocalidad: LocalidadArgentina, nuevaDireccion: string) => {
    onSeleccionarUbicacion(nuevaLocalidad, nuevaDireccion);
    setSelectorUbicacionVisible(false);
  };

  return (
    <>
      <Modal
        visible={visible && !selectorUbicacionVisible}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={onCerrar}
      >
        <SafeAreaProvider>
          <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
            <ScreenContainer edges={['top', 'left', 'right', 'bottom']} sinPaddingInferior={false}>
              <View style={styles.pantalla}>
                <Encabezado
                  titulo="Crear evento"
                  subtitulo="Completá los datos y marcá dónde se realiza."
                  onVolver={onCerrar}
                />

                <ScrollView
                  style={styles.scroll}
                  contentContainerStyle={styles.contenido}
                  keyboardShouldPersistTaps="handled"
                  automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
                  showsVerticalScrollIndicator={false}
                >
                  <View style={styles.campo}>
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
                      returnKeyType="next"
                    />
                  </View>

                  <View style={styles.campo}>
                    <Text style={styles.etiqueta}>Ubicación del evento</Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={localidad ? `Cambiar ubicación: ${ubicacion}` : 'Elegir ubicación del evento'}
                      onPress={() => {
                        Keyboard.dismiss();
                        setSelectorUbicacionVisible(true);
                      }}
                      style={({ pressed }) => [styles.selectorUbicacion, pressed && styles.presionado]}
                    >
                      <View style={styles.iconoUbicacion}>
                        <Icono nombre="map-pin" tamano={19} color={colors.primaryDark} />
                      </View>
                      <View style={styles.textosUbicacion}>
                        <Text style={[styles.valorUbicacion, !localidad && styles.placeholder]} numberOfLines={2}>
                          {localidad ? ubicacion : 'Buscar calle, localidad o dirección'}
                        </Text>
                        <Text style={styles.ayudaUbicacion}>
                          {localidad ? 'Podés volver a ajustar el punto en el mapa.' : 'Vas a poder mover el mapa y ajustar el punto exacto.'}
                        </Text>
                      </View>
                      <Icono nombre="chevron-right" tamano={19} color={colors.textMuted} />
                    </Pressable>
                  </View>

                  <View style={styles.campo}>
                    <Text style={styles.etiqueta}>Fecha del evento (opcional)</Text>
                    <CalendarPicker
                      fecha={fecha}
                      permitirRango={false}
                      placeholder="Elegir día del evento"
                      onChange={seleccion => onFechaChange(seleccion.fecha)}
                    />
                  </View>
                </ScrollView>

                <View style={styles.footer}>
                  {!localidad ? <Text style={styles.avisoUbicacion}>Elegí una dirección en el mapa para poder crear el evento.</Text> : null}
                  <BotonPrincipal
                    titulo={guardando ? 'Creando evento…' : 'Crear y seleccionar'}
                    onPress={onCrear}
                    deshabilitado={!puedeCrear}
                    cargando={guardando}
                    style={styles.botonCrear}
                  />
                </View>
              </View>
            </ScreenContainer>
          </KeyboardAvoidingView>
        </SafeAreaProvider>
      </Modal>

      <SelectorUbicacionPublicacion
        visible={visible && selectorUbicacionVisible}
        titulo="Elegí la ubicación del evento"
        localidadInicial={localidad}
        direccionInicial={direccion}
        buscarUbicaciones={buscarUbicaciones}
        obtenerDetalle={obtenerDetalleUbicacion}
        obtenerPorCoordenadas={obtenerUbicacionPorCoordenadas}
        onCerrar={() => setSelectorUbicacionVisible(false)}
        onConfirmar={confirmarUbicacion}
      />
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pantalla: { flex: 1, minHeight: 0 },
  scroll: { flex: 1, minHeight: 0 },
  contenido: { gap: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.lg },
  campo: { gap: spacing.sm },
  etiqueta: { color: colors.ink, fontSize: 14, lineHeight: 19, fontWeight: '800' },
  input: { minHeight: 54, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, color: colors.text, fontSize: 15 },
  selectorUbicacion: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  presionado: { backgroundColor: colors.primarySoft },
  iconoUbicacion: { width: 42, height: 42, flexShrink: 0, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  textosUbicacion: { flex: 1, minWidth: 0, gap: 3 },
  valorUbicacion: { color: colors.ink, fontSize: 14, lineHeight: 19, fontWeight: '700' },
  placeholder: { color: colors.textMuted, fontWeight: '500' },
  ayudaUbicacion: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  footer: { paddingTop: spacing.md, gap: spacing.xs },
  avisoUbicacion: { color: colors.textMuted, fontSize: 12, lineHeight: 17, textAlign: 'center' },
  botonCrear: { minHeight: 54 },
});
