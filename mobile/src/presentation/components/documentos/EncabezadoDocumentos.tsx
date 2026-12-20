// Archivo: mobile/src/presentation/components/documentos/EncabezadoDocumentos.tsx
/** Encabezado compartido por las pantallas de documentación del conductor. */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BotonVolver } from '../BotonVolver';
import { tokensDocumentos as tokens } from '../../../core/theme/tokensDocumentos';

interface Props {
  titulo: string;
  subtitulo: string;
  onVolver: () => void;
}

export function EncabezadoDocumentos({
  titulo,
  onVolver,
}: Props) {
  return (
    <View style={styles.fila}>
      <BotonVolver
        onPress={onVolver}
        accessibilityLabel="Volver"
        colorIcono={tokens.color.acento}
        tamanoIcono={22}
        style={styles.botonVolver}
      />

      <View style={styles.textos}>
        <Text accessibilityRole="header" style={styles.titulo}>
          {titulo}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    marginBottom: tokens.espacio.bloque,
  },
  botonVolver: {
    width: 44,
    height: 44,
    margin: 0,
    borderRadius: tokens.radio.boton,
    backgroundColor: tokens.color.superficie,
    shadowColor: '#1A1F44',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  textos: {
    flex: 1,
    minWidth: 0,
    paddingTop: 1,
    gap: 3,
  },
  titulo: {
    color: tokens.color.principal,
    fontSize: tokens.fuente.titulo,
    lineHeight: 30,
    fontWeight: '800',
    letterSpacing: -0.55,
  },
});