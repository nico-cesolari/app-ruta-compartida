// Archivo: mobile/src/presentation/screens/PantallaSinConexion.tsx
/** Informa la falta de conectividad y permite reintentar la conexión. */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, fontSize, spacing } from '../../core/theme/theme';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';

interface Props {
  onReintentar: () => void;
  reintentando?: boolean;
  /** true si el último reintento no logró conectarse. */
  falloReintento?: boolean;
}

export function SinConexion({
  onReintentar,
  reintentando = false,
  falloReintento = false,
}: Props) {
  return (
    <ScreenContainer>
      <View style={styles.centro}>
        <View
          style={styles.circulo}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Feather name="wifi-off" size={44} color={colors.primary} />
        </View>
        <Text style={styles.titulo} accessibilityRole="header">Sin conexión</Text>
        <Text style={styles.texto}>
          No pudimos comunicarnos con Ruta Compartida. Revisá tu conexión a internet e intentá de nuevo.
        </Text>
        <View style={styles.ayuda}>
          <View style={styles.paso}>
            <Feather name="check-circle" size={16} color={colors.primary} />
            <Text style={styles.pasoTexto}>Comprobá que el WiFi o los datos móviles estén activos.</Text>
          </View>
          <View style={styles.paso}>
            <Feather name="refresh-cw" size={16} color={colors.primary} />
            <Text style={styles.pasoTexto}>Si ya tenés conexión, volvé a intentar.</Text>
          </View>
        </View>
        {falloReintento && !reintentando ? (
          <Text style={styles.fallo} accessibilityLiveRegion="polite">
            La conexión todavía no se restableció. Probá nuevamente en unos segundos.
          </Text>
        ) : null}
        <View style={styles.boton}>
          <PrimaryButton
            titulo={reintentando ? 'Comprobando conexión…' : 'Reintentar'}
            accessibilityLabel="Volver a comprobar la conexión"
            onPress={onReintentar}
            cargando={reintentando}
            deshabilitado={reintentando}
          />
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  centro: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl,
  },
  circulo: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: colors.primaryTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titulo: {
    fontSize: fontSize.xl,
    fontWeight: '700',
    color: colors.text,
    marginTop: spacing.lg,
  },
  texto: {
    fontSize: fontSize.md,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 24,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.lg,
    maxWidth: 380,
  },
  ayuda: {
    width: '100%',
    maxWidth: 380,
    marginTop: spacing.lg,
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: 16,
    backgroundColor: colors.primarySoftSurface,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
  },
  paso: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  pasoTexto: {
    flex: 1,
    color: colors.text,
    fontSize: fontSize.sm,
    lineHeight: 20,
  },
  fallo: {
    fontSize: fontSize.sm,
    color: colors.danger,
    textAlign: 'center',
    marginTop: spacing.md,
    paddingHorizontal: spacing.md,
    lineHeight: 20,
  },
  boton: { width: '100%', maxWidth: 380, marginTop: spacing.lg },
});
