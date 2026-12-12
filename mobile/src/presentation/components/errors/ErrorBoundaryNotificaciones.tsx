// Archivo: mobile/src/presentation/components/errors/ErrorBoundaryNotificaciones.tsx
/**
 * Aísla fallos de renderizado de la bandeja para que no desmonten la aplicación completa.
 */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/theme';

interface Props {
  children: React.ReactNode;
  onVolver: () => void;
}

interface State {
  fallo: boolean;
}

export class ErrorBoundaryNotificaciones extends React.Component<Props, State> {
  state: State = { fallo: false };

  static getDerivedStateFromError(): State {
    return { fallo: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[Notificaciones] Fallo al renderizar la bandeja:', error, info.componentStack);
  }

  render() {
    if (!this.state.fallo) return this.props.children;

    return (
      <View style={styles.contenedor}>
        <View style={styles.tarjeta}>
          <Text style={styles.etiqueta}>NOTIFICACIONES</Text>
          <Text style={styles.titulo}>No pudimos abrir esta pantalla</Text>
          <Text style={styles.detalle}>
            Ocurrió un problema al mostrar las notificaciones. La aplicación sigue disponible.
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Volver al inicio"
            onPress={this.props.onVolver}
            style={({ pressed }) => [styles.boton, pressed && styles.botonPresionado]}
          >
            <Text style={styles.textoBoton}>Volver al inicio</Text>
          </Pressable>
        </View>
      </View>
    );
  }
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
