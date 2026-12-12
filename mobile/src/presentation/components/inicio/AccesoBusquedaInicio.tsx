// Archivo: mobile/src/presentation/components/inicio/AccesoBusquedaInicio.tsx
import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Image as ExpoImage } from 'expo-image';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import { Icono } from '../Icono';
import { useIdioma } from '../../context/IdiomaContext';

const AUTO_CONSULTAR = require('../../../assets/auto-consultar.png');

let promesaAutoConsultar: Promise<void> | null = null;

// Decodifica el recurso local para calentar la caché sin cambiar su fuente visual.
function precargarAutoConsultar(): Promise<void> {
  if (!promesaAutoConsultar) {
    promesaAutoConsultar = ExpoImage.loadAsync(AUTO_CONSULTAR)
      .then(() => undefined)
      .catch(error => {
        promesaAutoConsultar = null;
        throw error;
      });
  }

  return promesaAutoConsultar;
}

void precargarAutoConsultar().catch(error => {
  console.warn('[AUTO] No se pudo precargar el vehículo:', error);
});
interface Props {
  onPress: () => void;
}

/** Acceso principal del pasajero para iniciar una búsqueda. */
export function AccesoBusquedaInicio({ onPress }: Props) {
  const { width } = useWindowDimensions();
  const { t } = useIdioma();
  const pantallaCompacta = width < 360;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('home.searchTitle')}
      accessibilityHint={t('home.searchAccessibilityHint')}
      onPress={onPress}
      style={({ pressed }) => [
        styles.contenedor,
        pantallaCompacta && styles.contenedorCompacto,
        pressed && styles.presionado,
      ]}
    >
      <View style={styles.textos}>
        <View style={styles.etiquetaGrupo}>
          <Text style={styles.etiquetaSuperior}>VIAJES COMPARTIDOS</Text>
          <View style={styles.etiquetaSubrayado} />
        </View>

        <Text style={styles.titulo}>{t('home.searchTitle')}</Text>
        <Text style={styles.descripcion}>{t('home.searchDescription')}</Text>

        <View style={styles.accion}>
          <Text style={styles.accionTexto}>{t('home.searchCta')}</Text>
          <View style={styles.accionIcono}>
            <Icono nombre="arrow-right" tamano={18} color={colors.primaryAction} />
          </View>
        </View>
      </View>

      <View
        style={[
          styles.vehiculoFondo,
          pantallaCompacta && styles.vehiculoFondoCompacto,
        ]}
        pointerEvents="none"
      >
        <View style={[styles.sol, pantallaCompacta && styles.solCompacto]} />

        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 160 204"
          preserveAspectRatio="none"
          style={styles.caminoRuta}
        >
          <Path
            d="M 20 116 C 14 50, 57 88, 80 50 C 125 50, 88 66, 128 66"
            fill="none"
            stroke="#f974163e"
            strokeWidth={3}
            strokeLinecap="round"
            strokeDasharray="7 8"
          />
          <Path
            d="M 128 31.7 C 119.8 31.7 113.7 38.1 113.7 46 C 113.7 56.7 128 66 128 66 C 128 66 142.3 56.7 142.3 46 C 142.3 38.1 136.2 31.7 128 31.7 Z"
            fill="#EF910D"
            stroke="#FFFFFF"
            strokeWidth={2.1}
            strokeLinejoin="round"
          />
          <Circle cx={128} cy={45.7} r={4.9} fill="none" stroke="#FFFFFF" strokeWidth={2.1} />
        </Svg>

        <View style={styles.vehiculoMarco} pointerEvents="none" collapsable={false}>
          <ExpoImage
            source={AUTO_CONSULTAR}
            style={styles.vehiculoImagen}
            contentFit="contain"
            cachePolicy="memory-disk"
            priority="high"
            transition={0}
            accessible={false}
          />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    width: '100%',
    alignSelf: 'stretch',
    minHeight: 222,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    marginTop: spacing.xs,
    marginBottom: spacing.mdPlus,
    paddingLeft: spacing.mdPlus,
    paddingRight: spacing.xs,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#E8DCCB',
    backgroundColor: colors.primarySoftSurface,
    overflow: 'hidden',
    shadowColor: colors.shadowColor,
    shadowOpacity: 0.035,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 1,
  },

  contenedorCompacto: {
    minHeight: 196,
    paddingLeft: spacing.md,
    gap: 0,
  },

  textos: {
    flex: 1,
    minWidth: 0,
    paddingVertical: spacing.lg,
    gap: spacing.sm,
    zIndex: 2,
  },

  etiquetaGrupo: {
    alignSelf: 'flex-start',
    gap: 5,
  },

  etiquetaSuperior: {
    color: '#D9822B',
    fontFamily: 'Montserrat_800ExtraBold',
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 1.35,
  },

  etiquetaSubrayado: {
    width: 36,
    height: 3,
    borderRadius: 2,
    backgroundColor: '#F39A0B',
  },

  titulo: {
    color: colors.ink,
    fontSize: 23,
    lineHeight: 30,
    fontWeight: '800',
    letterSpacing: -0.7,
    maxWidth: 210,
  },

  descripcion: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 21,
    maxWidth: 190,
  },

  accion: {
    alignSelf: 'flex-start',
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.sm,
    paddingLeft: spacing.md,
    paddingRight: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryAction,
  },

  accionTexto: {
    color: colors.onPrimary,
    fontSize: 14,
    fontWeight: '800',
  },

  accionIcono: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
    backgroundColor: colors.onPrimary,
  },

  vehiculoFondo: {
    width: '48%',
    height: 204,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },

  vehiculoFondoCompacto: {
    width: '45%',
    height: 178,
  },

  sol: {
    position: 'absolute',
    width: '97.5%',
    aspectRatio: 1,
    top: '6.86%',
    right: '0.6%',
    borderRadius: 999,
    backgroundColor: colors.primarySoft,
    zIndex: 0,
  },

  solCompacto: {
    width: '95%',
    top: '12%',
  },

  caminoRuta: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 2,
  },

  // Mantiene una caja de renderizado idéntica al entrar y volver de una pantalla.
  vehiculoMarco: {
    width: 162,
    height: 135,
    position: 'absolute',
    bottom: 8,
    right: 3,
    zIndex: 3,
    flexShrink: 0,
  },

  vehiculoImagen: {
    width: 162,
    height: 135,
    flexShrink: 0,
  },

  presionado: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
});
