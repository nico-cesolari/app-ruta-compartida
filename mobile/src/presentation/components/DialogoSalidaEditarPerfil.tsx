// Archivo: mobile/src/presentation/components/DialogoSalidaEditarPerfil.tsx
/** Panel inferior para confirmar la salida del editor conservando el borrador. */
import React from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { typography } from '../../core/theme/theme';
import { Icono } from './Icono';

interface Props {
  visible: boolean;
  onSalir: () => void;
  onSeguirEditando: () => void;
}

const COLORES = {
  fondo: '#FFFFFF',
  oscurecimiento: 'rgba(23,32,58,0.45)',
  principal: '#17203A',
  secundario: '#545A75',
  naranja: '#A75822',
  naranjaSuave: '#F6E9DE',
};

export function DialogoSalidaEditarPerfil({
  visible,
  onSalir,
  onSeguirEditando,
}: Props) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onSeguirEditando}
    >
      <View style={styles.capa}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Seguir editando"
          onPress={onSeguirEditando}
          style={[StyleSheet.absoluteFill, { backgroundColor: COLORES.oscurecimiento }]}
        />

        <View
          accessibilityViewIsModal
          accessibilityRole="alert"
          style={[styles.panel, { paddingBottom: 24 + insets.bottom }]}
        >
          <View style={styles.iconoContenedor}>
            <Icono nombre="save" tamano={30} color={COLORES.naranja} />
          </View>

          <Text style={styles.titulo} accessibilityRole="header">
            ¿Salir sin publicar los cambios?
          </Text>

          <Text style={styles.mensaje}>
            Guardamos un borrador en este dispositivo para que sigas después.
          </Text>

          <View style={styles.acciones}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Seguir editando"
              onPress={onSeguirEditando}
              style={({ pressed }) => [
                styles.boton,
                styles.botonSecundario,
                pressed && styles.presionado,
              ]}
            >
              <Text style={styles.textoSecundario}>Seguir editando</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Salir"
              onPress={onSalir}
              style={({ pressed }) => [
                styles.boton,
                styles.botonPrincipal,
                pressed && styles.presionado,
              ]}
            >
              <Text style={styles.textoPrincipal}>Salir</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  capa: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  panel: {
    width: '100%',
    alignItems: 'center',
    backgroundColor: COLORES.fondo,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 28,
    paddingHorizontal: 20,
    gap: 12,
  },
  iconoContenedor: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORES.naranjaSuave,
  },
  titulo: {
    ...typography.title,
    color: COLORES.principal,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
    textAlign: 'center',
  },
  mensaje: {
    ...typography.body,
    color: COLORES.secundario,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  acciones: {
    width: '100%',
    gap: 12,
  },
  boton: {
    width: '100%',
    height: 54,
    minHeight: 54,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  botonSecundario: {
    backgroundColor: COLORES.naranjaSuave,
  },
  botonPrincipal: {
    backgroundColor: COLORES.naranja,
  },
  textoSecundario: {
    ...typography.body,
    color: COLORES.principal,
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  textoPrincipal: {
    ...typography.body,
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  presionado: {
    opacity: 0.78,
  },
});
