/** Presenta la imagen de portada y los datos principales de un evento. */
// Archivo: mobile/src/presentation/components/EventoPortada.tsx
// Tarjeta de evento: portada, título y metadatos con jerarquía visual clara, sin contorno.

import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { colors, fontSize, radius, shadow, spacing } from '../../core/theme/theme';
import { interpretarFechaCalendarioLocal } from '../../core/utils/formato';
import type { Evento } from '../../modules/eventos';
import { Icono } from './Icono';

interface Props {
  evento: Evento;
  /** Alto de la tarjeta completa, incluida la información inferior. */
  altura?: number;
}

function imagenDeRespaldo(evento: Evento): string {
  const texto = `${evento.nombre} ${evento.descripcion ?? ''}`.toLocaleLowerCase('es-AR');
  if (/f[uú]tbol|deport|marat[oó]n|rugby|tenis|b[aá]squet|carrera|automovil|moto/.test(texto)) {
    return 'https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=1000&q=85';
  }
  if (/teatro|cine|pel[ií]cula|danza|ballet|espect[aá]culo/.test(texto)) {
    return 'https://images.unsplash.com/photo-1503095396549-807759245b35?w=1000&q=85';
  }
  if (/tecnolog[ií]a|congreso|universidad|charla|conferencia|emprend/.test(texto)) {
    return 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1000&q=85';
  }
  if (/feria|gastronom|comida|mercado/.test(texto)) {
    return 'https://images.unsplash.com/photo-1517457373958-b7bdd4587205?w=1000&q=85';
  }
  return 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=1000&q=85';
}

function obtenerImagen(evento: Evento): string {
  const url = evento.imagenUrl?.trim();
  return url?.startsWith('https://') ? url : imagenDeRespaldo(evento);
}

export const EventoPortada = React.memo(function EventoPortada({ evento, altura = 230 }: Props) {
  const [urlFallida, setUrlFallida] = useState<string | null>(null);
  const [imagenCargadaPara, setImagenCargadaPara] = useState<string | null>(null);
  const imagenPrincipal = obtenerImagen(evento);
  const respaldo = imagenDeRespaldo(evento);
  // Derivar la imagen evita un render intermedio y restablece automáticamente el respaldo si cambia la URL.
  const respaldoUsado = urlFallida === imagenPrincipal;
  const uri = respaldoUsado ? respaldo : imagenPrincipal;
  const imagenCargada = imagenCargadaPara === uri;

  const fechaCalendario = interpretarFechaCalendarioLocal(evento.fechaInicio);
  const fecha = fechaCalendario
    ? fechaCalendario.toLocaleDateString('es-AR', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : 'Fecha a confirmar';
  const lugar = evento.ubicacion?.trim() || 'Lugar a confirmar';
  // Deja espacio suficiente para título, fecha y lugar sin recortar la tarjeta.
  const alturaImagen = Math.max(108, altura - 104);

  return (
    <View style={[styles.contenedor, { minHeight: altura }]}>
      <View style={[styles.portada, { height: alturaImagen }]}>
        <Image
          accessible={false}
          source={{ uri }}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={120}
          style={styles.imagen}
          onLoad={() => setImagenCargadaPara(uri)}
          onError={() => {
            if (!respaldoUsado && uri !== respaldo) setUrlFallida(imagenPrincipal);
          }}
        />
        {!imagenCargada ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.placeholderImagen]} /> : null}
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.velo]} />
      </View>
      <View style={styles.detalles}>
        <Text numberOfLines={3} style={styles.nombre}>{evento.nombre}</Text>
        <View style={styles.metadato}>
          <Icono nombre="calendar" tamano={14} color={colors.primaryDark} />
          <Text numberOfLines={1} style={styles.textoMetadato}>{fecha}</Text>
        </View>
        <View style={styles.metadato}>
          <Icono nombre="map-pin" tamano={14} color={colors.primaryDark} />
          <Text numberOfLines={2} style={styles.textoMetadato}>{lugar}</Text>
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  contenedor: {
    width: '100%',
    overflow: 'hidden',
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  portada: { width: '100%', backgroundColor: colors.primaryDark, overflow: 'hidden', position: 'relative' },
  imagen: { ...StyleSheet.absoluteFill, opacity: 0.98 },
  placeholderImagen: { ...StyleSheet.absoluteFill, backgroundColor: colors.primarySoft },
  velo: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(13, 24, 39, 0.14)' },
  detalles: { paddingHorizontal: spacing.md, paddingVertical: spacing.md, gap: 6, backgroundColor: colors.surface },
  nombre: { color: colors.ink, fontSize: fontSize.md, lineHeight: 21, fontWeight: '700', marginBottom: 3, letterSpacing: -0.2 },
  metadato: { minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  textoMetadato: { flex: 1, color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 16, textTransform: 'capitalize' },
});
