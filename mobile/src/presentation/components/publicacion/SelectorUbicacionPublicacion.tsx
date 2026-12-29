// Archivo: mobile/src/presentation/components/publicacion/SelectorUbicacionPublicacion.tsx
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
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
import Constants from 'expo-constants';
import MapView, { PROVIDER_GOOGLE, type Region } from 'react-native-maps';
import { colors, mapStyles, radius, spacing } from '../../../core/theme/theme';
import { limitarCaracteresUnicode } from '../../utils/TextoUnicode';
import type {
  SugerenciaUbicacionPublicacionDto,
  UbicacionPublicacionDto,
} from '../../../modules/viajes';
import type { LocalidadArgentina } from '../../../modules/localidades';
import { Icono } from '../Icono';
import { BotonPrincipal } from '../BotonPrincipal';
import { BotonVolver } from '../BotonVolver';

interface Props {
  visible: boolean;
  titulo: string;
  localidadInicial: LocalidadArgentina | null;
  direccionInicial: string;
  buscarUbicaciones: (consulta: string) => Promise<SugerenciaUbicacionPublicacionDto[]>;
  obtenerDetalle: (placeId: string) => Promise<UbicacionPublicacionDto>;
  obtenerPorCoordenadas: (latitud: number, longitud: number) => Promise<UbicacionPublicacionDto>;
  onCerrar: () => void;
  onConfirmar: (localidad: LocalidadArgentina, direccion: string) => void;
}

const REGION_INICIAL: Region = {
  latitude: -31.4177,
  longitude: -64.1896,
  latitudeDelta: 0.035,
  longitudeDelta: 0.035,
};

function convertirLocalidad(ubicacion: UbicacionPublicacionDto): LocalidadArgentina {
  return {
    id: ubicacion.id,
    nombre: ubicacion.nombre,
    provincia: ubicacion.provincia,
    etiqueta: ubicacion.etiqueta,
    latitud: ubicacion.latitud,
    longitud: ubicacion.longitud,
  };
}

function regionPara(localidad: LocalidadArgentina | null): Region {
  if (localidad?.latitud === undefined || localidad.longitud === undefined) return REGION_INICIAL;
  return {
    latitude: localidad.latitud,
    longitude: localidad.longitud,
    latitudeDelta: 0.012,
    longitudeDelta: 0.012,
  };
}

/** Busca una dirección y permite ajustar el punto exacto con el mapa. */
export function SelectorUbicacionPublicacion({
  visible,
  titulo,
  localidadInicial,
  direccionInicial,
  buscarUbicaciones,
  obtenerDetalle,
  obtenerPorCoordenadas,
  onCerrar,
  onConfirmar,
}: Props) {
  const mapaRef = useRef<MapView | null>(null);
  const consultaVersion = useRef(0);
  const geocodificacionVersion = useRef(0);
  const mapaMovidoPorUsuario = useRef(false);
  const ubicacionRef = useRef<UbicacionPublicacionDto | null>(null);
  const [consulta, setConsulta] = useState('');
  const [sugerencias, setSugerencias] = useState<SugerenciaUbicacionPublicacionDto[]>([]);
  const [cargandoSugerencias, setCargandoSugerencias] = useState(false);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);
  const [cargandoPunto, setCargandoPunto] = useState(false);
  const [error, setError] = useState('');
  const [ubicacion, setUbicacion] = useState<UbicacionPublicacionDto | null>(null);
  const [region, setRegion] = useState<Region>(regionPara(localidadInicial));
  const [mapaListo, setMapaListo] = useState(false);
  const clavesGoogleMaps = Constants.expoConfig?.extra?.googleMaps as {
    iosConfigurado?: boolean;
    androidConfigurado?: boolean;
  } | undefined;
  const usarGoogleMaps = Platform.OS === 'android'
    || (Platform.OS === 'ios' && Boolean(clavesGoogleMaps?.iosConfigurado));

  useEffect(() => {
    if (!visible) return;
    consultaVersion.current += 1;
    geocodificacionVersion.current += 1;
    mapaMovidoPorUsuario.current = false;
    setConsulta('');
    setSugerencias([]);
    setError('');
    setCargandoSugerencias(false);
    setCargandoDetalle(false);
    setCargandoPunto(false);
    setMapaListo(false);
    setRegion(regionPara(localidadInicial));
    if (
      localidadInicial
      && localidadInicial.latitud !== undefined
      && localidadInicial.longitud !== undefined
      && direccionInicial.trim()
    ) {
      const inicial: UbicacionPublicacionDto = {
        id: localidadInicial.id,
        nombre: localidadInicial.nombre,
        provincia: localidadInicial.provincia,
        etiqueta: localidadInicial.etiqueta,
        direccion: direccionInicial,
        direccion_completa: [direccionInicial, localidadInicial.etiqueta].filter(Boolean).join(', '),
        latitud: localidadInicial.latitud,
        longitud: localidadInicial.longitud,
      };
      ubicacionRef.current = inicial;
      setUbicacion(inicial);
    } else {
      ubicacionRef.current = null;
      setUbicacion(null);
    }
  }, [visible, localidadInicial, direccionInicial]);

  useEffect(() => {
    if (!visible || consulta.trim().length < 3) {
      setSugerencias([]);
      setCargandoSugerencias(false);
      return;
    }
    const version = ++consultaVersion.current;
    setCargandoSugerencias(true);
    const temporizador = setTimeout(() => {
      void buscarUbicaciones(consulta.trim())
        .then(lista => {
          if (version === consultaVersion.current) setSugerencias(lista);
        })
        .catch(err => {
          if (version !== consultaVersion.current) return;
          setSugerencias([]);
          setError(err instanceof Error ? err.message : 'No se pudo buscar la dirección.');
        })
        .finally(() => {
          if (version === consultaVersion.current) setCargandoSugerencias(false);
        });
    }, 350);
    return () => clearTimeout(temporizador);
  }, [visible, consulta, buscarUbicaciones]);

  const seleccionarSugerencia = useCallback(async (sugerencia: SugerenciaUbicacionPublicacionDto) => {
    const version = ++consultaVersion.current;
    setCargandoDetalle(true);
    setError('');
    setSugerencias([]);
    Keyboard.dismiss();
    try {
      const detalle = await obtenerDetalle(sugerencia.place_id);
      if (version !== consultaVersion.current) return;
      ubicacionRef.current = detalle;
      setUbicacion(detalle);
      setConsulta('');
      const siguienteRegion: Region = {
        latitude: detalle.latitud,
        longitude: detalle.longitud,
        latitudeDelta: 0.012,
        longitudeDelta: 0.012,
      };
      setRegion(siguienteRegion);
      mapaMovidoPorUsuario.current = false;
      mapaRef.current?.animateToRegion(siguienteRegion, 350);
    } catch (err) {
      if (version !== consultaVersion.current) return;
      setError(err instanceof Error ? err.message : 'No se pudo identificar esa dirección.');
    } finally {
      if (version === consultaVersion.current) setCargandoDetalle(false);
    }
  }, [obtenerDetalle]);

  const resolverCentroMapa = useCallback(async (centro: Region) => {
    const version = ++geocodificacionVersion.current;
    setCargandoPunto(true);
    setError('');
    try {
      const resultado = await obtenerPorCoordenadas(centro.latitude, centro.longitude);
      if (version !== geocodificacionVersion.current) return;
      const exacta = {
        ...resultado,
        latitud: centro.latitude,
        longitud: centro.longitude,
      };
      ubicacionRef.current = exacta;
      setUbicacion(exacta);
    } catch (err) {
      if (version !== geocodificacionVersion.current) return;
      setError(err instanceof Error ? err.message : 'No se pudo identificar el punto del mapa.');
      ubicacionRef.current = null;
      setUbicacion(null);
    } finally {
      if (version === geocodificacionVersion.current) setCargandoPunto(false);
    }
  }, [obtenerPorCoordenadas]);

  const confirmar = () => {
    const actual = ubicacionRef.current;
    if (!actual) {
      setError('Buscá una dirección o mové el mapa hasta una calle o barrio.');
      return;
    }
    const direccion = actual.direccion?.trim()
      || actual.direccion_completa?.trim()
      || actual.nombre;
    onConfirmar(convertirLocalidad(actual), direccion);
    onCerrar();
  };

  const direccionElegida = ubicacion?.direccion_completa
    || [ubicacion?.direccion, ubicacion?.etiqueta].filter(Boolean).join(', ');

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onCerrar}>
      <KeyboardAvoidingView
        style={styles.raiz}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.contenido}>
          <View style={styles.cabecera}>
            <BotonVolver onPress={onCerrar} accessibilityLabel="Volver" />
            <View style={styles.titulos}>
              <Text style={styles.titulo}>{titulo}</Text>
              <Text style={styles.subtitulo}>Buscá una dirección y ajustá el punto en el mapa.</Text>
            </View>
          </View>

          <View style={styles.busqueda}>
            <Icono nombre="search" tamano={18} color={colors.primary} />
            <TextInput
              value={consulta}
              onChangeText={valor => {
                const consultaLimitada = limitarCaracteresUnicode(valor, 100);
                setConsulta(consultaLimitada);
                setError('');
                consultaVersion.current += 1;
                if (consultaLimitada.trim().length > 0) {
                  ubicacionRef.current = null;
                  setUbicacion(null);
                  setMapaListo(false);
                }
                if (consultaLimitada.trim().length < 3) setSugerencias([]);
              }}
              placeholder="Calle, barrio o localidad"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
              accessibilityLabel="Buscar calle, barrio o localidad"
              returnKeyType="search"
              autoCapitalize="words"
              autoCorrect={false}
            />
            {cargandoSugerencias || cargandoDetalle ? <ActivityIndicator color={colors.primary} /> : null}
            {consulta ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Limpiar búsqueda" onPress={() => { setConsulta(''); setError(''); }} style={styles.limpiar}>
                <Icono nombre="x" tamano={17} color={colors.textMuted} />
              </Pressable>
            ) : null}
          </View>

          {sugerencias.length ? (
            <ScrollView keyboardShouldPersistTaps="handled" style={styles.listaSugerencias} nestedScrollEnabled>
              {sugerencias.map(item => (
                <Pressable
                  key={item.place_id}
                  accessibilityRole="button"
                  accessibilityLabel={item.texto}
                  onPress={() => { void seleccionarSugerencia(item); }}
                  style={({ pressed }) => [styles.sugerencia, pressed && styles.sugerenciaPresionada]}
                >
                  <Icono nombre="map-pin" tamano={17} color={colors.primaryDark} />
                  <View style={styles.sugerenciaTextos}>
                    <Text style={styles.sugerenciaTitulo}>{item.titulo}</Text>
                    {item.detalle ? <Text style={styles.sugerenciaDetalle}>{item.detalle}</Text> : null}
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          ) : null}

          {ubicacion ? (
            <View style={styles.mapaContenedor}>
              <MapView
                ref={mapaRef}
                style={StyleSheet.absoluteFill}
                initialRegion={region}
                region={region}
                provider={usarGoogleMaps ? PROVIDER_GOOGLE : undefined}
                customMapStyle={usarGoogleMaps ? mapStyles.claro : undefined}
                showsCompass
                showsPointsOfInterests
                showsUserLocation={false}
                toolbarEnabled={false}
                onPanDrag={() => { mapaMovidoPorUsuario.current = true; }}
                onRegionChangeComplete={siguienteRegion => {
                  setRegion(siguienteRegion);
                  if (mapaMovidoPorUsuario.current) {
                    mapaMovidoPorUsuario.current = false;
                    void resolverCentroMapa(siguienteRegion);
                  }
                }}
                onMapReady={() => setMapaListo(true)}
              />
              <View pointerEvents="none" style={styles.pinCentro}>
                <Icono nombre="map-pin" tamano={38} color={colors.primaryAction} />
                <View style={styles.pinSombra} />
              </View>
              {!mapaListo ? (
                <View pointerEvents="none" style={styles.mapaCargando}>
                  <ActivityIndicator color={colors.primary} />
                </View>
              ) : null}
              {cargandoPunto ? (
                <View pointerEvents="none" style={styles.pillCargando}>
                  <ActivityIndicator size="small" color={colors.onPrimary} />
                  <Text style={styles.pillCargandoTexto}>Buscando dirección…</Text>
                </View>
              ) : null}
            </View>
          ) : (
            <View style={styles.mapaPendiente}>
              <Icono nombre="map-pin" tamano={22} color={colors.primaryDark} />
              <Text style={styles.mapaPendienteTitulo}>Elegí una dirección</Text>
              <Text style={styles.mapaPendienteTexto}>Después vas a poder ajustar el punto exacto en el mapa.</Text>
            </View>
          )}

          <View style={styles.pie}>
            <View style={styles.direccionFila}>
              <Icono nombre="map-pin" tamano={17} color={colors.primaryDark} />
              <View style={styles.direccionTextos}>
                <Text style={styles.direccionTitulo}>Punto elegido</Text>
                <Text style={styles.direccionValor} numberOfLines={2}>
                  {direccionElegida || 'Mové el mapa para elegir una calle o barrio.'}
                </Text>
              </View>
            </View>
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <BotonPrincipal
              titulo="Usar esta ubicación"
              onPress={confirmar}
              deshabilitado={!ubicacion || cargandoDetalle || cargandoPunto}
              cargando={cargandoDetalle || cargandoPunto}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  raiz: { flex: 1, backgroundColor: colors.background },
  contenido: { flex: 1, padding: spacing.md, gap: spacing.sm, paddingTop: spacing.lg },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  titulos: { flex: 1, minWidth: 0, gap: 2 },
  titulo: { color: colors.ink, fontSize: 19, lineHeight: 24, fontWeight: '800' },
  subtitulo: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  busqueda: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  input: { flex: 1, minWidth: 0, minHeight: 48, paddingVertical: 0, color: colors.text, fontSize: 14, includeFontPadding: false, textAlignVertical: 'center' },
  limpiar: { width: 34, height: 34, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  listaSugerencias: { maxHeight: 144, flexGrow: 0, backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border },
  sugerencia: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  sugerenciaPresionada: { backgroundColor: colors.primarySoft },
  sugerenciaTextos: { flex: 1, minWidth: 0, gap: 2 },
  sugerenciaTitulo: { color: colors.ink, fontSize: 13, fontWeight: '700' },
  sugerenciaDetalle: { color: colors.textMuted, fontSize: 11, lineHeight: 15 },
  mapaPendiente: { flex: 1, minHeight: 240, alignItems: 'center', justifyContent: 'center', gap: spacing.xs, padding: spacing.xl, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  mapaPendienteTitulo: { color: colors.ink, fontSize: 14, fontWeight: '800' },
  mapaPendienteTexto: { color: colors.textMuted, fontSize: 12, lineHeight: 18, textAlign: 'center' },
  mapaContenedor: { flex: 1, minHeight: 240, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surface },
  pinCentro: { position: 'absolute', top: '50%', left: '50%', marginLeft: -19, marginTop: -40, alignItems: 'center' },
  pinSombra: { width: 9, height: 4, borderRadius: 5, backgroundColor: 'rgba(20,33,61,0.20)', marginTop: -1 },
  mapaCargando: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.overlayLight },
  pillCargando: { position: 'absolute', bottom: spacing.md, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill, backgroundColor: colors.primaryDark },
  pillCargandoTexto: { color: colors.onPrimary, fontSize: 12, fontWeight: '700' },
  pie: { gap: spacing.xs },
  direccionFila: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  direccionTextos: { flex: 1, minWidth: 0, gap: 2 },
  direccionTitulo: { color: colors.ink, fontSize: 12, fontWeight: '800' },
  direccionValor: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  error: { color: colors.danger, fontSize: 12, lineHeight: 17 },
});
