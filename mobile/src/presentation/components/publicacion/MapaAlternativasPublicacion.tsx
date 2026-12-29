// Archivo: mobile/src/presentation/components/publicacion/MapaAlternativasPublicacion.tsx
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Constants from 'expo-constants';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import MapView, { Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import { mapStyles } from '../../../core/theme/theme';
import { decodificarPolyline, type CoordenadaMapa, type RutaAlternativaPublicacionDto } from '../../../modules/viajes';
import { Icono } from '../Icono';

interface Props {
  rutas: RutaAlternativaPublicacionDto[];
  seleccionadaId: string | null;
  onSeleccionar: (id: string) => void;
}

function formatearDistancia(metros: number): string {
  return metros >= 10000
    ? `${Math.round(metros / 1000)} km`
    : `${(metros / 1000).toFixed(1).replace('.', ',')} km`;
}

function formatearDuracion(segundos: number): string {
  const minutos = Math.max(1, Math.round(segundos / 60));
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  return horas ? `${horas} h ${resto ? `${resto} min` : ''}`.trim() : `${minutos} min`;
}

/** Muestra en el mapa las opciones de recorrido disponibles. */
export function MapaAlternativasPublicacion({ rutas, seleccionadaId, onSeleccionar }: Props) {
  const mapaRef = useRef<MapView | null>(null);
  const clavesGoogleMaps = Constants.expoConfig?.extra?.googleMaps as { iosConfigurado?: boolean; androidConfigurado?: boolean } | undefined;
  const usarProveedorGoogle = Platform.OS === 'android' || (Platform.OS === 'ios' && Boolean(clavesGoogleMaps?.iosConfigurado));
  const [mapaListo, setMapaListo] = useState(false);
  const geometrías = useMemo(() => rutas.map(ruta => {
    try { return { id: ruta.id, puntos: decodificarPolyline(ruta.polyline) }; }
    catch { return { id: ruta.id, puntos: [] as CoordenadaMapa[] }; }
  }), [rutas]);
  const todosLosPuntos = useMemo(
    () => geometrías.flatMap(item => item.puntos),
    [geometrías],
  );
  const regionInicial = todosLosPuntos.length
    ? {
        latitude: todosLosPuntos[0].latitude,
        longitude: todosLosPuntos[0].longitude,
        latitudeDelta: 0.8,
        longitudeDelta: 0.8,
      }
    : { latitude: -32.1, longitude: -63.2, latitudeDelta: 4, longitudeDelta: 4 };

  useEffect(() => {
    if (!mapaListo || todosLosPuntos.length < 2) return;
    mapaRef.current?.fitToCoordinates(todosLosPuntos, {
      edgePadding: { top: 44, right: 42, bottom: 44, left: 42 },
      animated: true,
    });
  }, [mapaListo, todosLosPuntos]);

  return (
    <View style={styles.contenedor}>
      <View style={styles.mapaContenedor}>
        <MapView
          ref={mapaRef}
          style={StyleSheet.absoluteFill}
          initialRegion={regionInicial}
          provider={usarProveedorGoogle ? PROVIDER_GOOGLE : undefined}
          customMapStyle={usarProveedorGoogle ? mapStyles.claro : undefined}
          showsCompass
          showsPointsOfInterests
          showsTraffic={false}
          toolbarEnabled={false}
          onMapReady={() => setMapaListo(true)}
        >
          {geometrías.map(ruta => (
            ruta.puntos.length >= 2 ? (
              <Polyline
                key={ruta.id}
                coordinates={ruta.puntos}
                strokeColor={ruta.id === seleccionadaId ? colors.primaryAction : colors.textMuted}
                strokeWidth={ruta.id === seleccionadaId ? 6 : 4}
                lineCap="round"
                lineJoin="round"
                zIndex={ruta.id === seleccionadaId ? 2 : 1}
                tappable
                onPress={() => onSeleccionar(ruta.id)}
              />
            ) : null
          ))}
        </MapView>
      </View>

      <View style={styles.tituloOpciones}>
        <Text style={styles.titulo}>Posibles recorridos</Text>
      </View>

      {rutas.map((ruta, indice) => {
        const seleccionado = ruta.id === seleccionadaId;
        return (
          <Pressable
            key={ruta.id}
            accessibilityRole="radio"
            accessibilityState={{ selected: seleccionado }}
            accessibilityLabel={`Opción ${indice + 1}, ${formatearDistancia(ruta.distancia_metros)}, ${formatearDuracion(ruta.duracion_segundos)}`}
            onPress={() => onSeleccionar(ruta.id)}
            style={[styles.tarjetaRuta, seleccionado && styles.tarjetaSeleccionada]}
          >
            <View style={[styles.radio, seleccionado && styles.radioSeleccionado]}>
              {seleccionado ? <View style={styles.radioCentro} /> : null}
            </View>
            <View style={styles.datosRuta}>
              <Text style={styles.nombreRuta}>Opción {indice + 1}</Text>
              <Text style={styles.detalleRuta}>{formatearDistancia(ruta.distancia_metros)} · {formatearDuracion(ruta.duracion_segundos)}</Text>
            </View>
            {seleccionado ? <Icono nombre="check-circle" tamano={19} color={colors.primaryDark} /> : <Icono nombre="chevron-right" tamano={19} color={colors.textMuted} />}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { gap: spacing.md },
  mapaContenedor: { height: 310, overflow: 'hidden', borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  tituloOpciones: { marginTop: spacing.xs },
  titulo: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  tarjetaRuta: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  tarjetaSeleccionada: { borderColor: colors.primaryAction, backgroundColor: colors.primarySoft },
  radio: { width: 21, height: 21, borderRadius: 11, borderWidth: 1.5, borderColor: colors.textMuted, alignItems: 'center', justifyContent: 'center' },
  radioSeleccionado: { borderColor: colors.primaryDark },
  radioCentro: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primaryAction },
  datosRuta: { flex: 1, minWidth: 0, gap: 4 },
  nombreRuta: { color: colors.ink, fontSize: 14, fontWeight: '800' },
  detalleRuta: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
});
