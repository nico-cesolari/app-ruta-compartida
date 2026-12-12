// Archivo: mobile/src/presentation/components/chat/MarcadorUbicacionAnimado.tsx
import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { AnimatedRegion, Marker } from 'react-native-maps';
import { styles } from '../../styles/PantallaMensajes.styles';

// react-native-maps permite contenido personalizado en marcadores animados en runtime,
// aunque el tipo exportado omite la propiedad children.
type PropsMarcadorAnimadoConContenido = React.ComponentProps<typeof Marker> & {
  children?: React.ReactNode;
};
const MarcadorAnimadoConContenido = Marker.Animated as unknown as React.ComponentType<PropsMarcadorAnimadoConContenido>;

export function MarcadorUbicacionAnimado({ lat, lng, nombre = 'RC' }: { lat: number; lng: number; nombre?: string }) {
  const [coordenada] = useState(() => new AnimatedRegion({ latitude: lat, longitude: lng }));
  useEffect(() => {
    coordenada.timing({ latitude: lat, longitude: lng, duration: 850, toValue: 0, useNativeDriver: false } as never).start();
  }, [coordenada, lat, lng]);
  const iniciales = nombre.trim().split(/\s+/).slice(0, 2).map(parte => parte[0]?.toUpperCase() ?? '').join('') || 'RC';
  return (
    <MarcadorAnimadoConContenido coordinate={coordenada as never} anchor={{ x: 0.5, y: 1 }}>
      <View style={styles.marcadorPin}>
        <View style={styles.marcadorInicial}><Text style={styles.marcadorInicialTexto}>{iniciales}</Text></View>
        <View style={styles.marcadorPunta} />
      </View>
    </MarcadorAnimadoConContenido>
  );
}


