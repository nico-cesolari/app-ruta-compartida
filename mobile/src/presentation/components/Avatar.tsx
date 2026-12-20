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
  /** Colores opcionales para el avatar sin foto; los usos existentes conservan el tema. */
  fondoRespaldo?: string;
  colorInicial?: string;
}

/** Calcula iniciales de nombre y apellido, ignorando tokens numéricos. */
function obtenerIniciales(nombre: string): string {
  const palabras = nombre
    .trim()
    .split(/\s+/)
    .map(palabra => palabra.replace(/^[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+|[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+$/g, ''))
    .filter(Boolean);

  if (!palabras.length) return '?';

  const primera = Array.from(palabras[0])[0] ?? '?';
  const ultima = palabras.length > 1
    ? Array.from(palabras[palabras.length - 1])[0] ?? ''
    : Array.from(palabras[0]).slice(1, 2)[0] ?? '';

  return `${primera}${ultima}`.toLocaleUpperCase('es-AR');
}

/** Dibuja la foto si existe; si no, muestra iniciales del nombre y apellido. */
export function Avatar({ nombre, foto, tamano = 64, fondoRespaldo, colorInicial }: Props) {
  const { palette } = useTema();
  const [fotoFallidaUrl, setFotoFallidaUrl] = useState<string | null>(null);
  const inicial = obtenerIniciales(nombre);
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
    <View style={[styles.respaldo, medidas, { backgroundColor: fondoRespaldo ?? palette.primaryAction }]} accessibilityRole="image" accessibilityLabel={`Avatar de ${nombre || 'usuario'}`}>
      <Text style={[styles.inicial, { fontSize: tamano / 2, color: colorInicial ?? palette.onPrimary }]}>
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
