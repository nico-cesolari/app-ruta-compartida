// Archivo: mobile/src/presentation/components/chat/BannerUbicacionActivaChat.tsx
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { colors } from '../../../core/theme/theme';
import { Icono } from '../Icono';
import { styles } from '../../styles/PantallaMensajes.styles';

interface Props {
  onDetener: () => void;
}

/** Informa que la persona comparte ubicación y permite detenerla. */
export function BannerUbicacionActivaChat({ onDetener }: Props) {
  return (
    <View
      style={styles.bannerUbicacionActiva}
      accessibilityLabel="Estás compartiendo tu ubicación en tiempo real"
    >
      <View style={styles.bannerUbicacionTexto}>
        <Icono nombre="radio" tamano={17} color={colors.primaryAction} />
        <Text style={styles.bannerUbicacionLabel}>
          Estás compartiendo tu ubicación
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Detener ubicación compartida"
        onPress={onDetener}
        style={styles.bannerDetener}
      >
        <Text style={styles.bannerDetenerTexto}>Detener</Text>
      </Pressable>
    </View>
  );
}
