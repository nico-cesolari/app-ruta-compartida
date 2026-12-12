// Archivo: mobile/src/presentation/components/chat/VisorFotosChat.tsx
import React from 'react';
import ImageView from 'react-native-image-viewing';
import { View, Text } from 'react-native';
import type { AdjuntoMensajeDto } from '../../../data/datasources/ViajesApi';
import { BotonAccion } from '../BotonAccion';
import { Icono } from '../Icono';
import { colors } from '../../../core/theme/theme';
import { styles } from '../../styles/PantallaMensajes.styles';

export interface FotosVisiblesChat {
  adjuntos: AdjuntoMensajeDto[];
  indice: number;
  pie: string;
}

interface Props {
  fotos: FotosVisiblesChat | null;
  onCerrar: () => void;
  guardarFoto: (adjunto: AdjuntoMensajeDto, marcaTemporal: number) => Promise<void>;
  compartirFoto: (adjunto: AdjuntoMensajeDto, marcaTemporal: number) => Promise<void>;
}

/** Presenta fotos del chat y centraliza las acciones de galería y compartir. */
export function VisorFotosChat({
  fotos,
  onCerrar,
  guardarFoto,
  compartirFoto,
}: Props) {
  return (
    <ImageView
      images={fotos?.adjuntos.map(adjunto => ({ uri: adjunto.url })) ?? []}
      imageIndex={fotos?.indice ?? 0}
      visible={Boolean(fotos)}
      onRequestClose={onCerrar}
      swipeToCloseEnabled
      doubleTapToZoomEnabled
      FooterComponent={({ imageIndex }) => {
        const fotoActual = fotos?.adjuntos[imageIndex];
        if (!fotoActual) return null;

        return (
          <View style={styles.visorPie}>
            {fotos?.pie ? <Text style={styles.visorCaption}>{fotos.pie}</Text> : null}
            <View style={styles.visorAcciones}>
              <BotonAccion
                label="Guardar"
                accessibilityLabel="Guardar foto"
                onPress={() => void guardarFoto(fotoActual, Date.now())}
                variante="contorno"
                leadingIcon={<Icono nombre="download" color={colors.onPrimary} tamano={18} />}
                style={styles.visorBoton}
                labelStyle={styles.visorBotonTexto}
              />
              <BotonAccion
                label="Compartir"
                accessibilityLabel="Compartir foto"
                onPress={() => void compartirFoto(fotoActual, Date.now())}
                variante="contorno"
                leadingIcon={<Icono nombre="share" color={colors.onPrimary} tamano={18} />}
                style={styles.visorBoton}
                labelStyle={styles.visorBotonTexto}
              />
            </View>
          </View>
        );
      }}
    />
  );
}
