// Archivo: mobile/src/presentation/components/chat/ContenidoUbicacionMensaje.tsx
import React from 'react';
import { Linking, Platform, Pressable, Share, Text, View } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { styles } from '../../styles/PantallaMensajes.styles';

interface Props {
  ubicacion: { lat: number; lng: number; address: string };
  propio: boolean;
  hora: string;
  onVerMapa: () => void;
}

/** Tarjeta interactiva para una ubicación puntual compartida en el chat. */
export function ContenidoUbicacionMensaje({ ubicacion, propio, hora, onVerMapa }: Props) {
  const abrirComoLlegar = () => {
    const url = `https://www.google.com/maps/dir/?api=1&destination=${ubicacion.lat},${ubicacion.lng}`;
    void Linking.openURL(url);
  };

  const compartir = () => {
    const url = `https://www.google.com/maps/search/?api=1&query=${ubicacion.lat},${ubicacion.lng}`;
    void Share.share({ title: 'Ubicación compartida', message: url, url }).catch(() => undefined);
  };

  return (
    <View style={styles.contenedorBurbujaUbicacion}>
      <MapView
        provider={PROVIDER_GOOGLE}
        style={styles.mapaBurbujaUbicacion}
        liteMode={Platform.OS === 'android'}
        initialRegion={{
          latitude: ubicacion.lat,
          longitude: ubicacion.lng,
          latitudeDelta: 0.012,
          longitudeDelta: 0.012,
        }}
        scrollEnabled={false}
        zoomEnabled={false}
        rotateEnabled={false}
        pitchEnabled={false}
        accessibilityLabel="Mapa de ubicación compartida"
      >
        <Marker coordinate={{ latitude: ubicacion.lat, longitude: ubicacion.lng }} />
      </MapView>
      <Text
        accessibilityLabel={`Ubicación enviada a las ${hora}: ${ubicacion.address || 'Ubicación compartida'}`}
        style={[styles.textoUbicacionMensaje, propio && styles.textoMensajePropio]}
      >
        {ubicacion.address || 'Ubicación compartida'}
      </Text>
      <View style={styles.accionesUbicacion}>
        <Pressable accessibilityRole="button" accessibilityLabel="Ver ubicación en mapa completo" onPress={onVerMapa} style={styles.accionUbicacion}>
          <Text style={[styles.textoAccionUbicacion, propio && styles.textoMensajePropio]}>Ver en el mapa</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Cómo llegar a la ubicación compartida" onPress={abrirComoLlegar} style={styles.accionUbicacion}>
          <Text style={[styles.textoAccionUbicacion, propio && styles.textoMensajePropio]}>Cómo llegar</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Compartir ubicación" onPress={compartir} style={styles.accionUbicacion}>
          <Text style={[styles.textoAccionUbicacion, propio && styles.textoMensajePropio]}>Compartir</Text>
        </Pressable>
      </View>
    </View>
  );
}
