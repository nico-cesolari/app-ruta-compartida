// Archivo: mobile/src/presentation/components/adjuntos/MenuOpcionesAdjuntosChat.tsx

import {
  ActivityIndicator,
  Modal,
  Pressable,
  Text,
  View,
} from 'react-native';
import { HojaInferior } from '../HojaInferior';
import { Icono } from '../Icono';
import { colors } from '../../../core/theme/theme';
import { styles, coloresAdjuntosChat as C } from '../../styles/MenuAdjuntosChat.styles';
import type { AccionAdjuntoChat, OpcionAdjuntoChat } from './TiposAdjuntosChat';

const OPCIONES: OpcionAdjuntoChat[] = [
  { titulo: 'Cámara', icono: 'camera', accion: 'camara' },
  { titulo: 'Fotos', icono: 'image', accion: 'fotos' },
  { titulo: 'Archivo', icono: 'file-text', accion: 'archivo' },
  { titulo: 'Ubicación actual', icono: 'map-pin', accion: 'ubicacion' },
  { titulo: 'Ubicación en tiempo real', icono: 'radio', accion: 'ubicacionViva' },
];

interface Props {
  visible: boolean;
  procesando: boolean;
  ubicacionCargando: boolean;
  habilitarUbicaciones: boolean;
  permitirUbicacionTiempoReal: boolean;
  onCerrar: () => void;
  onSeleccionar: (accion: AccionAdjuntoChat) => void;
}

/** Presenta las opciones del menú y comunica la acción elegida. */
export function MenuOpcionesAdjuntosChat({
  visible,
  procesando,
  ubicacionCargando,
  habilitarUbicaciones,
  permitirUbicacionTiempoReal,
  onCerrar,
  onSeleccionar,
}: Props) {
  const opcionDeshabilitada = (accion: AccionAdjuntoChat) => (
    ((accion === 'ubicacion' || accion === 'ubicacionViva') && !habilitarUbicaciones)
    || (accion === 'ubicacionViva' && !permitirUbicacionTiempoReal)
    || procesando
    || ubicacionCargando
  );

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
          accessibilityLabel="Cerrar menú de adjuntos"
        />
        <HojaInferior visible={visible} onCerrar={onCerrar} style={styles.panel}>
          <View style={styles.tituloFila}>
            <Text style={styles.tituloPanel}>Enviar</Text>
            <Pressable
              onPress={onCerrar}
              hitSlop={10}
              style={styles.cerrar}
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
            >
              <Icono nombre="x" tamano={20} color={C.azul} />
            </Pressable>
          </View>
          <View style={styles.grilla}>
            {OPCIONES.map(opcion => {
              const deshabilitada = opcionDeshabilitada(opcion.accion);
              const ubicacion = opcion.accion === 'ubicacion'
                || opcion.accion === 'ubicacionViva';
              const textoSecundario = ubicacion && !habilitarUbicaciones
                ? 'Próximamente'
                : opcion.accion === 'ubicacionViva' && !permitirUbicacionTiempoReal
                  ? 'Cerca del viaje'
                  : null;

              return (
                <Pressable
                  key={opcion.accion}
                  accessibilityRole="button"
                  accessibilityLabel={opcion.titulo}
                  accessibilityState={{
                    disabled: deshabilitada,
                    busy: procesando || ubicacionCargando,
                  }}
                  disabled={deshabilitada}
                  onPress={() => onSeleccionar(opcion.accion)}
                  style={({ pressed }) => [
                    styles.opcion,
                    pressed && styles.opcionPresionada,
                    textoSecundario && styles.opcionDeshabilitada,
                  ]}
                >
                  <View style={styles.cuadradoIcono}>
                    <Icono
                      nombre={opcion.icono}
                      tamano={24}
                      color={opcion.accion === 'ubicacionViva' && !permitirUbicacionTiempoReal
                        ? colors.textMuted
                        : C.naranja}
                    />
                  </View>
                  <Text style={styles.textoOpcion}>{opcion.titulo}</Text>
                  {textoSecundario ? (
                    <Text style={styles.proximamente}>{textoSecundario}</Text>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
          {procesando ? <ActivityIndicator color={C.naranja} style={styles.indicador} /> : null}
        </HojaInferior>
      </View>
    </Modal>
  );
}
