import React from 'react';
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import { Icono } from '../Icono';
import { useIdioma } from '../../context/IdiomaContext';

interface Props {
  onPress: () => void;
}

/** Acceso principal del pasajero: tarjeta visual para iniciar una búsqueda. */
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
        <Text style={styles.etiquetaSuperior}>VIAJES COMPARTIDOS</Text>
        <Text style={styles.titulo}>{t('home.searchTitle')}</Text>
        <Text style={styles.descripcion}>{t('home.searchDescription')}</Text>
        <View style={styles.accion}>
          <Text style={styles.accionTexto}>{t('home.searchCta')}</Text>
          <View style={styles.accionIcono}>
            <Icono nombre="arrow-right" tamano={18} color={colors.primaryAction} />
          </View>
        </View>
      </View>
      <View style={[styles.vehiculoFondo, pantallaCompacta && styles.vehiculoFondoCompacto]} pointerEvents="none">
        <View style={[styles.sol, pantallaCompacta && styles.solCompacto]} />
        <View style={styles.marcadorDestino}>
          <Icono nombre="map-pin" tamano={27} color={colors.primaryAction} />
        </View>
        <Image
          source={require('../../../assets/vehiculo-consultar.png')}
          style={[styles.vehiculo, pantallaCompacta && styles.vehiculoCompacto]}
          resizeMode="contain"
          accessible={false}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  contenedor: {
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
    borderColor: colors.primarySoftBorder,
    backgroundColor: colors.primarySoftSurface,
    overflow: 'hidden',
    shadowColor: colors.shadowColor,
    shadowOpacity: 0.035,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 },
    elevation: 1,
  },
  contenedorCompacto: { minHeight: 196, paddingLeft: spacing.md, gap: 0 },
  textos: { flex: 1, minWidth: 0, paddingVertical: spacing.lg, gap: spacing.sm, zIndex: 2 },
  etiquetaSuperior: {
    color: colors.primaryDark,
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '900',
    letterSpacing: 1.25,
  },
  titulo: {
    color: colors.ink,
    fontSize: 23,
    lineHeight: 30,
    fontWeight: '800',
    letterSpacing: -0.7,
    maxWidth: 210,
  },
  descripcion: { color: colors.textMuted, fontSize: 14, lineHeight: 21, maxWidth: 190 },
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
  accionTexto: { color: colors.onPrimary, fontSize: 14, fontWeight: '800' },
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
    marginRight: 0,
    position: 'relative',
  },
  sol: {
    position: 'absolute',
    width: 156,
    height: 156,
    top: 14,
    right: 1,
    borderRadius: 78,
    backgroundColor: colors.primarySoft,
  },
  solCompacto: { width: 128, height: 128, borderRadius: 64, top: 25 },
  marcadorDestino: {
    position: 'absolute',
    top: 33,
    right: 22,
    zIndex: 3,
    width: 37,
    height: 37,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 19,
    backgroundColor: colors.surface,
  },
  vehiculo: { width: 166, height: 138, position: 'absolute', bottom: 14, right: 0 },
  vehiculoFondoCompacto: { width: '45%', height: 178 },
  vehiculoCompacto: { width: 138, height: 116, right: 0, bottom: 12 },
  presionado: { opacity: 0.9, transform: [{ scale: 0.99 }] },
});
