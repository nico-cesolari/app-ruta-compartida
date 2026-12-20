
// Archivo: mobile/src/presentation/screens/PantallaSinConexion.tsx
/** Informa la falta de conexión y permite reintentar la comunicación. */
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Feather } from '@expo/vector-icons';
import { colors, spacing } from '../../core/theme/theme';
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
  const titulo = reintentando
    ? 'Restableciendo conexión'
    : 'Sin conexión';

  const descripcion = reintentando
    ? 'Estamos comprobando el acceso a Ruta Compartida y preparando la aplicación.'
    : falloReintento
      ? 'Todavía no pudimos restablecer la conexión. Revisá tu conexión a internet y volvé a intentar.'
      : 'No pudimos comunicarnos con Ruta Compartida. Revisá tu conexión a internet e intentá de nuevo.';
  return (
    <ScreenContainer
      degradado={['#FFF1E0', '#F6F7FB']}
      alturaDegradado={440}
      fondo="#F6F7FB"
    >
      <View style={styles.contenido}>
        {/* Espacio reservado para el logo de desconexión. */}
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

        <Text style={styles.titulo} accessibilityRole="header">
          {titulo}
        </Text>

        <Text style={styles.descripcion} accessibilityLiveRegion="polite">
          {descripcion}
        </Text>

        <View style={styles.acciones}>
          <PrimaryButton
            titulo={reintentando ? 'Comprobando conexión…' : 'Reintentar'}
            accessibilityLabel="Volver a comprobar la conexión"
            accessibilityHint="Intenta comunicarse nuevamente con Ruta Compartida."
            onPress={onReintentar}
            cargando={reintentando}
            deshabilitado={reintentando}
            anchoCompleto
            leadingIcon={
              <Feather
                name="refresh-cw"
                size={19}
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
    paddingHorizontal: spacing.sm,
    paddingBottom: 0,
  },
  logo: {
    width: 220,
    height: 190,
    marginBottom: 2,
    resizeMode: 'contain',
  },
  titulo: {
    color: colors.ink,
    fontSize: 32,
    lineHeight: 40,
    fontWeight: '800',
    letterSpacing: -0.8,
    textAlign: 'center',
    marginTop: 0,
    marginBottom: 18,
  },
  descripcion: {
    maxWidth: 370,
    marginTop: 0,
    color: colors.textMuted,
    fontSize: 15,
    lineHeight: 24,
    fontWeight: '500',
    textAlign: 'center',
    paddingHorizontal: spacing.xs,
  },
  acciones: {
    width: '100%',
    maxWidth: 370,
    marginTop: 32,
  },
  boton: {
    minHeight: 58,
    borderRadius: 999,
  },
  botonTexto: {
    fontSize: 17,
    lineHeight: 23,
    fontWeight: '700',
  },
  estadoCargando: {
    width: '100%',
    maxWidth: 370,
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    marginTop: 32,
    paddingHorizontal: spacing.md,
  },

  textoCargando: {
    flexShrink: 1,
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 21,
    fontWeight: '600',
    textAlign: 'center',
  },
});