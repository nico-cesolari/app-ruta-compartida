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

        <View testID="accion-buscar-viaje" style={styles.accion}>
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
    minHeight: 184,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    position: 'relative',
    gap: spacing.xs,
    marginTop: spacing.xs,
    marginBottom: spacing.mdPlus,
    paddingLeft: spacing.mdPlus,
    paddingRight: spacing.xs,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
    shadowColor: colors.shadowColor,
    shadowOpacity: 0.035,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 1,
  },

  contenedorCompacto: {
    minHeight: 172,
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
    color: colors.primarySoftText,
    fontFamily: 'Montserrat_800ExtraBold',
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 1.35,
  },

  etiquetaSubrayado: {
    width: 36,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.primary,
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
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: '56%',
    height: '100%',
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    zIndex: 1,
  },

  vehiculoFondoCompacto: {
    width: '53%',
    height: '100%',
  },

  vehiculoMarco: {
    width: 210,
    height: 210,
    position: 'absolute',
    bottom: -8,
    right: -12,
    zIndex: 1,
    flexShrink: 0,
  },

  vehiculoMarcoCompacto: {
    width: 180,
    height: 180,
    bottom: -6,
    right: -10,
  },

  vehiculoImagen: {
    width: 210,
    height: 210,
    flexShrink: 0,
  },

  vehiculoImagenCompacta: {
    width: 180,
    height: 180,
  },

  presionado: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
});
