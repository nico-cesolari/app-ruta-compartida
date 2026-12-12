// Archivo: mobile/src/presentation/components/errors/ErrorBoundaryAplicacion.tsx
/**
 * Aísla errores de renderizado para que una pantalla dañada no cierre la aplicación.
 * No registra mensajes, props ni datos del usuario.
 */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/theme';

interface Props {
  children: React.ReactNode;
}

interface State {
  fallido: boolean;
  version: number;
}

export class ErrorBoundaryAplicacion extends React.Component<Props, State> {
  state: State = { fallido: false, version: 0 };

  static getDerivedStateFromError(): Partial<State> {
    return { fallido: true };
  }

  componentDidCatch(): void {
    // La telemetría externa se mantiene desacoplada; nunca volcamos datos o props al log.
    if (__DEV__) console.warn('[App] Se aisló un error de renderizado.');
  }

  private reintentar = (): void => {
    this.setState(estado => ({
      fallido: false,
      version: estado.version + 1,
    }));
  };

  render(): React.ReactNode {
    if (this.state.fallido) {
      return (
        <View style={styles.contenedor} accessibilityRole="alert">
          <View style={styles.tarjeta}>
            <Text style={styles.etiqueta}>RUTA COMPARTIDA</Text>
            <Text style={styles.titulo} accessibilityRole="header">
              Tuvimos un problema inesperado
            </Text>
            <Text style={styles.detalle}>
              La aplicación sigue disponible. Podés volver a intentar abrir la pantalla.
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Reintentar"
              onPress={this.reintentar}
              style={({ pressed }) => [styles.boton, pressed && styles.botonPresionado]}
            >
              <Text style={styles.textoBoton}>Reintentar</Text>
            </Pressable>
          </View>
        </View>
      );
    }

    return <React.Fragment key={this.state.version}>{this.props.children}</React.Fragment>;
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
