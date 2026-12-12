// Archivo: mobile/src/presentation/components/adjuntos/DialogoUbicacionFijaChat.tsx

import { Modal, Pressable, Text, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { HojaInferior } from '../HojaInferior';
import { BotonAccion } from '../BotonAccion';
import { Icono } from '../Icono';
import { styles, coloresAdjuntosChat as C } from '../../styles/MenuAdjuntosChat.styles';

interface Punto {
  lat: number;
  lng: number;
}

interface Props {
  visible: boolean;
  punto: Punto | null;
  direccion: string;
  cargando: boolean;
  onCerrar: () => void;
  onMoverPunto: (punto: Punto) => void;
  onConfirmar: () => void;
}

/** Permite revisar y ajustar el punto antes de compartir una ubicación fija. */
export function DialogoUbicacionFijaChat({
  visible,
  punto,
  direccion,
  cargando,
  onCerrar,
  onMoverPunto,
  onConfirmar,
}: Props) {
  const moverMarcador = (coordenada: { latitude: number; longitude: number }) => {
    onMoverPunto({ lat: coordenada.latitude, lng: coordenada.longitude });
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onCerrar}
    >
      <View style={styles.modalRaiz}>
        <Pressable
          accessibilityRole="button"
          style={styles.fondoModal}
          onPress={onCerrar}
          accessibilityLabel="Cerrar vista previa de ubicación"
        />
        <HojaInferior
          visible={visible}
          onCerrar={onCerrar}
          style={[styles.panel, styles.panelPreview]}
        >
          <View style={styles.tituloFila}>
            <Text style={styles.tituloPanel}>Compartir ubicación</Text>
            <Pressable
              onPress={onCerrar}
              style={styles.cerrar}
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
            >
              <Icono nombre="x" tamano={20} color={C.azul} />
            </Pressable>
          </View>
          {punto ? (
            <MapView
              style={styles.mapaPreview}
              initialRegion={{
                latitude: punto.lat,
                longitude: punto.lng,
                latitudeDelta: 0.012,
                longitudeDelta: 0.012,
              }}
              onPress={evento => moverMarcador(evento.nativeEvent.coordinate)}
              accessibilityLabel="Mapa para elegir la ubicación"
            >
              <Marker
                coordinate={{ latitude: punto.lat, longitude: punto.lng }}
                draggable
                onDragEnd={evento => moverMarcador(evento.nativeEvent.coordinate)}
              />
            </MapView>
          ) : null}
          <Text style={styles.direccionPreview}>{direccion}</Text>
          <Text style={styles.ayudaMapa}>
            Mové el marcador o tocá el mapa para elegir otro punto.
          </Text>
          <BotonAccion
            label="Enviar esta ubicación"
            onPress={onConfirmar}
            disabled={!punto || cargando}
            cargando={cargando}
            variante="principal"
            anchoCompleto
            style={styles.botonEnviar}
          />
        </HojaInferior>
      </View>
    </Modal>
  );
}
