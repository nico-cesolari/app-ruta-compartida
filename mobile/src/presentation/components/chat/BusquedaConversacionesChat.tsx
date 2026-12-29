// Archivo: mobile/src/presentation/components/chat/BusquedaConversacionesChat.tsx
import React from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { colors } from '../../../core/theme/theme';
import { Icono } from '../Icono';
import { styles } from '../../styles/PantallaMensajes.styles';
import { limitarCaracteresUnicode } from '../../utils/TextoUnicode';

interface Props {
  valor: string;
  onCambiar: (valor: string) => void;
  placeholder?: string;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  accessibilityClearLabel?: string;
  onLimpiar?: () => void;
  coloresPersonalizados?: { surface: string; searchBorder: string; textPrimary: string; textSecondary: string };
}

/** Campo de búsqueda compartido por Mensajes y Solicitudes. */
export function BusquedaConversacionesChat({
  valor,
  onCambiar,
  placeholder = 'Buscar por nombre, recorrido o mensaje',
  accessibilityLabel = 'Buscar conversaciones',
  accessibilityHint = 'Buscá por nombre, localidad, correo o contenido del último mensaje. Máximo 100 caracteres.',
  accessibilityClearLabel = 'Limpiar búsqueda de conversaciones',
  onLimpiar,
  coloresPersonalizados,
}: Props) {
  return (
    <View style={[styles.busquedaConversaciones, coloresPersonalizados ? { backgroundColor: coloresPersonalizados.surface, borderWidth: 1, borderColor: coloresPersonalizados.searchBorder } : null]}>
      <Icono nombre="search" tamano={18} color={coloresPersonalizados?.textSecondary ?? colors.textMuted} />
      <TextInput
        value={valor}
        onChangeText={valor => onCambiar(limitarCaracteresUnicode(valor, 100))}
        placeholder={placeholder}
        placeholderTextColor={coloresPersonalizados?.textSecondary ?? colors.textMuted}
        returnKeyType="search"
        autoCapitalize="none"
        autoCorrect={false}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        style={[styles.inputBusquedaConversaciones, coloresPersonalizados ? { color: coloresPersonalizados.textPrimary } : null]}
      />
      {valor ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={accessibilityClearLabel}
          onPress={() => onLimpiar ? onLimpiar() : onCambiar('')}
          hitSlop={8}
          style={styles.limpiarBusquedaConversaciones}
        >
          <Icono nombre="x" tamano={17} color={coloresPersonalizados?.textSecondary ?? colors.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}
