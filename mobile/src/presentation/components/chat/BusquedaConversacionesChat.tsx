// Archivo: mobile/src/presentation/components/chat/BusquedaConversacionesChat.tsx
import React from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { colors } from '../../../core/theme/theme';
import { Icono } from '../Icono';
import { styles } from '../../styles/PantallaMensajes.styles';

interface Props {
  valor: string;
  onCambiar: (valor: string) => void;
}

/** Campo de búsqueda de conversaciones con acción accesible para limpiar. */
export function BusquedaConversacionesChat({ valor, onCambiar }: Props) {
  return (
    <View style={styles.busquedaConversaciones}>
      <Icono nombre="search" tamano={18} color={colors.textMuted} />
      <TextInput
        value={valor}
        onChangeText={onCambiar}
        placeholder="Buscar por nombre, recorrido o mensaje"
        placeholderTextColor={colors.textMuted}
        returnKeyType="search"
        maxLength={100}
        autoCapitalize="none"
        autoCorrect={false}
        accessibilityLabel="Buscar conversaciones"
        accessibilityHint="Buscá por nombre, localidad, correo o contenido del último mensaje. Máximo 100 caracteres."
        style={styles.inputBusquedaConversaciones}
      />
      {valor ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Limpiar búsqueda de conversaciones"
          onPress={() => onCambiar('')}
          hitSlop={8}
          style={styles.limpiarBusquedaConversaciones}
        >
          <Icono nombre="x" tamano={17} color={colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}
