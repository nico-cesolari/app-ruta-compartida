// Archivo: mobile/src/presentation/components/MapaViajesPreview.tsx
/** Muestra viajes con coordenadas válidas y permite abrir su detalle desde el mapa. */
// Los viajes sin coordenadas permanecen disponibles en el listado, sin marcadores inventados.
// Al tocar un marcador se abre el detalle; las acciones completas siguen en la lista.
// Mapa de salida geolocalizada; el listado interactivo se compone por separado.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  ScrollView,
  Easing,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE, type Region } from 'react-native-maps';
import { colors, fontSize, radius, spacing, mapStyles } from '../../core/theme/theme';
import { tokensSistema } from '../../core/theme/design-system';
import { usePreferenciaMovimientoReducido } from '../hooks/usePreferenciaMovimientoReducido';
import { useTema } from '../context/TemaContext';
import { obtenerCoordenadasMapaViaje, type Ride } from '../../modules/viajes';
import { localidadVisible } from '../../core/utils/localidad';
import { Icono } from './Icono';
import { EstadoVacio } from './EstadoVacio';
import { Avatar } from './Avatar';
import { SvgXml } from 'react-native-svg';
import { AutoSedanCenitalSvg } from './AutoSedanCenitalSvg';
import { crearAutoMarcadorMapaSvg } from './AutoMarcadorMapa';
import { RANGO_CAMARA_MAPA_IOS, ZOOM_MAXIMO_MAPA_ANDROID } from '../constants/zoomMapa';

const PROPORCION_PANEL_INICIAL = 0.38;
const PROPORCION_PANEL_MINIMA = 0.28;
const PROPORCION_PANEL_MAXIMA = 0.9;
let ultimaProporcionPanelMapa = PROPORCION_PANEL_INICIAL;

function calcularAlturaPanelMapa(proporcion: number, altoVentana: number, insetSuperior: number): number {
  const alturaMaxima = altoVentana - insetSuperior - spacing.xl;
  const alturaMinima = Math.min(alturaMaxima, Math.max(250, Math.round(altoVentana * PROPORCION_PANEL_MINIMA)));
  return Math.max(alturaMinima, Math.min(alturaMaxima, Math.round(altoVentana * proporcion)));
}

interface MarcadorMapa {
  clave: string;
  latitud: number;
  longitud: number;
  ubicacionesExactas: number;
  ubicacionesAproximadas: number;
  viajes: Ride[];
}

/** Calcula la distancia entre dos coordenadas para agrupar salidas cercanas. */
function distanciaEntrePuntosMetros(
  latitudA: number,
  longitudA: number,
  latitudB: number,
  longitudB: number,
): number {
  const radianes = (grados: number) => (grados * Math.PI) / 180;
  const diferenciaLatitud = radianes(latitudB - latitudA);
  const diferenciaLongitud = radianes(longitudB - longitudA);
  const latitudInicial = radianes(latitudA);
  const latitudFinal = radianes(latitudB);
  const a = Math.sin(diferenciaLatitud / 2) ** 2
    + Math.cos(latitudInicial) * Math.cos(latitudFinal)
    * Math.sin(diferenciaLongitud / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Agrupa salidas cercanas y prioriza las coordenadas exactas sobre el centro urbano aproximado. */
function crearMarcadoresMapa(viajes: Ride[]): MarcadorMapa[] {
  const radioAgrupacionMetros = 180;
  return viajes.reduce<MarcadorMapa[]>((marcadores, viaje) => {
    const coordenadas = obtenerCoordenadasMapaViaje(viaje);
    if (!coordenadas) return marcadores;
    const { latitud, longitud, aproximada } = coordenadas;

    const existente = marcadores.find(marcador => distanciaEntrePuntosMetros(
      marcador.latitud, marcador.longitud, latitud, longitud,
    ) <= radioAgrupacionMetros);
    if (existente) {
      if (aproximada) {
        existente.ubicacionesAproximadas += 1;
        if (existente.ubicacionesExactas === 0) {
          const cantidadAnterior = existente.ubicacionesAproximadas - 1;
          existente.latitud = (existente.latitud * cantidadAnterior + latitud) / (cantidadAnterior + 1);
          existente.longitud = (existente.longitud * cantidadAnterior + longitud) / (cantidadAnterior + 1);
        }
      } else {
        if (existente.ubicacionesExactas === 0) {
          // Una coordenada precisa reemplaza el centro urbano usado como respaldo.
          existente.latitud = latitud;
          existente.longitud = longitud;
        } else {
          const cantidadAnterior = existente.ubicacionesExactas;
          existente.latitud = (existente.latitud * cantidadAnterior + latitud) / (cantidadAnterior + 1);
          existente.longitud = (existente.longitud * cantidadAnterior + longitud) / (cantidadAnterior + 1);
        }
        existente.ubicacionesExactas += 1;
      }
      existente.viajes.push(viaje);
      return marcadores;
    }

    const clave = latitud.toFixed(5) + ':' + longitud.toFixed(5);
    marcadores.push({
      clave,
      latitud,
      longitud,
      ubicacionesExactas: aproximada ? 0 : 1,
      ubicacionesAproximadas: aproximada ? 1 : 0,
      viajes: [viaje],
    });
    return marcadores;
  }, []);
}

/** Ajusta una región de mapa a las coordenadas reales disponibles, sin pedir la ubicación del usuario. */
function obtenerRegionInicial(marcadores: MarcadorMapa[]): Region | null {
  if (!marcadores.length) return null;
  const latitudes = marcadores.map(marcador => marcador.latitud);
  const longitudes = marcadores.map(marcador => marcador.longitud);
  const rangoLatitud = Math.max(...latitudes) - Math.min(...latitudes);
  const rangoLongitud = Math.max(...longitudes) - Math.min(...longitudes);
  return {
    latitude: (Math.max(...latitudes) + Math.min(...latitudes)) / 2,
    longitude: (Math.max(...longitudes) + Math.min(...longitudes)) / 2,
    latitudeDelta: Math.max(0.035, Math.min(65, rangoLatitud * 1.55 + 0.035)),
    longitudeDelta: Math.max(0.035, Math.min(65, rangoLongitud * 1.55 + 0.035)),
  };
}

interface Props {
  viajes: Ride[];
  onAbrirDetalle?: (viaje: Ride) => void;
  onSolicitarReserva?: (viaje: Ride) => void;
  cargando?: boolean;
  /** Evita interpretar un error de red como ausencia de viajes publicados. */
  errorCarga?: boolean;
  onReintentar?: () => void;
  onCerrarMapa?: () => void;
}


export function MapaViajesPreview({
  viajes, onAbrirDetalle,
  cargando = false, errorCarga = false, onSolicitarReserva, onReintentar, onCerrarMapa,
}: Props) {
  const { oscuro } = useTema();
  const reducirMovimiento = usePreferenciaMovimientoReducido();
  const dimensionesVentana = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const mapaVistaPreviaRef = useRef<React.ElementRef<typeof View> | null>(null);
  const mapaExpandidoRef = useRef<MapView | null>(null);
  const mapaReducidoRef = useRef<MapView | null>(null);
  const progresoExpansion = useMemo(() => new Animated.Value(0), []);
  const [mapaCompletoVisible, setMapaCompletoVisible] = useState(false);
  const [marcadoresSvgCargados, setMarcadoresSvgCargados] = useState<string[]>([]);
  const marcarMarcadorSvgCargado = (clave: string) => {
    setMarcadoresSvgCargados(actual => actual.includes(clave) ? actual : [...actual, clave]);
  };
  const mapaCompletoVisibleRef = useRef(false);
  const [proporcionPanel, setProporcionPanel] = useState(() => ultimaProporcionPanelMapa);
  const alturaInicialPanel = calcularAlturaPanelMapa(proporcionPanel, dimensionesVentana.height, insets.top);
  const alturaPanelAnimada = useRef(new Animated.Value(alturaInicialPanel)).current;
  const alturaPanelActualRef = useRef(alturaInicialPanel);
  const alturaInicioArrastreRef = useRef(alturaInicialPanel);
  const [marcoInicial, setMarcoInicial] = useState({
    x: 0,
    y: 0,
    width: dimensionesVentana.width,
    height: 194,
  });

  // El mapa y la lista dejan de mostrar salidas vencidas aunque la pantalla permanezca abierta.
  const [ahoraMs, setAhoraMs] = useState(() => Date.now());
  useEffect(() => {
    const intervalo = setInterval(() => setAhoraMs(Date.now()), 15000);
    return () => clearInterval(intervalo);
  }, []);

  const viajesVigentes = viajes.filter(viaje => {
    if (!viaje.fechaSalidaISO) return true;
    const salida = Date.parse(viaje.fechaSalidaISO);
    // Una fecha ausente o no normalizable no permite decidir que el viaje venció.
    return !Number.isFinite(salida) || salida > ahoraMs;
  });
  const hayViajes = viajesVigentes.length > 0;
  const marcadoresMapa = crearMarcadoresMapa(viajesVigentes);
  const cantidadViajesGeolocalizados = marcadoresMapa.reduce(
    (total, marcador) => total + marcador.viajes.length,
    0,
  );
  const viajesSinCoordenadas = Math.max(0, viajesVigentes.length - cantidadViajesGeolocalizados);
  const viajesConUbicacionAproximada = marcadoresMapa.reduce(
    (total, marcador) => total + marcador.ubicacionesAproximadas,
    0,
  );
  const regionMapa = obtenerRegionInicial(marcadoresMapa);

  // La hoja se puede arrastrar y se ajusta a la posición más cercana al soltarla.
  const gestoPanelMapa = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_evento, gesto) => Math.abs(gesto.dy) > 3 && Math.abs(gesto.dy) > Math.abs(gesto.dx) * 1.15,
    onMoveShouldSetPanResponderCapture: (_evento, gesto) => Math.abs(gesto.dy) > 6 && Math.abs(gesto.dy) > Math.abs(gesto.dx) * 1.2,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => {
      alturaInicioArrastreRef.current = alturaPanelActualRef.current;
    },
    onPanResponderMove: (_evento, gesto) => {
      const alturaMaxima = dimensionesVentana.height - insets.top - spacing.xl;
      const alturaMinima = Math.max(
        0,
        calcularAlturaPanelMapa(0, dimensionesVentana.height, insets.top),
      );
      const altura = Math.max(
        alturaMinima,
        Math.min(alturaMaxima, alturaInicioArrastreRef.current - gesto.dy),
      );
      alturaPanelActualRef.current = altura;
      alturaPanelAnimada.setValue(altura);
    },
    onPanResponderRelease: (_evento, gesto) => {
      const alturaMaxima = dimensionesVentana.height - insets.top - spacing.xl;
      const alturaMinima = Math.max(
        0,
        calcularAlturaPanelMapa(0, dimensionesVentana.height, insets.top),
      );
      const nuevaAltura = Math.max(
        alturaMinima,
        Math.min(alturaMaxima, alturaInicioArrastreRef.current - gesto.dy - gesto.vy * 150),
      );
      const nuevaProporcion = Math.max(
        PROPORCION_PANEL_MINIMA,
        Math.min(PROPORCION_PANEL_MAXIMA, nuevaAltura / dimensionesVentana.height),
      );
      ultimaProporcionPanelMapa = nuevaProporcion;
      setProporcionPanel(nuevaProporcion);
      alturaPanelActualRef.current = nuevaAltura;
      Animated.spring(alturaPanelAnimada, {
        toValue: nuevaAltura,
        stiffness: 240,
        damping: 28,
        mass: 0.8,
        useNativeDriver: false,
      }).start();
    },
    onPanResponderTerminate: () => {
      const altura = alturaPanelActualRef.current;
      ultimaProporcionPanelMapa = Math.max(
        PROPORCION_PANEL_MINIMA,
        Math.min(PROPORCION_PANEL_MAXIMA, altura / dimensionesVentana.height),
      );
      setProporcionPanel(ultimaProporcionPanelMapa);
      Animated.spring(alturaPanelAnimada, {
        toValue: altura,
        stiffness: 240,
        damping: 28,
        mass: 0.8,
        useNativeDriver: false,
      }).start();
    },
  }), [dimensionesVentana.height, insets.top, alturaPanelAnimada]);

  const ajustarProporcionPanel = (incremento: number) => {
    const alturaMaxima = dimensionesVentana.height - insets.top - spacing.xl;
    const alturaMinima = Math.max(250, Math.round(dimensionesVentana.height * PROPORCION_PANEL_MINIMA));
    const alturaActual = alturaPanelActualRef.current;
    const alturaNueva = Math.max(alturaMinima, Math.min(alturaMaxima, alturaActual + incremento));
    const proporcionNueva = alturaNueva / dimensionesVentana.height;
    ultimaProporcionPanelMapa = proporcionNueva;
    setProporcionPanel(proporcionNueva);
    alturaPanelActualRef.current = alturaNueva;
    Animated.spring(alturaPanelAnimada, {
      toValue: alturaNueva,
      stiffness: 240,
      damping: 28,
      mass: 0.8,
      useNativeDriver: false,
    }).start();
  };

  useEffect(() => {
    const altura = calcularAlturaPanelMapa(proporcionPanel, dimensionesVentana.height, insets.top);
    alturaPanelActualRef.current = altura;
    alturaPanelAnimada.setValue(altura);
  }, [dimensionesVentana.height, insets.top, proporcionPanel]);

  // Mide el mapa visible para iniciar la transición desde su rectángulo real, no desde el centro de la pantalla.
  const abrirMapaCompleto = React.useCallback(() => {
    if (mapaCompletoVisibleRef.current || !mapaVistaPreviaRef.current) return;
    mapaVistaPreviaRef.current.measureInWindow((x, y, width, height) => {
      if (width <= 0 || height <= 0 || mapaCompletoVisibleRef.current) return;
      setMarcoInicial({ x, y, width, height });
      progresoExpansion.setValue(reducirMovimiento === false ? 0 : 1);
      mapaCompletoVisibleRef.current = true;
      setMapaCompletoVisible(true);
    });
  }, [progresoExpansion, reducirMovimiento]);

  // La vista Mapa abre directamente a pantalla completa; la tarjeta reducida solo sirve de origen a la transición.
  useEffect(() => {
    const frame = requestAnimationFrame(abrirMapaCompleto);
    return () => cancelAnimationFrame(frame);
  }, [abrirMapaCompleto]);

  const cerrarMapaCompleto = (viaje?: Ride) => {
    const finalizarCierre = () => {
      mapaCompletoVisibleRef.current = false;
      setMapaCompletoVisible(false);
      if (viaje) onAbrirDetalle?.(viaje);
      else onCerrarMapa?.();
    };
    // Al volver a la lista no volvemos a encoger el mapa hasta su tarjeta anterior:
    // el padre realiza una única salida breve, sin desplazamientos verticales encadenados.
    if (!viaje || reducirMovimiento !== false) {
      progresoExpansion.stopAnimation();
      progresoExpansion.setValue(0);
      finalizarCierre();
      return;
    }
    Animated.timing(progresoExpansion, {
      toValue: 0,
      duration: 260,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (finished) finalizarCierre();
    });
  };

  useEffect(() => {
    if (!reducirMovimiento || !mapaCompletoVisible) return;
    progresoExpansion.stopAnimation();
    progresoExpansion.setValue(1);
  }, [mapaCompletoVisible, progresoExpansion, reducirMovimiento]);

  const abrirDetalleDesdeMapa = (viaje: Ride) => {
    if (mapaCompletoVisible) {
      cerrarMapaCompleto(viaje);
      return;
    }
    onAbrirDetalle?.(viaje);
  };

  const centrarMapaEnViajes = () => {
    const mapa = mapaExpandidoRef.current;
    if (!mapa || marcadoresMapa.length === 0) return;
    const puntos = marcadoresMapa.map(marcador => ({
      latitude: marcador.latitud,
      longitude: marcador.longitud,
    }));
    if (puntos.length > 1) {
      mapa.fitToCoordinates(puntos, {
        edgePadding: {
          top: insets.top + 108,
          right: 38,
          bottom: Math.round(dimensionesVentana.height * 0.57) + insets.bottom,
          left: 38,
        },
        animated: true,
      });
    } else if (regionMapa) {
      mapa.animateToRegion(regionMapa, 360);
    }
  };

  const renderizarMapa = (enExpansion: boolean) => (
    <MapView
      key={enExpansion ? 'mapa-expandido' : 'mapa-vista-previa'}
      provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
      userInterfaceStyle={Platform.OS === 'ios' ? (oscuro ? 'dark' : 'light') : undefined}
      customMapStyle={Platform.OS === 'android' && oscuro ? mapStyles.oscuro : undefined}
      ref={enExpansion ? mapaExpandidoRef : mapaReducidoRef}
      style={styles.mapa}
      initialRegion={regionMapa ?? undefined}
      maxZoomLevel={Platform.OS === 'android' ? ZOOM_MAXIMO_MAPA_ANDROID : undefined}
      cameraZoomRange={Platform.OS === 'ios' ? RANGO_CAMARA_MAPA_IOS : undefined}
      onMapReady={() => {
        const puntos = marcadoresMapa.map(marcador => ({
          latitude: marcador.latitud,
          longitude: marcador.longitud,
        }));
        const mapa = enExpansion ? mapaExpandidoRef.current : mapaReducidoRef.current;
        if (!mapa || puntos.length === 0) return;
        if (puntos.length > 1) {
          mapa.fitToCoordinates(puntos, {
            edgePadding: enExpansion
              ? {
                top: insets.top + 108,
                right: 38,
                bottom: Math.round(dimensionesVentana.height * 0.57) + insets.bottom,
                left: 38,
              }
              : { top: 16, right: 16, bottom: 16, left: 16 },
            animated: false,
          });
        } else if (regionMapa) {
          mapa.animateToRegion(regionMapa, 0);
        }
      }}
      rotateEnabled={true}
      pitchEnabled={false}
      showsCompass={true}
      showsScale={false}
      showsTraffic={false}
      toolbarEnabled={false}
      loadingEnabled
      accessibilityLabel={`Mapa de puntos de salida de ${cantidadViajesGeolocalizados} viajes`}
      onPress={() => {
        if (!enExpansion) abrirMapaCompleto();
      }}
    >
      {viajesVigentes.map(viaje => {
        const origenValido = typeof viaje.origenLatitud === 'number'
          && Number.isFinite(viaje.origenLatitud)
          && viaje.origenLatitud >= -90 && viaje.origenLatitud <= 90
          && typeof viaje.origenLongitud === 'number'
          && Number.isFinite(viaje.origenLongitud)
          && viaje.origenLongitud >= -180 && viaje.origenLongitud <= 180;
        const destinoValido = typeof viaje.destinoLatitud === 'number'
          && Number.isFinite(viaje.destinoLatitud)
          && viaje.destinoLatitud >= -90 && viaje.destinoLatitud <= 90
          && typeof viaje.destinoLongitud === 'number'
          && Number.isFinite(viaje.destinoLongitud)
          && viaje.destinoLongitud >= -180 && viaje.destinoLongitud <= 180;
        if (!origenValido || !destinoValido) return null;
        const coordenadasRuta = [
          { latitude: viaje.origenLatitud as number, longitude: viaje.origenLongitud as number },
          { latitude: viaje.destinoLatitud as number, longitude: viaje.destinoLongitud as number },
        ];
        return (
          <React.Fragment key={`ruta-${viaje.id}`}>
            <Polyline
              coordinates={coordenadasRuta}
              strokeColor={colors.primaryTint}
              strokeWidth={8}
              lineCap="round"
              lineJoin="round"
              geodesic
            />
            <Polyline
              coordinates={coordenadasRuta}
              strokeColor={colors.primaryAction}
              strokeWidth={4}
              lineCap="round"
              lineJoin="round"
              geodesic
            />
          </React.Fragment>
        );
      })}
      {marcadoresMapa.map(marcador => {
        const viajePrincipal = marcador.viajes[0];
        const origen = localidadVisible(
          viajePrincipal.origenTipo === 'evento' && viajePrincipal.origenEventoUbicacion
            ? viajePrincipal.origenEventoUbicacion
            : viajePrincipal.origen,
        ) || 'Origen a confirmar';
        const destino = localidadVisible(
          viajePrincipal.destinoTipo === 'evento' && viajePrincipal.destinoEventoUbicacion
            ? viajePrincipal.destinoEventoUbicacion
            : viajePrincipal.destino,
        ) || 'Destino a confirmar';
        const cantidad = marcador.viajes.length;
        const usaSvgSedan = viajePrincipal.tipoVehiculo !== 'colectivo';
        return (
          <Marker
            key={marcador.clave}
            coordinate={{ latitude: marcador.latitud, longitude: marcador.longitud }}
            title={origen}
            description={`${cantidad} ${cantidad === 1 ? 'viaje' : 'viajes'} hacia ${destino}${marcador.ubicacionesAproximadas > 0 ? ' · Punto de salida aproximado.' : ''}`}
            onPress={() => abrirDetalleDesdeMapa(viajePrincipal)}
            onCalloutPress={() => abrirDetalleDesdeMapa(viajePrincipal)}
            flat
            tracksViewChanges={usaSvgSedan ? !marcadoresSvgCargados.includes(marcador.clave) : false}
            anchor={{ x: 0.5, y: 0.5 }}
          >
            <View
              accessible
              accessibilityLabel={`Vehículo del viaje a ${destino}`}
              style={usaSvgSedan ? styles.marcadorVehiculoSedan : styles.marcadorVehiculo}
            >
              {usaSvgSedan ? (
                <AutoSedanCenitalSvg width={24} height={48} onLoad={() => marcarMarcadorSvgCargado(marcador.clave)} />
              ) : (
                <SvgXml
                  xml={crearAutoMarcadorMapaSvg(viajePrincipal.vehiculoColor, viajePrincipal.tipoVehiculo ?? 'auto')}
                  width={44}
                  height={44}
                />
              )}
            </View>
          </Marker>
        );
      })}
    </MapView>
  );

  const estiloMapaExpandido = {
    left: progresoExpansion.interpolate({
      inputRange: [0, 1],
      outputRange: [marcoInicial.x, 0],
    }),
    top: progresoExpansion.interpolate({
      inputRange: [0, 1],
      outputRange: [marcoInicial.y, 0],
    }),
    width: progresoExpansion.interpolate({
      inputRange: [0, 1],
      outputRange: [marcoInicial.width, dimensionesVentana.width],
    }),
    height: progresoExpansion.interpolate({
      inputRange: [0, 1],
      outputRange: [marcoInicial.height, dimensionesVentana.height],
    }),
    borderRadius: progresoExpansion.interpolate({
      inputRange: [0, 1],
      outputRange: [radius.lg, 0],
    }),
  };

  return (
    <View style={styles.seccion}>
      <View style={styles.cabecera}>
        <View style={styles.icono}><Icono nombre="map" tamano={19} color={tokensSistema.color.brandAccent} /></View>
        <View style={styles.titulos}>
          <Text style={styles.titulo}>Mapa de resultados</Text>
          <Text style={styles.subtitulo}>
            Tocá un marcador para consultar el viaje y sus opciones.
          </Text>
        </View>
      </View>

      {regionMapa && marcadoresMapa.length ? (
        <>
          <View
            ref={mapaVistaPreviaRef}
            collapsable={false}
            style={styles.mapaContenedor}
          >
            {renderizarMapa(false)}
          </View>
          <View style={styles.mapaLeyenda}>
            <Icono nombre="map-pin" tamano={14} color={tokensSistema.color.brandAccent} />
            <Text style={styles.mapaLeyendaTexto}>
              {marcadoresMapa.length} {marcadoresMapa.length === 1 ? 'punto de salida' : 'puntos de salida'} en el mapa. Tocá un marcador para consultar el viaje y sus opciones.
              {viajesConUbicacionAproximada > 0
                ? ` ${viajesConUbicacionAproximada} ${viajesConUbicacionAproximada === 1 ? 'viaje usa' : 'viajes usan'} el centro aproximado de su localidad.`
                : ''}
              {viajesSinCoordenadas > 0
                ? ` ${viajesSinCoordenadas} ${viajesSinCoordenadas === 1 ? 'viaje sin ubicación' : 'viajes sin ubicación'} en el mapa.`
                : ''}
            </Text>
          </View>
        </>
      ) : cargando && !hayViajes ? (
        <View style={styles.mapaCargando} accessibilityRole="progressbar" accessibilityLabel="Cargando ubicaciones de viajes">
          <ActivityIndicator color={colors.primaryAction} />
          <Text style={styles.mapaSinCoordenadasTexto}>Buscando ubicaciones de salida…</Text>
        </View>
      ) : hayViajes ? (
        <View style={styles.mapaSinCoordenadas}>
          <View style={styles.mapaSinCoordenadasIcono}>
            <Icono nombre="map-pin" tamano={18} color={tokensSistema.color.brandAccent} />
          </View>
          <Text style={styles.mapaSinCoordenadasTexto}>
            No hay ubicaciones para mostrar en el mapa. Los viajes sin ubicación siguen disponibles en la lista.
          </Text>
        </View>
      ) : null}

      <Modal
        visible={mapaCompletoVisible}
        transparent
        animationType="none"
        statusBarTranslucent
        presentationStyle="overFullScreen"
        onShow={() => {
          if (reducirMovimiento !== false) {
            progresoExpansion.setValue(1);
            return;
          }
          Animated.timing(progresoExpansion, {
            toValue: 1,
            duration: 380,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: false,
          }).start();
        }}
        onRequestClose={() => cerrarMapaCompleto()}
      >
        <View style={styles.fondoModalMapa}>
          <Animated.View style={[styles.mapaExpandido, estiloMapaExpandido]}>
            {renderizarMapa(true)}
            <Animated.View
              style={[
                styles.controlesMapaSuperiores,
                { top: insets.top + spacing.md },
                {
                  opacity: progresoExpansion.interpolate({
                    inputRange: [0, 0.7, 1],
                    outputRange: [0, 0, 1],
                  }),
                },
              ]}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cerrar mapa y volver a resultados"
                onPress={() => cerrarMapaCompleto()}
                style={({ pressed }) => [styles.botonCerrarMapa, pressed && styles.botonCerrarMapaPresionado]}
              >
                <Icono nombre="x" tamano={23} color={colors.ink} />
              </Pressable>
              <View style={styles.selectorMapaLista} accessibilityRole="tablist" accessibilityLabel="Cambiar vista de resultados">
                <Pressable
                  accessibilityRole="tab"
                  accessibilityLabel="Ver resultados en lista"
                  accessibilityState={{ selected: false }}
                  onPress={() => cerrarMapaCompleto()}
                  style={({ pressed }) => [styles.opcionVistaMapa, pressed && styles.opcionVistaMapaPresionada]}
                >
                  <Icono nombre="list" tamano={18} color={colors.textMuted} />
                  <Text style={styles.opcionVistaMapaTexto}>Lista</Text>
                </Pressable>
                <View style={styles.opcionVistaMapaActiva} accessibilityRole="tab" accessibilityState={{ selected: true }}>
                  <Icono nombre="map" tamano={18} color={colors.primaryContrast} />
                  <Text style={styles.opcionVistaMapaActivaTexto}>Mapa</Text>
                </View>
              </View>
            </Animated.View>
          </Animated.View>
          {viajesVigentes.length > 0 ? (
            <Animated.View
              style={[
                styles.panelViajesMapa,
                {
                  height: alturaPanelAnimada,
                  paddingBottom: Math.max(insets.bottom, spacing.md),
                },
              ]}
            >
              <View
                testID="control-arrastre-panel-mapa"
                {...gestoPanelMapa.panHandlers}
                style={styles.panelArrastre}
                accessibilityRole="adjustable"
                accessibilityLabel="Altura del panel de viajes disponibles"
                accessibilityHint="Deslizá hacia arriba para ver más viajes y hacia abajo para ampliar el mapa."
                accessibilityValue={{
                  min: Math.max(250, Math.round(dimensionesVentana.height * PROPORCION_PANEL_MINIMA)),
                  max: dimensionesVentana.height - insets.top - spacing.xl,
                  now: Math.round(alturaPanelActualRef.current),
                  text: `${Math.round(proporcionPanel * 100)} por ciento de la pantalla para viajes`,
                }}
                accessibilityActions={[
                  { name: 'increment', label: 'Expandir panel' },
                  { name: 'decrement', label: 'Reducir panel' },
                ]}
                onAccessibilityAction={evento => {
                  ajustarProporcionPanel(evento.nativeEvent.actionName === 'increment' ? 48 : -48);
                }}
              >
                <View style={styles.panelIndicador} />
              </View>
              <View style={styles.panelListaCabecera}>
                <View style={styles.panelEncabezadoTextos}>
                  <Text style={styles.panelListaTitulo}>Viajes disponibles</Text>
                  <Text style={styles.panelListaSubtitulo}>
                    {cantidadViajesGeolocalizados} {cantidadViajesGeolocalizados === 1 ? 'opción en el mapa' : 'opciones en el mapa'}
                    {viajesSinCoordenadas > 0 ? ` · ${viajesSinCoordenadas} sin ubicación` : ''}
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Centrar el mapa en los viajes disponibles"
                  accessibilityHint="Ajusta el mapa para mostrar todos los puntos de salida."
                  onPress={centrarMapaEnViajes}
                  style={({ pressed }) => [
                    styles.panelBotonCentrar,
                    pressed && styles.panelBotonCentrarPresionado,
                  ]}
                >
                  <Icono nombre="crosshair" tamano={21} color={tokensSistema.color.brandAccent} />
                </Pressable>
              </View>
              <ScrollView
                style={styles.panelListaScroll}
                contentContainerStyle={styles.panelListaContenido}
                showsVerticalScrollIndicator={false}
                nestedScrollEnabled
                decelerationRate="fast"
              >
                {viajesVigentes.map(viaje => (
                  <View key={viaje.id} style={styles.panelTarjetaViaje}>
                    <View style={styles.panelTarjetaAcento} />
                    <View style={styles.panelTarjetaContenido}>
                      <View style={styles.panelTarjetaPrincipal}>
                        <View style={styles.panelTarjetaRuta}>
                          <Text style={styles.panelTarjetaLocalidad} numberOfLines={1}>
                            {localidadVisible(viaje.origen) || 'Origen'}
                          </Text>
                          <Icono nombre="arrow-right" tamano={16} color={tokensSistema.color.brandAccent} />
                          <Text style={styles.panelTarjetaLocalidad} numberOfLines={1}>
                            {localidadVisible(viaje.destino) || 'Destino'}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.panelConductorFila}>
                        <Avatar nombre={viaje.conductor || 'Conductor'} foto={viaje.conductorFoto ?? undefined} tamano={31} />
                        <Text style={styles.panelConductorNombre} numberOfLines={1}>{viaje.conductor || 'Conductor'}</Text>
                        {viaje.conductorVerificado ? (
                          <View style={styles.panelVerificado}>
                            <Icono nombre="shield" tamano={17} color={colors.success} />
                            <Text style={styles.panelVerificadoTexto}>Verificado</Text>
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.panelMetadataFila}>
                        <View style={styles.panelMetadataGrupo}>
                          <Icono nombre="calendar" tamano={15} color={colors.textMuted} />
                          <Text style={styles.panelMetadataTexto} numberOfLines={1}>{viaje.salida || 'Horario a confirmar'}</Text>
                        </View>
                        <View style={styles.panelMetadataGrupo}>
                          <Icono nombre="user" tamano={15} color={colors.textMuted} />
                          <Text style={styles.panelMetadataTexto} numberOfLines={1}>
                            {viaje.asientosLibres} {viaje.asientosLibres === 1 ? 'asiento libre' : 'asientos libres'}
                          </Text>
                        </View>
                      </View>
                    </View>

                    <View style={styles.panelAccionColumna}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={onSolicitarReserva
                          ? `Reservar viaje de ${viaje.origen} a ${viaje.destino}`
                          : `Ver detalle de ${viaje.origen} a ${viaje.destino}`}
                        style={({ pressed }) => [styles.panelBotonPrincipal, pressed && styles.panelBotonPrincipalPresionado]}
                        onPress={() => {
                          Animated.timing(progresoExpansion, { toValue: 0, duration: 220, easing: Easing.in(Easing.cubic), useNativeDriver: false })
                            .start(({ finished }) => {
                              if (!finished) return;
                              mapaCompletoVisibleRef.current = false;
                              setMapaCompletoVisible(false);
                              if (onSolicitarReserva) onSolicitarReserva(viaje);
                              else onAbrirDetalle?.(viaje);
                            });
                        }}
                      >
                        <Text style={styles.panelBotonPrincipalTexto}>{onSolicitarReserva ? 'Reservar' : 'Ver detalle'}</Text>
                      </Pressable>
                    </View>
                  </View>
                ))}
              </ScrollView>
            </Animated.View>
          ) : null}
        </View>
      </Modal>

      {viajesVigentes.length === 0 && !cargando && errorCarga ? (
        <View style={styles.sinViajes}>
          <EstadoVacio
            icono="alert-circle"
            titulo="No pudimos cargar el mapa de resultados"
            detalle="Revisá tu conexión e intentá de nuevo."
            accionTitulo={onReintentar ? 'Reintentar' : undefined}
            onAccion={onReintentar}
          />
        </View>
      ) : null}

      {viajesVigentes.length === 0 && !cargando && !errorCarga ? (
        <View style={styles.sinViajes}>
          <EstadoVacio
            icono="map-pin"
            titulo="No hay ubicaciones para mostrar"
            detalle="Los viajes sin coordenadas siguen disponibles en la lista."
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  seccion: { marginTop: spacing.md, marginBottom: spacing.lg, gap: spacing.sm },
  cabecera: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.sm, gap: spacing.xs },
  icono: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.primaryTint, alignItems: 'center', justifyContent: 'center', marginRight: spacing.sm },
  titulos: { flex: 1, minWidth: 0, gap: 3 },
  titulo: { color: colors.ink, fontSize: fontSize.lg, fontWeight: '700' },
  subtitulo: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '400', lineHeight: 18 },
  mapaContenedor: { height: 194, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.neutralSoftBg },
  fondoModalMapa: { flex: 1, backgroundColor: colors.background },
  mapaExpandido: { position: 'absolute', overflow: 'hidden', borderWidth: 0, borderColor: 'transparent', backgroundColor: colors.background },
  controlesMapaSuperiores: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    zIndex: 30,
    elevation: 30,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  botonCerrarMapa: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.mapChrome,
    shadowColor: colors.shadowColor,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  botonCerrarMapaPresionado: { opacity: 0.78, transform: [{ scale: 0.96 }] },
  selectorMapaLista: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.mapChrome,
    shadowColor: colors.shadowColor,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  opcionVistaMapaActiva: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: tokensSistema.color.brandAccent,
  },
  opcionVistaMapaActivaTexto: { color: colors.primaryContrast, fontSize: 14, fontWeight: '800' },
  opcionVistaMapa: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
  },
  opcionVistaMapaTexto: { color: colors.textMuted, fontSize: 14, fontWeight: '600' },
  opcionVistaMapaPresionada: { opacity: 0.65 },
  mapa: { ...StyleSheet.absoluteFill },
  marcadorVehiculo: { width: 48, height: 48, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.mapChrome, borderWidth: 1, borderColor: colors.primaryContrast, shadowColor: colors.shadowColor, shadowOpacity: 0.1, shadowRadius: 4, shadowOffset: { width: 0, height: 1 }, elevation: 2 },
  marcadorVehiculoSedan: { width: 24, height: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: 'transparent', borderWidth: 0, borderRadius: 0, shadowOpacity: 0, elevation: 0 },
  marcadorCantidad: { minWidth: 20, height: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderRadius: radius.pill, backgroundColor: colors.primaryContrast },
  marcadorCantidadTexto: { color: '#FFFFFF', fontSize: 12, fontWeight: '900', lineHeight: 15 },
  panelBotonCentrar: {
    width: 44,
    height: 44,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
  },
  panelBotonCentrarPresionado: { opacity: 0.72, transform: [{ scale: 0.94 }] },
  mapaLeyenda: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.xs, marginTop: -2, marginBottom: spacing.xs },
  mapaLeyendaTexto: { flex: 1, color: colors.textMuted, fontSize: 12, lineHeight: 15 },
  mapaSinCoordenadas: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, backgroundColor: colors.neutralSoftBg },
  mapaSinCoordenadasIcono: { width: 36, height: 36, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  mapaSinCoordenadasTexto: { flex: 1, color: colors.text, fontSize: fontSize.sm, lineHeight: 19 },
  mapaCargando: { height: 78, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, padding: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, backgroundColor: colors.neutralSoftBg },
  sinViajes: { paddingVertical: spacing.sm },
  panelViajesMapa: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 18,
    elevation: 18,
    paddingHorizontal: spacing.mdPlus,
    paddingTop: spacing.sm,
    backgroundColor: colors.surface,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    gap: spacing.sm,
    shadowColor: colors.shadowColor,
    shadowOpacity: 0.14,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: -6 },
    overflow: 'hidden',
  },
  panelArrastre: {
    width: '100%',
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panelIndicador: {
    width: 54,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.handle,
  },
  panelListaCabecera: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, paddingBottom: spacing.xs },
  panelEncabezadoTextos: { flex: 1, minWidth: 0, gap: 3 },
  panelListaTitulo: { color: colors.ink, fontSize: 20, lineHeight: 25, fontWeight: '800', letterSpacing: -0.4 },
  panelListaSubtitulo: { color: colors.textMuted, fontSize: 13, lineHeight: 18 },
  panelListaScroll: { flex: 1, minHeight: 0 },
  panelListaContenido: { gap: spacing.sm, paddingBottom: spacing.xs },
  panelTarjetaViaje: {
    minHeight: 128,
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    shadowColor: colors.shadowColor,
    shadowOpacity: 0.035,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  panelTarjetaAcento: { width: 4, borderRadius: 4, marginVertical: spacing.xs, backgroundColor: tokensSistema.color.brandAccent },
  panelTarjetaContenido: { flex: 1, minWidth: 0, justifyContent: 'center', gap: 7 },
  panelTarjetaPrincipal: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs },
  panelTarjetaRuta: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 2 },
  panelTarjetaLocalidad: { flexShrink: 1, color: colors.ink, fontSize: 15, lineHeight: 19, fontWeight: '800' },
  panelConductorFila: { flexDirection: 'row', alignItems: 'center', gap: 7, minWidth: 0 },
  panelConductorNombre: { maxWidth: '43%', color: colors.ink, fontSize: 13, lineHeight: 17, fontWeight: '800' },
  panelVerificado: { flexDirection: 'row', alignItems: 'center', gap: 4, minWidth: 0, paddingHorizontal: 7, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: colors.successBg },
  panelVerificadoTexto: { color: colors.success, fontSize: 12, fontWeight: '700' },
  panelMetadataFila: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.sm },
  panelMetadataGrupo: { flexDirection: 'row', alignItems: 'center', gap: 5, minWidth: 0, maxWidth: '100%' },
  panelMetadataTexto: { flexShrink: 1, color: colors.textMuted, fontSize: 12, lineHeight: 16, fontWeight: '500' },
  panelAccionColumna: { flexShrink: 0, justifyContent: 'center', alignItems: 'flex-end', paddingBottom: 1 },
  panelBotonPrincipal: { minHeight: 42, minWidth: 96, paddingHorizontal: spacing.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: tokensSistema.color.brandAccent },
  panelBotonPrincipalPresionado: { opacity: 0.78, transform: [{ scale: 0.96 }] },
  panelBotonPrincipalTexto: { color: colors.primaryContrast, fontSize: 13, fontWeight: '800' },
});
