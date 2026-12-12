// Archivo: mobile/src/presentation/components/chat/SelectorReaccionChat.tsx
import React from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import type { ReaccionMensajeDto } from '../../../data/datasources/ViajesApi';
import { styles } from '../../styles/PantallaMensajes.styles';

const EMOJIS: ReaccionMensajeDto['emoji'][] = ['👍', '❤️', '😂', '😮', '😢', '🙏'];

interface Props {
  visible: boolean;
  onSeleccionar: (emoji: ReaccionMensajeDto['emoji']) => void;
  onCerrar: () => void;
}

/** Selector compacto de reacciones, independiente de las limitaciones de Alert por plataforma. */
export function SelectorReaccionChat({ visible, onSeleccionar, onCerrar }: Props) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onCerrar}
    >
      <View style={styles.selectorReaccionOverlay}>
        <Pressable
          accessibilityLabel="Cerrar selector de reacciones"
          style={styles.selectorReaccionFondo}
          onPress={onCerrar}
        />
        <View style={styles.selectorReaccionTarjeta}>
          <Text style={styles.selectorReaccionTitulo}>Reaccionar</Text>
          <View style={styles.selectorReaccionFila}>
            {EMOJIS.map(emoji => (
              <Pressable
                key={emoji}
                accessibilityRole="button"
                accessibilityLabel={`Reaccionar con ${emoji}`}
                onPress={() => onSeleccionar(emoji)}
                style={({ pressed }) => [
                  styles.selectorReaccionOpcion,
                  pressed && styles.selectorReaccionPresionada,
                ]}
              >
                <Text style={styles.selectorReaccionEmoji}>{emoji}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}
