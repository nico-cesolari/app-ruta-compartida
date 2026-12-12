// Archivo: mobile/src/presentation/screens/PantallaRestablecerContrasena.tsx
/** Permite establecer una contraseña nueva mediante un token de recuperación. */
import React, { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, spacing } from '../../core/theme/theme';
import { LARGO_MINIMO_CONTRASENA } from '../../domain/validation/credenciales';
import { CampoTexto, TextInputRef } from '../components/CampoTexto';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { Icono } from '../components/Icono';

interface Props {
  token: string;
  onRestablecer: (token: string, contrasena: string) => Promise<void>;
  onVolverLogin: () => void;
}

export function RestablecerContrasenaScreen({ token, onRestablecer, onVolverLogin }: Props) {
  const [contrasena, setContrasena] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [tocoContrasena, setTocoContrasena] = useState(false);
  const [tocoConfirmacion, setTocoConfirmacion] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [completado, setCompletado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const refConfirmacion = useRef<TextInputRef>(null);

  const errorContrasena = tocoContrasena
    ? /\s/.test(contrasena)
      ? 'La contraseña no puede contener espacios.'
      : contrasena.length > 128
        ? 'La contraseña no puede superar los 128 caracteres.'
        : contrasena.length < LARGO_MINIMO_CONTRASENA
          ? `Usá al menos ${LARGO_MINIMO_CONTRASENA} caracteres.`
          : undefined
    : undefined;
  const errorConfirmacion = tocoConfirmacion && contrasena !== confirmacion
    ? 'Las contraseñas no coinciden.'
    : undefined;
  const puedeEnviar = contrasena.length >= LARGO_MINIMO_CONTRASENA
    && contrasena.length <= 128
    && !/\s/.test(contrasena)
    && contrasena === confirmacion
    && !cargando;

  async function enviar() {
    setTocoContrasena(true);
    setTocoConfirmacion(true);
    setError(null);
    if (!puedeEnviar || cargando) return;
    setCargando(true);
    try {
      await onRestablecer(token, contrasena);
      setCompletado(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'El enlace venció o ya fue utilizado. Solicitá uno nuevo.');
    } finally {
      setCargando(false);
    }
  }

  return (
    <ScreenContainer>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.contenido} keyboardShouldPersistTaps="handled" keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'} showsVerticalScrollIndicator={false}>
          <Pressable onPress={onVolverLogin} hitSlop={12} accessibilityRole="button" accessibilityLabel="Volver al inicio de sesión" style={styles.volver}>
            <Icono nombre="arrow-left" tamano={20} color={colors.primaryDark} />
          </Pressable>
          <View style={styles.encabezado}>
            <Text style={styles.titulo}>{completado ? 'Contraseña actualizada' : 'Elegí una contraseña nueva'}</Text>
            <Text style={styles.subtitulo}>
              {completado
                ? 'Tu contraseña se cambió correctamente. Ya podés iniciar sesión con la nueva clave.'
                : `Usá al menos ${LARGO_MINIMO_CONTRASENA} caracteres para proteger tu cuenta.`}
            </Text>
          </View>
          {!completado ? (
            <View style={styles.formulario}>
              <CampoTexto
                etiqueta="Nueva contraseña"
                placeholder={`Mínimo ${LARGO_MINIMO_CONTRASENA} caracteres`}
                value={contrasena}
                onChangeText={v => { setContrasena(v); setError(null); }}
                onFocus={() => setTocoContrasena(false)}
                onBlur={() => setTocoContrasena(true)}
                error={errorContrasena}
                contrasena
                maxLength={128}
                autoComplete="new-password"
                textContentType="newPassword"
                returnKeyType="next"
                onSubmitEditing={() => refConfirmacion.current?.focus()}
                editable={!cargando}
              />
              <CampoTexto
                ref={refConfirmacion}
                etiqueta="Confirmar contraseña"
                placeholder="Volvé a escribir la contraseña"
                value={confirmacion}
                onChangeText={v => { setConfirmacion(v); setError(null); }}
                onFocus={() => setTocoConfirmacion(false)}
                onBlur={() => setTocoConfirmacion(true)}
                error={errorConfirmacion}
                contrasena
                maxLength={128}
                autoComplete="new-password"
                textContentType="newPassword"
                returnKeyType="done"
                onSubmitEditing={enviar}
                editable={!cargando}
              />
              {error ? <Text style={styles.error} accessibilityLiveRegion="polite">{error}</Text> : null}
              <PrimaryButton titulo="Guardar contraseña" onPress={enviar} cargando={cargando} deshabilitado={!puedeEnviar} />
            </View>
          ) : (
            <PrimaryButton titulo="Iniciar sesión" onPress={onVolverLogin} />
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
  titulo: { color: colors.ink, fontSize: 27, fontWeight: '700', letterSpacing: -0.5 },
  subtitulo: { color: colors.textMuted, fontSize: fontSize.md, lineHeight: 23, marginTop: spacing.sm },
  formulario: { marginTop: spacing.md },
  error: { color: colors.danger, fontSize: fontSize.sm, marginTop: -spacing.xs, marginBottom: spacing.sm },
});
