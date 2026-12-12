// Archivo: mobile/src/presentation/screens/PantallaFechaNacimiento.tsx
/** Solicita la fecha de nacimiento necesaria para completar el perfil. */
import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, spacing } from '../../core/theme/theme';
import { CampoTexto } from '../components/CampoTexto';
import { ErrorBanner } from '../components/errors/BannerError';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { useServiciosEditarPerfil } from '../hooks/useServiciosEditarPerfil';
import { useAuth } from '../context/AuthContext';
import { calcularEdadDesdeISO, edadPermitidaParaUsarLaApp, fechaNacimientoVisibleAISO, formatearFechaNacimientoVisible } from '../../core/utils/fechaNacimiento';


export function FechaNacimientoScreen() {
  const servicios = useServiciosEditarPerfil();
  const { actualizarUsuario } = useAuth();
  const [fecha, setFecha] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const iso = useMemo(() => fechaNacimientoVisibleAISO(fecha), [fecha]);
  const edad = useMemo(() => calcularEdadDesdeISO(iso), [iso]);
  const edadPermitida = edadPermitidaParaUsarLaApp(iso);

  const guardar = async () => {
    if (!iso) {
      setError('Ingresá una fecha real en formato día/mes/año, por ejemplo 14/08/1995.');
      return;
    }
    if (!edadPermitida) {
      setError(edad !== null && edad < 18
        ? 'Tenés que tener al menos 18 años para usar Ruta Compartida.'
        : 'La edad máxima permitida es de 99 años.');
      return;
    }
    setError(null);
    setGuardando(true);
    try {
      const usuario = await servicios.actualizarPerfil({ fechaNacimiento: iso });
      actualizarUsuario(usuario);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos guardar tu fecha. Intentá de nuevo.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <ScreenContainer>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={styles.contenido} keyboardShouldPersistTaps="handled">
          <View style={styles.marca}><Text style={styles.marcaTexto}>RutaCompartida</Text></View>
          <View style={styles.icono}><Text style={styles.iconoTexto}>✦</Text></View>
          <Text style={styles.titulo}>Ingresar fecha de nacimiento</Text>
          <Text style={styles.descripcion}>
            Necesitamos tu fecha de nacimiento para calcular tu edad y mostrarla en tu perfil.
          </Text>
          {error ? <ErrorBanner mensaje={error} onCerrar={() => setError(null)} /> : null}
          <CampoTexto
            etiqueta="Fecha de nacimiento"
            placeholder="DD/MM/AAAA"
            value={fecha}
            onChangeText={valor => { setFecha(formatearFechaNacimientoVisible(valor)); setError(null); }}
            keyboardType="numbers-and-punctuation"
            maxLength={10}
            returnKeyType="done"
            onSubmitEditing={guardar}
          />
          {edad !== null ? (
            <View style={styles.edad}>
              <Text style={[styles.edadNumero, !edadPermitida && styles.edadInvalida]}>{edad}</Text>
              <Text style={[styles.edadTexto, !edadPermitida && styles.edadInvalida]}>
                {edad < 18 ? 'Tenés que tener al menos 18 años' : edad >= 100 ? 'La edad máxima es de 99 años' : 'años · así se verá tu edad en el perfil'}
              </Text>
            </View>
          ) : (
            <Text style={styles.ayuda}>Formato: día/mes/año. Debés tener entre 18 y 99 años.</Text>
          )}
          <PrimaryButton titulo="Guardar y continuar" onPress={guardar} cargando={guardando} />
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  contenido: { flexGrow: 1, justifyContent: 'center', paddingVertical: spacing.xl },
  marca: { marginBottom: spacing.xl },
  marcaTexto: { color: colors.primaryDark, fontSize: fontSize.lg, fontWeight: '700' },
  icono: { width: 58, height: 58, borderRadius: 20, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg },
  iconoTexto: { color: colors.primaryDark, fontWeight: '700', fontSize: 28 },
  titulo: { color: colors.ink, fontSize: 28, fontWeight: '700', letterSpacing: -0.6 },
  descripcion: { color: colors.textMuted, fontSize: fontSize.md, lineHeight: 23, marginTop: spacing.sm, marginBottom: spacing.lg },
  edad: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm, marginBottom: spacing.lg, padding: spacing.md, backgroundColor: colors.surface, borderRadius: 16 },
  edadNumero: { color: colors.primaryDark, fontSize: 24, fontWeight: '700' },
  edadTexto: { color: colors.textMuted, fontSize: fontSize.sm, flex: 1 },
  edadInvalida: { color: colors.danger },
  ayuda: { color: colors.textMuted, fontSize: fontSize.sm, marginBottom: spacing.lg },
});
