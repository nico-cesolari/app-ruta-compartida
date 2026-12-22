// Archivo: mobile/src/presentation/components/errors/TarjetaErrorPantalla.tsx
/** Vista común de las barreras de error: solo presentación, sin lógica de recuperación. */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/theme';

interface Props {
  etiqueta: string;
  titulo: string;
  detalle: string;
  accion: string;
  onAccion: () => void;
}

export function TarjetaErrorPantalla({ etiqueta, titulo, detalle, accion, onAccion }: Props) {
  return (
    <View style={styles.contenedor} accessibilityRole="alert">
      <View style={styles.tarjeta}>
        <Text style={styles.etiqueta}>{etiqueta}</Text>
        <Text style={styles.titulo} accessibilityRole="header">{titulo}</Text>
        <Text style={styles.detalle}>{detalle}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={accion}
          onPress={onAccion}
          style={({ pressed }) => [styles.boton, pressed && styles.botonPresionado]}
        >
          <Text style={styles.textoBoton}>{accion}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
    backgroundColor: colors.background,
  },
  tarjeta: {
    width: '100%',
    maxWidth: 440,
    alignSelf: 'center',
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  etiqueta: {
    color: colors.primaryDark,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
  },
  titulo: {
    marginTop: spacing.sm,
    color: colors.ink,
    fontSize: 21,
    lineHeight: 27,
    fontWeight: '800',
  },
  detalle: {
    marginTop: spacing.sm,
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 21,
  },
  boton: {
    minHeight: 48,
    marginTop: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    borderRadius: radius.lg,
    backgroundColor: colors.primaryAction,
  },
  botonPresionado: { opacity: 0.82 },
  textoBoton: {
    color: colors.onPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
});
