// Archivo: mobile/src/presentation/components/chat/VisorMapaChat.tsx
import React from 'react';
import Constants from 'expo-constants';
import {
  Linking,
  Modal,
  Platform,
  Pressable,
  Share,
  Text,
  View,
} from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { colors, mapStyles } from '../../../core/theme/theme';
import { distanciaKm } from '../../../core/utils/geografia';
import { MarcadorUbicacionAnimado } from './MarcadorUbicacionAnimado';
import type { PuntoEncuentroChat, VisorMapaChat as DatosVisorMapaChat } from '../../hooks/TiposUbicacionesVivasChat';
import { useTema } from '../../context/TemaContext';
import { Icono } from '../Icono';
import { styles } from '../../styles/PantallaMensajes.styles';

interface Props {
  ubicacion: DatosVisorMapaChat | null;
  puntoEncuentro?: PuntoEncuentroChat | null;
  onCerrar: () => void;
}

/** Muestra una ubicación compartida y sus acciones de navegación. */
export function VisorMapaChat({ ubicacion, puntoEncuentro, onCerrar }: Props) {
  const { oscuro } = useTema();
  const clavesGoogleMaps = Constants.expoConfig?.extra?.googleMaps as {
    iosConfigurado?: boolean;
    androidConfigurado?: boolean;
  } | undefined;
  const usarProveedorGoogle = Platform.OS === 'android'
    || (Platform.OS === 'ios' && Boolean(clavesGoogleMaps?.iosConfigurado));

  const abrirComoLlegar = () => {
    if (!ubicacion) return;
    const destino = `${ubicacion.lat},${ubicacion.lng}`;
    const url = `https://www.google.com/maps/dir/?api=1&destination=${destino}`;
    void Linking.openURL(url);
  };

  const compartir = () => {
    if (!ubicacion) return;
    const url = `https://www.google.com/maps/search/?api=1&query=${ubicacion.lat},${ubicacion.lng}`;
    void Share.share({ title: 'Ubicación compartida', message: url, url }).catch(() => undefined);
  };

  const estimacionEncuentro = ubicacion?.live && puntoEncuentro
    ? (() => {
        const km = distanciaKm(
          ubicacion.lat,
          ubicacion.lng,
          puntoEncuentro.lat,
          puntoEncuentro.lng,
        );
        return { km, minutos: Math.round((km * 1.3 / 30) * 60) };
      })()
    : null;

  return (
    <Modal visible={Boolean(ubicacion)} animationType="slide" onRequestClose={onCerrar}>
      <View style={styles.visorMapaRaiz}>
        <View style={styles.visorMapaCabecera}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar mapa"
            onPress={onCerrar}
            style={styles.visorMapaCerrar}
          >
            <Icono nombre="x" tamano={22} color={colors.ink} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.visorMapaTitulo}>
              {ubicacion?.live ? 'Ubicación en tiempo real' : 'Ubicación compartida'}
            </Text>
            <Text style={styles.visorMapaDireccion} numberOfLines={2}>
              {ubicacion?.address}
            </Text>
          </View>
        </View>

        {ubicacion ? (
          <MapView
            provider={usarProveedorGoogle ? PROVIDER_GOOGLE : undefined}
            userInterfaceStyle={Platform.OS === 'ios' ? (oscuro ? 'dark' : 'light') : undefined}
            customMapStyle={usarProveedorGoogle ? (oscuro ? mapStyles.oscuro : mapStyles.claro) : undefined}
            style={styles.visorMapa}
            initialRegion={{
              latitude: ubicacion.lat,
              longitude: ubicacion.lng,
              latitudeDelta: 0.025,
              longitudeDelta: 0.025,
            }}
          >
            {ubicacion.live ? (
              <MarcadorUbicacionAnimado
                lat={ubicacion.lat}
                lng={ubicacion.lng}
                nombre={ubicacion.nombre}
              />
            ) : (
              <Marker
                coordinate={{ latitude: ubicacion.lat, longitude: ubicacion.lng }}
                pinColor={colors.primaryAction}
              />
            )}
            {ubicacion.live && puntoEncuentro ? (
              <Marker
                coordinate={{ latitude: puntoEncuentro.lat, longitude: puntoEncuentro.lng }}
                title={puntoEncuentro.label}
                pinColor={colors.ink}
              />
            ) : null}
          </MapView>
        ) : null}

        {estimacionEncuentro && puntoEncuentro ? (
          <View style={styles.distanciaEncuentro}>
            <Text style={styles.distanciaEncuentroTitulo}>
              Hasta {puntoEncuentro.label || 'el punto de salida'}
            </Text>
            <Text style={styles.distanciaEncuentroValor}>
              {estimacionEncuentro.km.toLocaleString('es-AR', { maximumFractionDigits: 1 })}
              {' km en línea recta · aprox. '}
              {estimacionEncuentro.minutos} min a 30 km/h
            </Text>
            <Text style={styles.distanciaEncuentroNota}>
              Estimación orientativa: no considera calles ni tránsito.
            </Text>
          </View>
        ) : null}

        <View style={styles.visorMapaAcciones}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cómo llegar al punto del mapa"
            onPress={abrirComoLlegar}
            style={styles.visorMapaBoton}
          >
            <Text style={styles.visorMapaBotonTexto}>Cómo llegar</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Compartir ubicación del mapa"
            onPress={compartir}
            style={[styles.visorMapaBoton, styles.visorMapaBotonSecundario]}
          >
            <Text style={[styles.visorMapaBotonTexto, styles.visorMapaBotonTextoSecundario]}>
              Compartir
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
