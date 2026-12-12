// Archivo: mobile/src/presentation/components/adjuntos/DialogoUbicacionTiempoRealChat.tsx

import { Modal, Pressable, Text, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { HojaInferior } from '../HojaInferior';
import { BotonAccion } from '../BotonAccion';
import { Icono } from '../Icono';
import type { DuracionUbicacionChat } from '../../hooks/useUbicacionAdjuntosChat';
import { styles, coloresAdjuntosChat as C } from '../../styles/MenuAdjuntosChat.styles';

interface Punto {
  lat: number;
  lng: number;
}

interface Props {
  visible: boolean;
  punto: Punto | null;
  duracion: DuracionUbicacionChat;
  cargando: boolean;
  nombreDestinatario: string;
  onCerrar: () => void;
  onCambiarDuracion: (duracion: DuracionUbicacionChat) => void;
  onConfirmar: () => void;
}

/** Explica la privacidad y la duración antes de iniciar el seguimiento en vivo. */
export function DialogoUbicacionTiempoRealChat({
  visible,
  punto,
  duracion,
  cargando,
  nombreDestinatario,
  onCerrar,
  onCambiarDuracion,
  onConfirmar,
}: Props) {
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
          accessibilityLabel="Cerrar configuración de ubicación en tiempo real"
        />
        <HojaInferior
          visible={visible}
          onCerrar={onCerrar}
          style={[styles.panel, styles.panelPreview]}
        >
          <View style={styles.tituloFila}>
            <Text style={styles.tituloPanel}>Ubicación en tiempo real</Text>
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
              scrollEnabled={false}
              zoomEnabled={false}
            >
              <Marker coordinate={{ latitude: punto.lat, longitude: punto.lng }} />
            </MapView>
          ) : null}
          <Text style={styles.privacidadLive}>
            Solo {nombreDestinatario} podrá ver tu ubicación. Podés dejar de compartir cuando quieras.
          </Text>
          <View style={styles.duracionesLive}>
            {([
              { titulo: '15 minutos', valor: '15m' },
              { titulo: '1 hora', valor: '1h' },
              { titulo: 'Hasta que termine el viaje', valor: 'viaje' },
            ] as const).map(opcion => (
              <Pressable
                key={opcion.valor}
                accessibilityRole="radio"
                accessibilityLabel={`Duración de ubicación: ${opcion.titulo}`}
                accessibilityState={{ selected: duracion === opcion.valor }}
                onPress={() => onCambiarDuracion(opcion.valor)}
                style={[
                  styles.duracionLive,
                  duracion === opcion.valor && styles.duracionLiveActiva,
                ]}
              >
                <Text
                  style={[
                    styles.duracionTexto,
                    duracion === opcion.valor && styles.duracionTextoActiva,
                  ]}
                >
                  {opcion.titulo}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.ayudaMapa}>
            Vamos a compartir tu ubicación durante el tiempo que elijas. Podés detener el seguimiento cuando quieras y la sesión vence automáticamente.
          </Text>
          <BotonAccion
            label="Empezar a compartir"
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
