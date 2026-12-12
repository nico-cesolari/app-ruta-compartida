// Archivo: mobile/src/presentation/components/chat/ContenidoUbicacionVivaMensaje.tsx
import React from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import MapView, { PROVIDER_GOOGLE } from 'react-native-maps';
import type { SesionUbicacionChatDto } from '../../../data/datasources/ViajesApi';
import { mapStyles } from '../../../core/theme/theme';
import { styles } from '../../styles/PantallaMensajes.styles';
import { MarcadorUbicacionAnimado } from './MarcadorUbicacionAnimado';
import { horaLista } from '../../utils/FormatearChat';

interface DatosVisorMapa {
  lat: number;
  lng: number;
  address: string;
  live: true;
  sessionId: string;
  nombre: string;
  puntoEncuentro?: { lat: number; lng: number; label: string };
}

interface Props {
  ubicacion: SesionUbicacionChatDto;
  nombreAutor: string;
  propio: boolean;
  oscuro: boolean;
  reloj: number;
  puntoEncuentro?: { lat: number; lng: number; label: string } | null;
  onVerMapa: (datos: DatosVisorMapa) => void;
  onDetener: () => void;
}

/** Presenta una sesión de ubicación en vivo y sus estados de vigencia/conectividad. */
export function ContenidoUbicacionVivaMensaje({
  ubicacion,
  nombreAutor,
  propio,
  oscuro,
  reloj,
  puntoEncuentro,
  onVerMapa,
  onDetener,
}: Props) {
  const tieneUltimaPosicion = ubicacion.lastLat != null && ubicacion.lastLng != null;
  const expiracion = Date.parse(ubicacion.expiresAt);
  const minutosRestantes = Number.isFinite(expiracion) ? Math.max(1, Math.ceil((expiracion - reloj) / 60000)) : 1;
  const ultimaActualizacion = ubicacion.lastUpdatedAt ? Date.parse(ubicacion.lastUpdatedAt) : Number.NaN;
  const tieneActualizacionValida = Number.isFinite(ultimaActualizacion);
  const sinActualizacion = !tieneActualizacionValida || reloj - ultimaActualizacion > 60000;
  const actualizadaAhora = !sinActualizacion && reloj - ultimaActualizacion < 5000;
  const segundosDesdeActualizacion = tieneActualizacionValida ? Math.max(0, Math.floor((reloj - ultimaActualizacion) / 1000)) : 0;
  const minutosDesdeActualizacion = tieneActualizacionValida ? Math.max(1, Math.floor((reloj - ultimaActualizacion) / 60000)) : 1;

  return (
    <View style={[styles.contenedorBurbujaUbicacion, ubicacion.status !== 'active' && styles.ubicacionFinalizada]}>
      {tieneUltimaPosicion ? (
        <MapView
          provider={PROVIDER_GOOGLE}
          userInterfaceStyle={Platform.OS === 'ios' ? (oscuro ? 'dark' : 'light') : undefined}
          customMapStyle={Platform.OS === 'android' && oscuro ? mapStyles.oscuro : undefined}
          style={styles.mapaBurbujaUbicacion}
          liteMode={Platform.OS === 'android'}
          initialRegion={{
            latitude: ubicacion.lastLat!,
            longitude: ubicacion.lastLng!,
            latitudeDelta: 0.012,
            longitudeDelta: 0.012,
          }}
          scrollEnabled={false}
          zoomEnabled={false}
          rotateEnabled={false}
          pitchEnabled={false}
        >
          <MarcadorUbicacionAnimado lat={ubicacion.lastLat!} lng={ubicacion.lastLng!} nombre={nombreAutor} />
        </MapView>
      ) : null}
      <View style={styles.cabeceraUbicacionViva}>
        <Text accessibilityLabel={`Ubicación en tiempo real de ${nombreAutor}`} style={[styles.tituloUbicacionViva, propio && styles.textoMensajePropio]}>
          Ubicación en tiempo real
        </Text>
        {ubicacion.status === 'active' ? (
          <Text style={[styles.etiquetaTiempoUbicacion, propio && styles.textoMensajePropio]}>
            Quedan {minutosRestantes} min
          </Text>
        ) : null}
      </View>
      {ubicacion.status === 'active' ? (
        <Text style={[styles.estadoUbicacionViva, styles.estadoUbicacionVivaActivo, propio && styles.textoMensajePropio]}>
          Compartiendo
        </Text>
      ) : null}
      <Text style={[styles.estadoUbicacionViva, propio && styles.textoMensajePropio]}>
        {ubicacion.status !== 'active'
          ? ubicacion.status === 'expired' ? 'Finalizó' : 'Dejó de compartir'
          : sinActualizacion
            ? `Sin conexión · Última vez hace ${ubicacion.lastUpdatedAt ? minutosDesdeActualizacion + ' min' : 'más de 1 min'}`
            : actualizadaAhora
              ? 'Actualizada ahora'
              : `Actualizada hace ${segundosDesdeActualizacion} s`}
      </Text>
      {ubicacion.status !== 'active' && tieneActualizacionValida ? (
        <Text style={[styles.estadoUbicacionViva, propio && styles.textoMensajePropio]}>
          Última actualización: {horaLista(ubicacion.lastUpdatedAt)}
        </Text>
      ) : null}
      <View style={styles.accionesUbicacion}>
        {tieneUltimaPosicion ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ver ubicación en el mapa"
            onPress={() => onVerMapa({
              lat: ubicacion.lastLat!,
              lng: ubicacion.lastLng!,
              address: 'Ubicación en tiempo real',
              live: true,
              sessionId: ubicacion.id,
              nombre: nombreAutor,
              puntoEncuentro: puntoEncuentro ?? undefined,
            })}
            style={styles.accionUbicacion}
          >
            <Text style={[styles.textoAccionUbicacion, propio && styles.textoMensajePropio]}>Ver en el mapa</Text>
          </Pressable>
        ) : null}
        {propio && ubicacion.status === 'active' ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dejar de compartir ubicación en tiempo real"
            onPress={onDetener}
            style={styles.accionUbicacion}
          >
            <Text style={[styles.textoAccionUbicacion, propio && styles.textoMensajePropio]}>Dejar de compartir</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
