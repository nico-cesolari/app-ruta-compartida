// Archivo: mobile/src/presentation/screens/PantallaRecuperarContrasena.tsx
/** Permite solicitar la recuperación de una contraseña por correo. */
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, spacing } from '../../core/theme/theme';
import { esCorreoValido } from '../../domain/validation/credenciales';
import { CampoTexto } from '../components/CampoTexto';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { Icono } from '../components/Icono';

interface Props {
  onEnviar: (correo: string) => Promise<void>;
  onVolver: () => void;
}

const MENSAJE_CONFIRMACION = 'Si ese correo existe, te enviamos un enlace para restablecer la contraseña. Revisá tu bandeja de entrada y la carpeta de spam.';

export function RecuperarContrasenaScreen({ onEnviar, onVolver }: Props) {
  const [correo, setCorreo] = useState('');
  const [correoTocado, setCorreoTocado] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [confirmado, setConfirmado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const correoValido = esCorreoValido(correo.trim());

  async function enviar() {
    setCorreoTocado(true);
    setError(null);
    if (!correoValido || cargando) return;
    setCargando(true);
    try {
      await onEnviar(correo.trim().toLowerCase());
      // El backend siempre responde igual, exista o no una cuenta con ese correo.
      setConfirmado(true);
    } catch {
      setError('No pudimos enviar la solicitud por un problema de conexión. Revisá tu internet e intentá nuevamente.');
    } finally {
      setCargando(false);
    }
  }

  return (
    <ScreenContainer>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          contentContainerStyle={styles.contenido}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          showsVerticalScrollIndicator={false}
        >
          <Pressable onPress={onVolver} hitSlop={12} accessibilityRole="button" accessibilityLabel="Volver" style={styles.volver}>
            <Icono nombre="arrow-left" tamano={20} color={colors.primaryDark} />
          </Pressable>

          <View style={styles.encabezado}>
            <View style={styles.icono}>
              <Text style={styles.iconoTexto}>↗</Text>
            </View>
            <Text style={styles.titulo}>{confirmado ? 'Revisá tu correo' : 'Recuperá tu contraseña'}</Text>
            <Text style={styles.subtitulo}>
              {confirmado
                ? MENSAJE_CONFIRMACION
                : 'Ingresá el correo asociado a tu cuenta y te enviaremos un enlace para crear una contraseña nueva.'}
            </Text>
          </View>

          {!confirmado ? (
            <View style={styles.formulario}>
              <CampoTexto
                etiqueta="Correo electrónico"
                placeholder="nombre@correo.com"
                value={correo}
                onChangeText={valor => { setCorreo(valor); setError(null); }}
                onFocus={() => setCorreoTocado(false)}
                onBlur={() => setCorreoTocado(true)}
                error={correoTocado && correo.trim().length > 0 && !correoValido ? 'Ingresá un correo válido.' : undefined}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                returnKeyType="send"
                onSubmitEditing={enviar}
                editable={!cargando}
              />
              {error ? <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text> : null}
              <PrimaryButton
                titulo="Enviar enlace"
                onPress={enviar}
                cargando={cargando}
                deshabilitado={!correoValido || cargando}
              />
            </View>
          ) : (
            <View style={styles.formulario}>
              <View style={styles.confirmacion}>
                <Text style={styles.confirmacionTitulo}>Solicitud recibida</Text>
                <Text style={styles.confirmacionTexto}>Si recibís el correo, el enlace vence en 60 minutos y se puede usar una sola vez.</Text>
              </View>
              <PrimaryButton titulo="Iniciar sesión" onPress={onVolver} />
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  contenido: { flexGrow: 1, paddingBottom: spacing.xl },
  volver: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  encabezado: { alignItems: 'flex-start', marginTop: spacing.xl, marginBottom: spacing.lg },
  icono: { width: 50, height: 50, borderRadius: 16, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md },
  iconoTexto: { color: colors.primaryDark, fontSize: 25, fontWeight: '700' },
  titulo: { color: colors.ink, fontSize: 28, fontWeight: '700', letterSpacing: -0.5 },
  subtitulo: { color: colors.textMuted, fontSize: fontSize.md, lineHeight: 23, marginTop: spacing.sm },
  formulario: { marginTop: spacing.md },
  error: { color: colors.danger, fontSize: fontSize.sm, marginTop: -spacing.xs, marginBottom: spacing.sm },
  confirmacion: { padding: spacing.md, borderRadius: 16, backgroundColor: colors.primarySoft, marginBottom: spacing.md, gap: spacing.xs },
  confirmacionTitulo: { color: colors.ink, fontSize: fontSize.md, fontWeight: '700' },
  confirmacionTexto: { color: colors.textMuted, fontSize: fontSize.sm + 1, lineHeight: 21 },
});
