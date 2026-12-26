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
          <Rect x="0" y="0" width="120" height="96" rx="15" fill="#EAF4E7" />
          <Path d="M0 25 C21 8 42 13 58 25 C77 9 102 13 120 25 L120 0 L0 0 Z" fill="#D9EEF1" />
          <Path d="M0 58 C24 44 40 49 56 60 C78 45 99 49 120 61 L120 96 L0 96 Z" fill="#B9D7A7" />
          <Path d="M5 96 C22 77 48 80 60 65 C73 49 50 41 61 28 C67 21 78 19 91 8" fill="none" stroke="#65737C" strokeWidth="18" strokeLinecap="round" />
          <Path d="M5 96 C22 77 48 80 60 65 C73 49 50 41 61 28 C67 21 78 19 91 8" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeDasharray="6 7" strokeLinecap="round" />
          <Path d="M17 55 C14 47 16 38 22 31 C28 38 30 47 27 56 Z" fill="#67966B" />
          <Path d="M22 54 L22 66 M22 45 L17 40 M22 48 L27 42" stroke="#47734D" strokeWidth="1.5" strokeLinecap="round" />
          <Path d="M103 80 C100 73 102 66 107 61 C112 67 113 74 110 81 Z" fill="#67966B" />
          <Path d="M107 79 L107 88 M107 71 L103 68 M107 74 L111 70" stroke="#47734D" strokeWidth="1.4" strokeLinecap="round" />
          <Path d="M20 73 L29 65 L49 66 L58 74 L56 84 L22 84 Z" fill="#D96E2D" stroke="#A94F1C" strokeWidth="1.5" strokeLinejoin="round" />
          <Path d="M29 66 L34 59 L47 60 L53 68 Z" fill="#BCE0E7" stroke="#A94F1C" strokeWidth="1.2" strokeLinejoin="round" />
          <Path d="M33 61 L33 67 L51 69" fill="none" stroke="#FFFFFF" strokeWidth="1.1" />
          <Circle cx="30" cy="84" r="4.1" fill="#263449" />
          <Circle cx="49" cy="84" r="4.1" fill="#263449" />
          <Path d="M87 12 C80 12 75 17 75 24 C75 33 87 45 87 45 C87 45 99 33 99 24 C99 17 94 12 87 12 Z" fill="#E47631" stroke="#A94F1C" strokeWidth="1.5" />
          <Circle cx="87" cy="24" r="4.2" fill="#FFF9F1" />
        </Svg>
      </View>

      <View style={styles.textos}>
        <Text style={styles.titulo} numberOfLines={2}>{t('home.nearbyDemandTitle')}</Text>
        <Text style={styles.subtitulo} numberOfLines={2}>{t('home.nearbyDemandSubtitle')}</Text>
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
  titulo: { color: colors.ink, fontSize: fontSize.md, lineHeight: 21, fontWeight: '800', letterSpacing: -0.2 },
  subtitulo: { color: colors.textMuted, fontSize: 13, lineHeight: 19, fontWeight: '500' },
});
