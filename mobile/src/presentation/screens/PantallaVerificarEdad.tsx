// Archivo: mobile/src/presentation/screens/PantallaVerificarEdad.tsx
/** Verifica la edad mínima antes de enviar datos a cualquier proveedor de autenticación. */
import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, spacing } from '../../core/theme/theme';
import { calcularEdadDesdeISO, edadPermitidaParaUsarLaApp, fechaNacimientoVisibleAISO, formatearFechaNacimientoVisible } from '../../core/utils/fechaNacimiento';
import { CampoTexto } from '../components/CampoTexto';
import { ErrorBanner } from '../components/errors/BannerError';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { LogoPin } from '../components/marca/LogoPin';

interface Props {
  onContinuar: (fechaNacimientoISO: string) => void;
  onVolver?: () => void;
}

export function VerificarEdadScreen({ onContinuar, onVolver }: Props) {
  const [fecha, setFecha] = useState('');
  const [error, setError] = useState<string | null>(null);
  const iso = useMemo(() => fechaNacimientoVisibleAISO(fecha), [fecha]);
  const edad = useMemo(() => calcularEdadDesdeISO(iso), [iso]);
  const edadInsuficiente = edad !== null && edad < 13;
  const puedeContinuar = edadPermitidaParaUsarLaApp(iso);

  function continuar() {
    if (!iso) {
      setError('Ingresá una fecha válida en formato DD/MM/AAAA.');
      return;
    }
    if (!puedeContinuar) {
      setError(edadInsuficiente
        ? 'Por el momento, no vamos a crear una cuenta ni enviar datos personales de menores de 13 años. El permiso de una persona adulta responsable debe verificarse por un canal formal antes de habilitar cualquier alta.'
        : 'Ingresá una fecha válida para continuar.');
      return;
    }
    setError(null);
    onContinuar(iso);
  }

  return (
    <ScreenContainer>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.contenido} keyboardShouldPersistTaps="handled">
          <View style={styles.logo}><LogoPin tamano={46} /></View>
          <Text style={styles.titulo}>Antes de empezar</Text>
          <Text style={styles.descripcion}>
            Necesitamos confirmar que cumplís la edad mínima para crear una cuenta en Ruta Compartida.
          </Text>
          <View style={styles.aviso}>
            <Text style={styles.avisoTitulo}>Edad mínima: 13 años</Text>
            <Text style={styles.avisoTexto}>
              Ingresá tu fecha de nacimiento. Se valida en este dispositivo antes de enviar datos al servidor. Si tenés menos de 13 años, no se crea una cuenta ni se envía tu información personal.
            </Text>
          </View>
          {error ? <ErrorBanner mensaje={error} onCerrar={() => setError(null)} /> : null}
          <CampoTexto
            etiqueta="Fecha de nacimiento"
            placeholder="DD/MM/AAAA"
            value={fecha}
            onChangeText={valor => { setFecha(formatearFechaNacimientoVisible(valor)); setError(null); }}
            keyboardType="numbers-and-punctuation"
            maxLength={10}
            returnKeyType="done"
            onSubmitEditing={continuar}
          />
          {edad !== null ? (
            <Text style={[styles.edad, edadInsuficiente && styles.edadError]}>
              {edadInsuficiente
                ? 'Todavía no cumplís la edad mínima requerida.'
                : 'Edad verificada para continuar.'}
            </Text>
          ) : null}
          <PrimaryButton titulo="Continuar" onPress={continuar} deshabilitado={!puedeContinuar} />
          {onVolver ? (
            <Pressable
              onPress={onVolver}
              accessibilityRole="button"
              accessibilityLabel="Volver al inicio de sesión"
              style={styles.volver}
            >
              <Text style={styles.volverTexto}>Volver al inicio de sesión</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  contenido: { flexGrow: 1, justifyContent: 'center', paddingVertical: spacing.xl },
  logo: { width: 68, height: 68, borderRadius: 22, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg },
  titulo: { color: colors.ink, fontSize: 29, fontWeight: '800', letterSpacing: -0.6 },
  descripcion: { color: colors.textMuted, fontSize: fontSize.md, lineHeight: 23, marginTop: spacing.sm, marginBottom: spacing.lg },
  aviso: { padding: spacing.md, borderRadius: 16, backgroundColor: colors.primarySoft, marginBottom: spacing.lg, gap: spacing.xs },
  avisoTitulo: { color: colors.primaryDark, fontSize: fontSize.md, fontWeight: '800' },
  avisoTexto: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 20 },
  edad: { color: colors.success, fontSize: fontSize.sm, lineHeight: 20, marginTop: -spacing.xs, marginBottom: spacing.md },
  edadError: { color: colors.danger },
  volver: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: spacing.xs },
  volverTexto: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '600' },
});
