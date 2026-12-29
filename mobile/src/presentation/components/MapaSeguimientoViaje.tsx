// Archivo: mobile/src/presentation/components/MapaSeguimientoViaje.tsx
import React, { type ComponentType, type ReactNode } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { SvgXml } from 'react-native-svg';
import { AutoSedanCenitalSvg } from './AutoSedanCenitalSvg';
import ReanimatedAnimated from 'react-native-reanimated';
import MapView, {
  AnimatedRegion,
  Marker,
  Polyline,
  PROVIDER_GOOGLE,
  type Region,
} from 'react-native-maps';
import { colors, mapStyles } from '../../core/theme/theme';
import type { ViajeDto } from '../../data/datasources/ViajesApi';
import type { CoordenadaMapa } from '../../modules/viajes';
import { Icono } from './Icono';
import { OndasMarcadorGPS } from './OndasMarcadorGPS';
import { crearAutoMarcadorMapaSvg } from './AutoMarcadorMapa';
import { styles } from '../styles/PantallaSeguimientoViaje.styles';
import { RANGO_CAMARA_MAPA_IOS, ZOOM_MAXIMO_MAPA_ANDROID } from '../constants/zoomMapa';

type PropsMarcadorAnimado = React.ComponentProps<typeof Marker> & {
  children?: ReactNode;
};

const MarcadorAnimadoConContenido = Marker.Animated as unknown as ComponentType<PropsMarcadorAnimado>;

interface Props {
  mapRef: { current: MapView | null };
  viaje: ViajeDto;
  region: Region;
  puntosRuta: CoordenadaMapa[];
  puntoOrigen: CoordenadaMapa | null;
  puntoDestino: CoordenadaMapa | null;
  puntoAuto: CoordenadaMapa | null;
  autoDisponible: boolean;
  conductorDisponible: boolean;
  hayPuntoConductor: boolean;
  haceMasDe30Segundos: boolean;
  cobroVisible: boolean;
  oscuro: boolean;
  modo: 'conductor' | 'pasajero';
  rumboMarcador: number;
  animatedCoordinate: AnimatedRegion;
  onMapaMovido: () => void;
}

/** Renderiza el mapa, el trazado y los marcadores del seguimiento en vivo. */
export function MapaSeguimientoViaje({
  mapRef,
  viaje,
  region,
  puntosRuta,
  puntoOrigen,
  puntoDestino,
  puntoAuto,
  autoDisponible,
  conductorDisponible,
  hayPuntoConductor,
  haceMasDe30Segundos,
  cobroVisible,
  oscuro,
  modo,
  rumboMarcador,
  animatedCoordinate,
  onMapaMovido,
}: Props) {
  const destinoCorto = (viaje.destino || 'Destino').split(',')[0].trim();
  // Autos y utilitarios usan el SVG cenital; los colectivos mantienen su silueta específica.
  const usaSvgSedan = viaje.tipo_vehiculo !== 'colectivo';
  const clavesGoogleMaps = Constants.expoConfig?.extra?.googleMaps as {
    iosConfigurado?: boolean;
    androidConfigurado?: boolean;
  } | undefined;
  const usarProveedorGoogle = Platform.OS === 'android'
    || (Platform.OS === 'ios' && Boolean(clavesGoogleMaps?.iosConfigurado));
  return (
    <>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={region}
        maxZoomLevel={Platform.OS === 'android' ? ZOOM_MAXIMO_MAPA_ANDROID : undefined}
        cameraZoomRange={Platform.OS === 'ios' ? RANGO_CAMARA_MAPA_IOS : undefined}
        provider={usarProveedorGoogle ? PROVIDER_GOOGLE : undefined}
        userInterfaceStyle={Platform.OS === 'ios' ? (oscuro ? 'dark' : 'light') : undefined}
        customMapStyle={usarProveedorGoogle ? (oscuro ? mapStyles.oscuro : mapStyles.claro) : undefined}
        rotateEnabled={true}
        pitchEnabled={false}
        showsCompass={true}
        toolbarEnabled={false}
        showsTraffic={false}
        showsBuildings
        showsPointsOfInterests={false}
        onPanDrag={onMapaMovido}
      >
        {puntosRuta.length >= 2 ? (
          <>
            <Polyline
              coordinates={puntosRuta}
              strokeColor={colors.primaryTint}
              strokeWidth={8}
              lineCap="round"
              lineJoin="round"
            />
            <Polyline
              coordinates={puntosRuta}
              strokeColor={colors.primaryAction}
              strokeWidth={4}
              lineCap="round"
              lineJoin="round"
            />
          </>
        ) : null}

        {puntoOrigen ? (
          <Marker
            coordinate={puntoOrigen}
            title="Origen"
            description={viaje.origen}
            anchor={{ x: 0.5, y: 1 }}
          >
            <View style={styles.pinConEtiqueta}>
              <Text style={styles.pinEtiqueta} numberOfLines={1}>
                {viaje.origen.split(',')[0].trim()}
              </Text>
              <View style={styles.pinOrigen} />
            </View>
          </Marker>
        ) : null}

        {puntoDestino ? (
          <Marker
            coordinate={puntoDestino}
            title="Destino"
            description={viaje.destino}
            anchor={{ x: 0.5, y: 1 }}
          >
            <View style={styles.pinConEtiqueta}>
              <Text style={styles.pinEtiqueta} numberOfLines={1}>{destinoCorto}</Text>
              <View style={styles.pinDestino}>
                <Icono nombre="flag" tamano={12} color={colors.onPrimary} />
              </View>
            </View>
          </Marker>
        ) : null}

        {puntoAuto ? (
          <MarcadorAnimadoConContenido
            coordinate={animatedCoordinate as unknown as CoordenadaMapa}
            // Billboard de tamaño fijo: el giro de cámara no modifica su rumbo.
            // Solo cambia cuando cambia la geometría vial o el curso GPS del conductor.
            flat={false}
            // El contenido gira por rumbo GPS/ruta en coordenadas de pantalla.
            // Se mantiene el seguimiento de la vista para refrescar el único marcador móvil.
            tracksViewChanges
            anchor={{ x: 0.5, y: 0.5 }}
            title={modo === 'conductor' ? 'Tu vehículo' : 'Vehículo del conductor'}
            description={
              haceMasDe30Segundos
                ? 'Sin señal reciente'
                : hayPuntoConductor
                  ? 'Ubicación compartida'
                  : 'Vehículo en punto de origen'
            }
          >
            <View
              collapsable={false}
              style={[
                usaSvgSedan ? styles.autoMarcadorSedan : styles.autoMarcador,
                { transform: [{ rotate: `${rumboMarcador}deg` }] },
              ]}
            >
              {usaSvgSedan ? (
                <AutoSedanCenitalSvg width={20} height={40} />
              ) : (
                <>
                  <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                    <OndasMarcadorGPS
                      activa={modo === 'conductor' && autoDisponible && !cobroVisible}
                    />
                  </View>
                  <ReanimatedAnimated.View
                    style={[
                      styles.autoMarcador,
                      !hayPuntoConductor && styles.autoMarcadorEnOrigen,
                      haceMasDe30Segundos && styles.autoMarcadorSinSenal,
                    ]}
                  >
                    <SvgXml
                      xml={crearAutoMarcadorMapaSvg(viaje.vehiculo_color, viaje.tipo_vehiculo ?? 'auto')}
                      width={40}
                      height={40}
                    />
                  </ReanimatedAnimated.View>
                </>
              )}
            </View>
          </MarcadorAnimadoConContenido>
        ) : null}
      </MapView>

      {!puntoOrigen && !puntoDestino && !hayPuntoConductor && !cobroVisible ? (
        <View style={styles.mapaSinCoordenadas}>
          <Icono nombre="map-pin" tamano={25} color={colors.primaryAction} />
          <Text style={styles.mapaSinCoordenadasTitulo}>
            Esperando coordenadas del recorrido
          </Text>
          <Text style={styles.mapaSinCoordenadasTexto}>
            El mapa mostrará el trazado cuando haya ubicaciones disponibles.
          </Text>
        </View>
      ) : null}
    </>
  );
}
