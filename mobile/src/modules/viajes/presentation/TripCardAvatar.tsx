// Archivo: mobile/src/modules/viajes/presentation/TripCardAvatar.tsx
// ¿Para qué sirve? Presenta el avatar del conductor dentro de TripCard.
// ¿Qué hace? Muestra la foto disponible y utiliza iniciales cuando la imagen falla.

import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { colors } from '../../../core/theme/theme';
import { Icono } from '../../../presentation/components/Icono';
import { Image } from 'expo-image';
import { styles } from './TripCard.styles';

interface Props {
  nombre: string;
  foto?: string | null;
  compacto?: boolean;
  verificado?: boolean;
}

/** Mantiene un fallback de iniciales cuando no se puede cargar la foto del conductor. */
export function TripCardAvatar({
  nombre,
  foto,
  compacto = false,
  verificado = false,
}: Props) {
  const [urlFallida, setUrlFallida] = useState<string | null>(null);
  const fotoFallida = Boolean(foto && urlFallida === foto);
  const iniciales = nombre.trim().split(/\s+/).filter(Boolean).slice(0, 2)
    .map(parte => parte.charAt(0).toLocaleUpperCase('es-AR')).join('') || '?';

  const avatar = foto && !fotoFallida ? (
    <Image
      source={{ uri: foto }}
      style={compacto ? [styles.avatar, styles.avatarCompacto] : styles.avatar}
      contentFit="cover"
      cachePolicy="memory-disk"
      transition={150}
      accessibilityLabel={'Foto de ' + nombre}
      onError={() => setUrlFallida(foto ?? null)}
    />
  ) : (
    <View style={[
      styles.avatar,
      compacto && styles.avatarCompacto,
      styles.avatarInicialesFondo,
    ]} accessible={false}>
      <Text style={[styles.avatarIniciales, compacto && styles.avatarInicialesCompacto]}>{iniciales}</Text>
    </View>
  );

  if (!verificado) return avatar;

  return (
    <View style={[styles.avatarConInsignia, compacto && styles.avatarConInsigniaCompacto]}>
      {avatar}
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel="Conductor verificado"
        style={styles.avatarInsigniaVerificado}
      >
        <Icono nombre="shield" tamano={11} color={colors.success} />
      </View>
    </View>
  );
}
