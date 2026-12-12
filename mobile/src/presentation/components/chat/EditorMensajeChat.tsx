// Archivo: mobile/src/presentation/components/chat/EditorMensajeChat.tsx
import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { colors } from '../../../core/theme/theme';
import { styles } from '../../styles/PantallaMensajes.styles';

interface Props {
  visible: boolean;
  contenido: string;
  guardando: boolean;
  onCambiar: (contenido: string) => void;
  onCancelar: () => void;
  onGuardar: () => void;
}

/** Editor modal multiplataforma para corregir un mensaje propio sin usar Alert.prompt. */
export function EditorMensajeChat({
  visible,
  contenido,
  guardando,
  onCambiar,
  onCancelar,
  onGuardar,
}: Props) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onCancelar}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.editorMensajeOverlay}
      >
        <Pressable
          accessibilityLabel="Cerrar editor"
          style={styles.editorMensajeFondo}
          onPress={onCancelar}
        />
        <View style={styles.editorMensajeTarjeta}>
          <Text style={styles.editorMensajeTitulo}>Editar mensaje</Text>
          <Text style={styles.editorMensajeAyuda}>
            Solo se modifica el texto. La otra persona verá que fue editado.
          </Text>
          <TextInput
            value={contenido}
            onChangeText={onCambiar}
            multiline
            maxLength={4000}
            autoFocus
            editable={!guardando}
            placeholder="Escribí tu mensaje..."
            placeholderTextColor={colors.textMuted}
            selectionColor={colors.primaryAction}
            style={styles.editorMensajeInput}
            accessibilityLabel="Texto del mensaje"
          />
          <View style={styles.editorMensajeAcciones}>
            <Pressable
              accessibilityRole="button"
              disabled={guardando}
              onPress={onCancelar}
              style={styles.editorMensajeCancelar}
            >
              <Text style={styles.editorMensajeCancelarTexto}>Cancelar</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={guardando || !contenido.trim()}
              onPress={onGuardar}
              style={[
                styles.editorMensajeGuardar,
                (guardando || !contenido.trim()) && styles.editorMensajeDeshabilitado,
              ]}
            >
              <Text style={styles.editorMensajeGuardarTexto}>
                {guardando ? 'Guardando…' : 'Guardar'}
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
