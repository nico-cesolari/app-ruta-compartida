// Archivo: mobile/src/presentation/components/inicio/ModalSelectorLocalidadInicio.tsx
import type { Dispatch, SetStateAction } from 'react';
import {
  ActivityIndicator, Animated, Dimensions, Keyboard, Modal, Pressable, ScrollView,
  StyleSheet, Text, View,
} from 'react-native';
import ReanimatedAnimated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import type { EdgeInsets } from 'react-native-safe-area-context';
import type { PanResponderInstance } from 'react-native';
import { colors, spacing } from '../../../core/theme/design-system';
import { normalizarLocalidad } from '../../../core/utils/localidad';
import type { LocalidadArgentina } from '../LocalidadAutocomplete';
import type { Evento } from '../../../modules/eventos';
import { SelectorLocalidad } from '../LocalidadAutocomplete';
import { FilaLocalidad } from '../FilaLocalidad';
import { HojaInferior } from '../HojaInferior';
import { Icono } from '../Icono';
import { styles } from '../../styles/PantallaInicio.styles';
import { useIdioma } from '../../context/IdiomaContext';

interface SugerenciaLocalidadConViajes {
  localidad: LocalidadArgentina;
  cantidad: number;
}

interface Props {
  localidadEditando: 'origen' | 'destino' | null;
  setLocalidadEditando: Dispatch<SetStateAction<'origen' | 'destino' | null>>;
  setErrorUbicacion: Dispatch<SetStateAction<string | null>>;
  selectorModalListo: boolean;
  setSelectorModalListo: Dispatch<SetStateAction<boolean>>;
  colorFondo: string;
  alturaMaximaSelector: number;
  insets: EdgeInsets;
  alturaTecladoSelector: number;
  reducirMovimiento: boolean | null;
  panHandlers: PanResponderInstance['panHandlers'];
  rutaRechazada: boolean;
  origenSeleccionado: LocalidadArgentina | null;
  destinoSeleccionado: LocalidadArgentina | null;
  destinosIguales: boolean;
  selectorResetKey: number;
  desplazamientoRechazoRuta: Animated.Value;
  usandoUbicacion: boolean;
  usarUbicacionActual: () => Promise<LocalidadArgentina | null>;
  seleccionarLocalidad: (target: 'origen' | 'destino', localidad: LocalidadArgentina | null) => void;
  sugerenciasRapidasModal: LocalidadArgentina[];
  ubicacionUsuario: { latitud: number; longitud: number } | null;
  errorUbicacion: string | null;
  sugerenciasConViajes: SugerenciaLocalidadConViajes[];
  ciudadesFrecuentesModal: LocalidadArgentina[];
  secuenciaOrigenActiva: boolean;
  saltarSecuenciaOrigen: () => void;
  mostrarUbicacionActual?: boolean;
  valorAlternativoOrigen?: string | null;
  valorAlternativoDestino?: string | null;
  eventosInline?: Evento[];
  eventosCargandoInline?: boolean;
  errorEventosInline?: string | null;
  onBuscarEventosInline?: (target: 'origen' | 'destino', consulta: string) => void;
  onSeleccionarEventoInline?: (target: 'origen' | 'destino', evento: Evento) => void;
  onReintentarEventosInline?: () => void;
  onAbrirSelectorEventos?: (target: 'origen' | 'destino') => void;
  onSiguienteExtremo?: (target: 'origen' | 'destino') => void;
}

function nombreLocalidadVisible(localidad: LocalidadArgentina, traducir: (clave: string) => string): string {
  const normalizar = (valor: string) => valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-AR').trim();
  const nombre = normalizar(localidad.nombre);
  const provincia = normalizar(localidad.provincia);
  return nombre === 'cordoba' && (!provincia || provincia === 'cordoba')
    ? traducir('locality.cordobaCapital')
    : localidad.nombre;
}

/** Selector modal de origen/destino, sugerencias contextuales y acceso a ubicación actual. */
export function ModalSelectorLocalidadInicio({
  localidadEditando,
  setLocalidadEditando,
  setErrorUbicacion,
  selectorModalListo,
  setSelectorModalListo,
  colorFondo,
  alturaMaximaSelector,
  insets,
  alturaTecladoSelector,
  reducirMovimiento,
  panHandlers,
  rutaRechazada,
  origenSeleccionado,
  destinoSeleccionado,
  destinosIguales,
  selectorResetKey,
  desplazamientoRechazoRuta,
  usandoUbicacion,
  usarUbicacionActual,
  seleccionarLocalidad,
  sugerenciasRapidasModal,
  ubicacionUsuario,
  errorUbicacion,
  sugerenciasConViajes,
  ciudadesFrecuentesModal,
  secuenciaOrigenActiva,
  saltarSecuenciaOrigen,
  mostrarUbicacionActual = true,
  valorAlternativoOrigen = null,
  valorAlternativoDestino = null,
  eventosInline = [],
  eventosCargandoInline = false,
  errorEventosInline = null,
  onBuscarEventosInline,
  onSeleccionarEventoInline,
  onReintentarEventosInline,
  onAbrirSelectorEventos,
  onSiguienteExtremo,
}: Props) {
  const { t } = useIdioma();
  return (
            <Modal
              visible={localidadEditando !== null}
              transparent
              animationType="none"
              statusBarTranslucent
              onShow={() => setSelectorModalListo(true)}
              onRequestClose={() => { setLocalidadEditando(null); setErrorUbicacion(null); }}
            >
              <View style={[styles.selectorModalFondo, { backgroundColor: colorFondo }]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('locality.closeSelector')}
                  style={StyleSheet.absoluteFill}
                  onPress={() => { setLocalidadEditando(null); setErrorUbicacion(null); }}
                />
                <View style={styles.selectorModalContenido}>
                  <HojaInferior
                    visible={localidadEditando !== null}
                    onCerrar={() => { setLocalidadEditando(null); setErrorUbicacion(null); }}
                    cerrarAlArrastrar={false}
                    reducirMovimiento={Boolean(reducirMovimiento)}
                    style={[
                      styles.selectorModalSeguro,
                      {
                        // Anclar arriba, no al borde inferior redimensionable del modal: el teclado no mueve la tarjeta.
                        position: 'absolute',
                        top: Math.round(Dimensions.get('screen').height * 0.1),
                        left: 0,
                        right: 0,
                        height: alturaMaximaSelector,
                        maxHeight: alturaMaximaSelector,
                        minHeight: alturaMaximaSelector,
                        paddingBottom: insets.bottom,
                        paddingLeft: Math.max(spacing.md, insets.left + spacing.md),
                        paddingRight: Math.max(spacing.md, insets.right + spacing.md),
                      },
                    ]}
                  >
                  <View style={styles.selectorHandleZona} {...panHandlers}><View style={styles.selectorHandle} /></View>
                <View style={styles.selectorPanelInterior}>
                  <View style={styles.selectorLocalidadEncabezado}>
                    <View style={styles.selectorTitulos}>
                      <Text style={[styles.selectorTitulo, rutaRechazada && styles.textoRutaRechazado]}>
                        {localidadEditando === 'origen' ? t('locality.chooseOrigin') : t('locality.chooseDestination')}
                      </Text>
                      {localidadEditando === 'destino' && origenSeleccionado ? (
                        <Text style={styles.selectorSubtitulo} numberOfLines={1}>{t('locality.fromOrigin').replace('{name}', origenSeleccionado.nombre)}</Text>
                      ) : (
                        <Text style={styles.selectorSubtitulo}>{t('locality.searchArgentina')}</Text>
                      )}
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={t('locality.closeSelector')}
                      onPress={() => { setLocalidadEditando(null); setErrorUbicacion(null); Keyboard.dismiss(); }}
                      style={styles.selectorCerrar}
                    >
                      <Icono nombre="x" tamano={21} color={colors.ink} />
                    </Pressable>
                  </View>
                  <ScrollView
                    style={styles.selectorScroll}
                    contentContainerStyle={[styles.selectorContenido, { paddingBottom: Math.max(spacing.xl, alturaTecladoSelector + insets.bottom) }]}
                    keyboardShouldPersistTaps="always"
                    keyboardDismissMode="none"
                    showsVerticalScrollIndicator={false}
                  >
                    <Animated.View style={{ transform: [{ translateX: desplazamientoRechazoRuta }] }}>
                    <SelectorLocalidad
                      key={`${localidadEditando ?? 'origen'}-${selectorResetKey}`}
                      resetKey={selectorResetKey}
                      target={localidadEditando ?? 'origen'}
                      value={localidadEditando === 'origen' ? origenSeleccionado : destinoSeleccionado}
                      placeholder={t('locality.searchPlaceholder')}
                      icono="search"
                      mostrarIcono
                      rechazada={rutaRechazada}
                      mensajeError={rutaRechazada ? t('locality.duplicateError') : null}
                      valorAlternativo={localidadEditando === 'origen' ? valorAlternativoOrigen : valorAlternativoDestino}
                      eventosInline={eventosInline}
                      eventosCargandoInline={eventosCargandoInline}
                      errorEventosInline={errorEventosInline}
                      onBuscarEventosInline={(consulta, target) => onBuscarEventosInline?.(target, consulta)}
                      onSeleccionarEventoInline={onSeleccionarEventoInline
                        ? (evento, target) => onSeleccionarEventoInline(target, evento)
                        : undefined}
                      onReintentarEventosInline={onReintentarEventosInline}
                      onAbrirSelectorEventos={() => {
                        if (localidadEditando) onAbrirSelectorEventos?.(localidadEditando);
                      }}
                      contenidoDespuesDelCampo={mostrarUbicacionActual && localidadEditando === 'origen' ? (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={t('locality.useCurrent')}
                          accessibilityHint={t('locality.currentHint')}
                          accessibilityState={{ disabled: usandoUbicacion, busy: usandoUbicacion }}
                          disabled={usandoUbicacion}
                          onPress={() => { void usarUbicacionActual(); }}
                          style={({ pressed }) => [
                            styles.selectorUbicacion,
                            pressed && styles.selectorUbicacionPresionada,
                            usandoUbicacion && styles.botonDeshabilitado,
                          ]}
                        >
                          <View style={styles.selectorUbicacionIcono}>
                            {usandoUbicacion
                              ? <ActivityIndicator size="small" color={colors.primaryDark} />
                              : <Icono nombre="crosshair" tamano={18} color={colors.primaryDark} />}
                          </View>
                          <View style={styles.selectorLocalidadTexto}>
                            <Text style={styles.selectorLocalidadNombre}>{t('locality.useCurrent')}</Text>
                            <Text style={styles.selectorLocalidadDetalle}>{t('locality.useCurrentDescription')}</Text>
                          </View>
                          <Icono nombre="chevron-right" tamano={18} color={colors.textMuted} />
                        </Pressable>
                      ) : null}
                      onSeleccionar={(localidad, target) => seleccionarLocalidad(target, localidad)}
                      sugerenciasIniciales={sugerenciasRapidasModal}
                      ubicacionReferencia={ubicacionUsuario}
                      enfocarAlAbrir={selectorModalListo}
                      onSiguiente={() => {
                        if (localidadEditando === 'origen' && origenSeleccionado) {
                          setLocalidadEditando('destino');
                          onSiguienteExtremo?.('destino');
                        }
                        else if (localidadEditando === 'destino' && destinoSeleccionado && !destinosIguales) setLocalidadEditando(null);
                      }}
                    />
                    </Animated.View>
      
                    {errorUbicacion && localidadEditando === 'origen' ? (
                      <ReanimatedAnimated.View entering={FadeIn.duration(180)} style={styles.errorUbicacionPanel}>
                        <Icono nombre="alert-circle" tamano={17} color={colors.danger} />
                        <View style={styles.errorUbicacionContenido}>
                          <Text style={styles.errorUbicacionTexto}>{errorUbicacion}</Text>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={t('locality.retryLocation')}
                            accessibilityState={{ disabled: usandoUbicacion, busy: usandoUbicacion }}
                            onPress={() => { void usarUbicacionActual(); }}
                            disabled={usandoUbicacion}
                            style={styles.reintentarUbicacion}
                          >
                            {usandoUbicacion
                              ? <ActivityIndicator size="small" color={colors.danger} />
                              : <Icono nombre="rotate-cw" tamano={14} color={colors.danger} />}
                            <Text style={styles.reintentarUbicacionTexto}>{t('locality.retry')}</Text>
                          </Pressable>
                        </View>
                      </ReanimatedAnimated.View>
                    ) : null}
      
                    {sugerenciasConViajes.length ? (
                      <View style={styles.selectorSeccion}>
                        <Text style={styles.selectorSeccionTitulo}>
                          {localidadEditando === 'destino' && origenSeleccionado
                            ? t('locality.destinationsFrom').replace('{name}', origenSeleccionado.nombre)
                            : t('locality.availableCities')}
                        </Text>
                        <View style={styles.listaSugerenciasLocalidad}>
                          {sugerenciasConViajes.map((sugerencia, indice) => (
                            <ReanimatedAnimated.View
                              key={sugerencia.localidad.id}
                              entering={FadeInDown.delay(indice * 45).duration(280).springify()}
                            >
                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={(sugerencia.cantidad === 1
                                  ? t('locality.selectAvailableTrip')
                                  : t('locality.selectAvailableTrips').replace('{count}', String(sugerencia.cantidad)))
                                  .replace('{name}', nombreLocalidadVisible(sugerencia.localidad, t) + (
                                    sugerencia.localidad.provincia
                                    && normalizarLocalidad(sugerencia.localidad.nombre) !== normalizarLocalidad(sugerencia.localidad.provincia)
                                      ? ', ' + sugerencia.localidad.provincia
                                      : ''
                                  ))}
                                onPress={() => { if (localidadEditando) seleccionarLocalidad(localidadEditando, sugerencia.localidad); }}
                                style={({ pressed }) => [styles.filaSugerenciaLocalidad, pressed && styles.selectorUbicacionPresionada]}
                              >
                                <View style={styles.sugerenciaLocalidadIcono}>
                                  <Icono nombre="map-pin" tamano={16} color={colors.primaryDark} />
                                </View>
                                <View style={styles.sugerenciaLocalidadTexto}>
                                  <Text style={styles.chipCiudadFrecuenteTexto}>{nombreLocalidadVisible(sugerencia.localidad, t)}</Text>
                                  {sugerencia.localidad.provincia
                                    && normalizarLocalidad(sugerencia.localidad.nombre) !== normalizarLocalidad(sugerencia.localidad.provincia) ? (
                                    <Text style={styles.selectorLocalidadDetalle}>{sugerencia.localidad.provincia}</Text>
                                  ) : null}
                                </View>
                                <View style={styles.conteoViajesSugerencia}>
                                  <Text style={styles.conteoViajesSugerenciaTexto}>
                                    {sugerencia.cantidad === 1
                                      ? t('locality.tripOne')
                                      : t('locality.tripMany').replace('{count}', String(sugerencia.cantidad))}
                                  </Text>
                                </View>
                              </Pressable>
                            </ReanimatedAnimated.View>
                          ))}
                        </View>
                      </View>
                    ) : null}
      
                    {ciudadesFrecuentesModal.length ? (
                      <View style={styles.selectorSeccion}>
                        <Text style={styles.selectorSeccionTitulo}>{t('locality.frequentCities')}</Text>
                        <View style={styles.listaSugerenciasLocalidad}>
                          {ciudadesFrecuentesModal.map(localidad => (
                            <FilaLocalidad
                              key={localidad.id}
                              localidad={localidad}
                              onPress={() => { if (localidadEditando) seleccionarLocalidad(localidadEditando, localidad); }}
                            />
                          ))}
                        </View>
                      </View>
                    ) : null}
                  </ScrollView>
                </View>
                  </HojaInferior>
                </View>
                {secuenciaOrigenActiva ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('locality.skipTransition')}
                    style={[StyleSheet.absoluteFill, { zIndex: 1000, elevation: 1000 }]}
                    onPress={saltarSecuenciaOrigen}
                  />
                ) : null}
              </View>
      </Modal>
  );
}
