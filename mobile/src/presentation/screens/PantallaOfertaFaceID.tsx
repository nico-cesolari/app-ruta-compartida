// Archivo: mobile/src/presentation/screens/PantallaOfertaFaceID.tsx
/** Presenta la opción de habilitar autenticación biométrica. */
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, spacing } from '../../core/theme/theme';
import { Icono } from '../components/Icono';
import { PrimaryButton } from '../components/PrimaryButton';
import { BotonAccion } from '../components/BotonAccion';
import { ScreenContainer } from '../components/ScreenContainer';

interface Props {
  onActivar: () => Promise<void>;
  onOmitir: () => void;
}

export function OfertaFaceIDScreen({ onActivar, onOmitir }: Props) {
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function activar() {
    setCargando(true);
    setError(null);
    try {
      await onActivar();
    } catch {
      setError('No pudimos activar la biometría. Podés hacerlo más tarde desde tu perfil.');
    } finally {
      setCargando(false);
    }
  }

  return (
    <ScreenContainer>
      <View style={styles.contenido}>
        <View style={styles.icono}>
          <Icono nombre="lock" tamano={36} color={colors.primaryDark} />
        </View>
        <Text style={styles.titulo}>Entrá más rápido la próxima vez</Text>
        <Text style={styles.subtitulo}>Activá Face ID o la biometría del dispositivo para proteger tu cuenta y evitar escribir la contraseña en futuros accesos.</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <View style={styles.acciones}>
          <PrimaryButton titulo="Activar biometría" onPress={activar} cargando={cargando} />
          <BotonAccion
            label="Ahora no"
            accessibilityLabel="Omitir activación de biometría"
            variante="texto"
            disabled={cargando}
            onPress={onOmitir}
            style={styles.ahoraNo}
            labelStyle={styles.ahoraNoTexto}
          />
        </View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  contenido: { flex: 1, justifyContent: 'center', paddingBottom: spacing.xl },
  icono: { width: 76, height: 76, borderRadius: 24, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg },
  titulo: { color: colors.ink, fontSize: 28, fontWeight: '700', letterSpacing: -0.5 },
  subtitulo: { color: colors.textMuted, fontSize: fontSize.md, lineHeight: 24, marginTop: spacing.sm },
  acciones: { marginTop: spacing.xl, gap: spacing.sm },
  ahoraNo: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  ahoraNoTexto: { color: colors.textMuted, fontSize: fontSize.md, fontWeight: '700' },
  error: { color: colors.danger, fontSize: fontSize.sm, marginTop: spacing.md },
});
