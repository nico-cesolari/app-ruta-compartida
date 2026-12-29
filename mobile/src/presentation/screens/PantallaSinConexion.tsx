
// Archivo: mobile/src/presentation/screens/PantallaSinConexion.tsx
/** Informa la falta de conexión y permite reintentar la comunicación. */
import React from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../core/theme/theme';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';

interface Props {
  onReintentar: () => void;
  reintentando?: boolean;
  falloReintento?: boolean;
}

/** Presenta un estado de desconexión simple y permite recuperar el servicio. */
export function SinConexion({
  onReintentar,
  reintentando = false,
  falloReintento = false,
}: Props) {
  const mostrarFallo = falloReintento && !reintentando;
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  // Ubica el centro del bloque al 43,5 % de la altura disponible de pantalla.
  const alturaSegura = height - insets.top - insets.bottom;
  const desplazamientoVertical =
    height * 0.435 - insets.top - alturaSegura / 2;

  return (
    <ScreenContainer
      edges={['top', 'bottom', 'left', 'right']}
      fondo={colors.background}
      sinPadding
    >
      <View
        style={[
          styles.contenido,
          {
            transform: [{ translateY: desplazamientoVertical }],
          },
        ]}
      >
        <Image
          source={require('../../assets/logo-wifi-sin-conexion.png')}
          style={styles.logo}
          contentFit="contain"
          accessibilityLabel="Ilustración de sin conexión"
          onError={error => {
            console.warn(
              '[SinConexion] No se pudo cargar el logo:',
              error.error,
            );
          }}
        />

        <Text
          style={styles.titulo}
          accessibilityRole="header"
        >
          Sin conexión
        </Text>

        <Text
          style={styles.descripcion}
          accessibilityLiveRegion="polite"
        >
          {mostrarFallo
            ? 'Todavía no pudimos conectar con Ruta Compartida. Seguimos probando cada pocos segundos.'
            : 'Revisá tu conexión a internet y volvé a intentar.'}
        </Text>

        <View style={styles.acciones}>
          <PrimaryButton
            titulo="Reintentar"
            accessibilityLabel="Reintentar conexión"
            accessibilityHint="Vuelve a comprobar el acceso a Ruta Compartida."
            onPress={onReintentar}
            cargando={reintentando}
            deshabilitado={reintentando}
            anchoCompleto
            leadingIcon={
              <Feather
                name="refresh-cw"
                size={16}
                color={colors.onPrimary}
              />
            }
            style={styles.boton}
            labelStyle={styles.botonTexto}
          />
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  contenido: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },

  logo: {
    width: 187,
    height: 162,
    marginBottom: 24,
  },

  titulo: {
    color: colors.ink,
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 8,
  },

  descripcion: {
    width: '100%',
    maxWidth: 260,
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '500',
    textAlign: 'center',
  },

  acciones: {
    width: '100%',
    maxWidth: 300,
    alignSelf: 'center',
    marginTop: 28,
  },

  boton: {
    width: '100%',
    height: 52,
    minHeight: 52,
    borderRadius: 14,
  },

  botonTexto: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
  },
});
