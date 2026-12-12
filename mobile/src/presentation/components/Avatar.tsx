// Archivo: mobile/src/presentation/components/Avatar.tsx
/** Muestra la imagen o las iniciales de una persona con un tamaño configurable. */
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useTema } from '../context/TemaContext';

interface Props {
  /** Nombre, para calcular la inicial de respaldo. */
  nombre: string;
  /** URL de la foto (opcional). */
  foto?: string;
  /** Diámetro en puntos (por defecto 64). */
  tamano?: number;
}

/** Dibuja la foto si existe; si no, un círculo con la primera letra del nombre. */
export function Avatar({ nombre, foto, tamano = 64 }: Props) {
  const { palette } = useTema();
  const [fotoFallidaUrl, setFotoFallidaUrl] = useState<string | null>(null);
  const inicial = nombre.trim().charAt(0).toLocaleUpperCase('es-AR') || '?';
  const fotoFallida = Boolean(foto && fotoFallidaUrl === foto);
  const medidas = { width: tamano, height: tamano, borderRadius: tamano / 2 };

  if (foto && !fotoFallida) {
    return (
      <Image
        source={{ uri: foto }}
        style={medidas}
        contentFit="cover"
        cachePolicy="memory-disk"
        transition={150}
        accessibilityLabel={`Foto de ${nombre}`}
        onError={() => setFotoFallidaUrl(foto)}
      />
    );
  }
  return (
    <View style={[styles.respaldo, medidas, { backgroundColor: palette.primaryAction }]} accessibilityRole="image" accessibilityLabel={`Avatar de ${nombre || 'usuario'}`}>
      <Text style={[styles.inicial, { fontSize: tamano / 2, color: palette.onPrimary }]}>
        {inicial}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  respaldo: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  inicial: { fontWeight: '700' },
});
