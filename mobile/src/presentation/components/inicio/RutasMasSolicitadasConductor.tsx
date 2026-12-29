// Archivo: mobile/src/presentation/components/inicio/RutasMasSolicitadasConductor.tsx
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors, fontSize, radius, shadow, spacing } from '../../../core/theme/theme';
import { useIdioma } from '../../context/IdiomaContext';
import { Icono } from '../Icono';

interface Props {
  visible: boolean;
  onAbrirSolicitudes: () => void;
}

/** Acceso directo a las rutas que concentran más demanda en la zona del conductor. */
export function RutasMasSolicitadasConductor({ visible, onAbrirSolicitudes }: Props) {
  const { t } = useIdioma();
  if (!visible) return null;

  return (
    <Pressable
      testID="driver-home-nearby-demand"
      accessibilityRole="button"
      accessibilityLabel={`${t('home.nearbyDemandTitle')}. ${t('home.nearbyDemandSubtitle')}`}
      accessibilityHint="Abre las alertas de pasajeros y las rutas solicitadas cerca tuyo."
      onPress={onAbrirSolicitudes}
      style={({ pressed }) => [styles.tarjeta, pressed && styles.tarjetaPresionada]}
    >
      <View style={styles.ilustracion}>
        <Svg width="112" height="88" viewBox="0 0 120 96">
          <Rect x="0" y="0" width="120" height="96" rx="15" fill="#FFF4E9" />
          <Path d="M-8 18 C17 6 34 12 48 25 C62 38 83 35 128 12" fill="none" stroke="#F3E4D7" strokeWidth="16" strokeLinecap="round" />
          <Path d="M-8 75 C18 59 31 62 45 76 C62 92 87 84 128 58" fill="none" stroke="#F0DFD1" strokeWidth="13" strokeLinecap="round" />
          <Path d="M27 -8 C22 16 32 28 45 39 C60 51 57 65 45 105" fill="none" stroke="#EAD9CA" strokeWidth="7" strokeLinecap="round" />
          <Path d="M92 -6 C79 15 82 28 98 39 C111 48 115 66 106 103" fill="none" stroke="#EAD9CA" strokeWidth="7" strokeLinecap="round" />
          <Path d="M9 79 C26 67 37 66 49 74 C64 85 78 74 77 58 C76 43 61 40 66 27 C70 17 84 14 103 9" fill="none" stroke="#D96E2D" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
          <Path d="M9 79 C26 67 37 66 49 74 C64 85 78 74 77 58 C76 43 61 40 66 27 C70 17 84 14 103 9" fill="none" stroke="#FFFDF9" strokeWidth="1.7" strokeDasharray="4 5" strokeLinecap="round" strokeLinejoin="round" />
          <Circle cx="18" cy="73" r="8.5" fill="#FFFDF9" stroke="#D96E2D" strokeWidth="3" />
          <Circle cx="18" cy="73" r="2.5" fill="#D96E2D" />
          <Circle cx="103" cy="13" r="11" fill="#FFFDF9" stroke="#D96E2D" strokeWidth="3" />
          <Circle cx="103" cy="13" r="4" fill="#D96E2D" />
          <Circle cx="54" cy="18" r="2" fill="#D4B9A4" />
          <Circle cx="18" cy="34" r="2.3" fill="#D4B9A4" />
          <Circle cx="103" cy="72" r="2.3" fill="#D4B9A4" />
          <Path d="M78 85 h19 M84 80 v10" stroke="#D4B9A4" strokeWidth="1.5" strokeLinecap="round" />
        </Svg>
      </View>

      <View style={styles.textos}>
        <Text
          style={styles.titulo}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.78}
        >
          {t('home.nearbyDemandTitle')}
        </Text>
        <Text
          style={styles.subtitulo}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.72}
        >
          {t('home.nearbyDemandSubtitle')}
        </Text>
      </View>
      <Icono nombre="chevron-right" tamano={21} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tarjeta: {
    marginTop: spacing.md,
    minHeight: 122,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  tarjetaPresionada: { opacity: 0.82, transform: [{ scale: 0.995 }] },
  ilustracion: {
    width: 112,
    height: 88,
    flexShrink: 0,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: '#EAF4E7',
  },
  textos: { flex: 1, minWidth: 0, gap: spacing.xs },
  titulo: {
    color: colors.ink,
    fontSize: fontSize.md,
    lineHeight: 21,
    fontWeight: '800',
    letterSpacing: -0.3,
    includeFontPadding: false,
  },
  subtitulo: {
    color: colors.textMuted,
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: '500',
    letterSpacing: -0.1,
    includeFontPadding: false,
  },
});
