// Archivo: mobile/src/presentation/screens/PantallaCorreo.tsx
/** Gestiona el ingreso, registro y confirmación por correo electrónico. */
import React, { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  Pressable,
  Text, 
} from 'react-native';
import { colors, fontSize, spacing } from '../../core/theme/theme';
import { LARGO_MINIMO_CONTRASENA } from '../../domain/validation/credenciales';
import { TerminosCheck } from '../components/auth/TerminosCheck';
import { TerminosModal } from '../components/auth/TerminosModal';
import { CampoTexto, TextInputRef } from '../components/CampoTexto';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { useFormularioCorreo } from '../hooks/useFormularioCorreo';
import { Encabezado } from '../components/Encabezado';
import { ErrorBanner } from '../components/errors/BannerError';
import { BotonAccion } from '../components/BotonAccion';
import { IndicadorProgresoRegistro } from '../components/auth/IndicadorProgresoRegistro';

export type ModoCorreo = 'login' | 'registro';

const TEXTOS = {
  registro: {
    titulo: 'Creá tu cuenta',
    subtitulo: 'Ingresá tu correo y elegí una contraseña.',
    boton: 'Crear cuenta',
    autoComplete: 'new-password',
    contentType: 'newPassword',
  },
  login: {
    titulo: 'Ingresá a tu cuenta',
    subtitulo: 'Usá el correo con el que te registraste.',
    boton: 'Ingresar',
    autoComplete: 'current-password',
    contentType: 'password',
  },
} as const;

interface Props {
  modo: ModoCorreo;
  /** Debe lanzar un Error con mensaje legible si falla. */
  onEnviar: (correo: string, contrasena: string) => Promise<void>;
  onConfirmar?: (correo: string, codigo: string) => Promise<void>;
  onReenviar?: (correo: string) => Promise<void>;
  onVolver: () => void;
  onRecuperarContrasena?: () => void;
  onRegistrarse?: () => void;
}

export function CorreoScreen({ modo, onEnviar, onConfirmar, onReenviar, onVolver, onRecuperarContrasena, onRegistrarse }: Props) {
  const t = TEXTOS[modo];
  const esRegistro = modo === 'registro';
  // En iOS, la sugerencia de contraseña fuerte puede reemplazar el valor controlado al descartarla.
  // Se desactiva solo durante registro; el campo sigue siendo seguro y el login conserva el llavero.
  const evitarSugerenciaIOS = esRegistro && Platform.OS === 'ios';
  const f = useFormularioCorreo(esRegistro);

  // Los términos se aceptan SOLO al crear la cuenta; iniciar sesión no los pide.
  const [aceptado, setAceptado] = useState(false);
  const [faltaAceptar, setFaltaAceptar] = useState(false);
  const [verTerminos, setVerTerminos] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verificando, setVerificando] = useState(false);
  const [codigoVerificacion, setCodigoVerificacion] = useState('');
  const [reenviando, setReenviando] = useState(false);
  const refContrasena = useRef<TextInputRef>(null);
  const refConfirmacion = useRef<TextInputRef>(null);
  const ultimaTeclaContrasena = useRef<string | null>(null);
  const ultimaTeclaConfirmacion = useRef<string | null>(null);
  const [, forzarRestauracionContrasena] = useState(0);

  // iOS puede emitir un cambio vacío al descartar la sugerencia de contraseña fuerte.
  // Si no hubo una tecla de borrado, conservamos el valor controlado que ya había escrito.
  function cambiarContrasena(valor: string) {
    if (
      evitarSugerenciaIOS
      && valor.length === 0
      && f.contrasena.length > 0
      && ultimaTeclaContrasena.current !== 'Backspace'
    ) {
      ultimaTeclaContrasena.current = null;
      forzarRestauracionContrasena(actual => actual + 1);
      return;
    }
    ultimaTeclaContrasena.current = null;
    f.cambiarContrasena(valor);
    setError(null);
  }

  function cambiarConfirmacion(valor: string) {
    if (
      evitarSugerenciaIOS
      && valor.length === 0
      && f.confirmacion.length > 0
      && ultimaTeclaConfirmacion.current !== 'Backspace'
    ) {
      ultimaTeclaConfirmacion.current = null;
      forzarRestauracionContrasena(actual => actual + 1);
      return;
    }
    ultimaTeclaConfirmacion.current = null;
    f.cambiarConfirmacion(valor);
    setError(null);
  }

  async function enviar() {
    setError(null);
    if (esRegistro && verificando) {
      if (!/^\d{6}$/.test(codigoVerificacion)) {
        setError('Ingresá el código de seis dígitos que recibiste por correo.');
        return;
      }
      if (!onConfirmar) {
        setError('No está disponible la confirmación del registro. Volvé a intentarlo.');
        return;
      }
      setCargando(true);
      try {
        await onConfirmar(f.correo.trim(), codigoVerificacion);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'No pudimos verificar el código.');
      } finally {
        setCargando(false);
      }
      return;
    }

    const datosOk = f.validar();
    const terminosOk = !esRegistro || aceptado;
    setFaltaAceptar(!terminosOk);
    if (!datosOk || !terminosOk) return;

    setCargando(true);
    try {
      await onEnviar(f.correo.trim(), f.contrasena);
      if (esRegistro) setVerificando(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos completar la operación.');
    } finally {
      setCargando(false);
    }
  }

  async function reenviarCodigo() {
    if (!onReenviar || reenviando) return;
    setError(null);
    setReenviando(true);
    try {
      await onReenviar(f.correo.trim());
      setCodigoVerificacion('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos reenviar el código.');
    } finally {
      setReenviando(false);
    }
  }

  return (
    <ScreenContainer>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.contenido}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          showsVerticalScrollIndicator={false}
        >
          <Encabezado
            titulo={t.titulo}
            subtitulo={verificando ? 'Revisá tu bandeja de entrada e ingresá el código que enviamos a ' + f.correo.trim() + '.' : t.subtitulo}
            onVolver={onVolver}
          />
          {esRegistro && (
            <IndicadorProgresoRegistro
              pasoActual={verificando ? 3 : 2}
              totalPasos={3}
              etiqueta={verificando ? 'Verificación' : 'Datos de acceso'}
            />
          )}
          <View style={styles.formulario}>
            {!verificando ? (
              <>
                <CampoTexto
                  etiqueta="Correo electrónico"
                  placeholder="nombre@correo.com"
                  autoFocus={!esRegistro && !verificando}
                  value={f.correo}
                  onChangeText={valor => { f.cambiarCorreo(valor); setError(null); }}
                  {...f.props('correo')}
                  keyboardType="email-address"
                  maxLength={254}
                  autoCapitalize="none"
                  autoComplete="email"
                  textContentType="emailAddress"
                  returnKeyType="next"
                  onSubmitEditing={() => refContrasena.current?.focus()}
                />
                <CampoTexto
                  ref={refContrasena}
                  etiqueta="Contraseña"
                  placeholder={esRegistro ? `Mínimo ${LARGO_MINIMO_CONTRASENA} caracteres` : 'Tu contraseña'}
                  value={f.contrasena}
                  onChangeText={cambiarContrasena}
                  {...f.props('contrasena')}
                  contrasena
                  maxLength={128}
                  autoComplete={evitarSugerenciaIOS ? 'off' : t.autoComplete}
                  textContentType={evitarSugerenciaIOS ? 'none' : t.contentType}
                  importantForAutofill={evitarSugerenciaIOS ? 'no' : 'auto'}
                  onKeyPress={evento => { ultimaTeclaContrasena.current = evento.nativeEvent.key; }}
                  returnKeyType={esRegistro ? 'next' : 'done'}
                  onSubmitEditing={esRegistro ? () => refConfirmacion.current?.focus() : enviar}
                />
                {esRegistro && (
                  <>
                    <CampoTexto
                      ref={refConfirmacion}
                      etiqueta="Confirmar contraseña"
                      placeholder="Volvé a ingresar tu contraseña"
                      value={f.confirmacion}
                      onChangeText={cambiarConfirmacion}
                      {...f.props('confirmacion')}
                      contrasena
                      maxLength={128}
                      autoComplete={evitarSugerenciaIOS ? 'off' : 'new-password'}
                      textContentType={evitarSugerenciaIOS ? 'none' : 'newPassword'}
                      importantForAutofill={evitarSugerenciaIOS ? 'no' : 'auto'}
                      onKeyPress={evento => { ultimaTeclaConfirmacion.current = evento.nativeEvent.key; }}
                      returnKeyType="done"
                      onSubmitEditing={enviar}
                    />
                    <TerminosCheck
                      aceptado={aceptado}
                      onCambiar={valor => {
                        setAceptado(valor);
                        if (valor) setFaltaAceptar(false);
                      }}
                      onVerTerminos={() => setVerTerminos(true)}
                      mostrarError={faltaAceptar}
                    />
                  </>
                )}
              </>
            ) : (
              <>
                <CampoTexto
                  etiqueta="Código de verificación"
                  placeholder="000000"
                  value={codigoVerificacion}
                  onChangeText={valor => setCodigoVerificacion(valor.replace(/\D/g, '').slice(0, 6))}
                  keyboardType="number-pad"
                  autoCapitalize="none"
                  maxLength={6}
                  returnKeyType="done"
                  onSubmitEditing={enviar}
                />
                <BotonAccion
                  label={reenviando ? 'Enviando otro código…' : 'No recibí el código · Reenviar'}
                  accessibilityLabel="No recibí el código. Reenviar código de verificación"
                  variante="texto"
                  disabled={reenviando || cargando}
                  cargando={reenviando}
                  onPress={reenviarCodigo}
                  style={styles.reenviar}
                  labelStyle={styles.reenviarTexto}
                />
                <BotonAccion
                  label="Cambiar correo"
                  variante="texto"
                  onPress={() => { setVerificando(false); setCodigoVerificacion(''); setError(null); }}
                  style={styles.cambiarCorreo}
                  labelStyle={styles.reenviarTexto}
                />
              </>
            )}
            {esRegistro ? null : onRecuperarContrasena ? (
              <BotonAccion
                label="¿Olvidaste tu contraseña?"
                accessibilityLabel="Recuperar contraseña"
                variante="texto"
                onPress={onRecuperarContrasena}
                style={styles.recuperar}
                labelStyle={styles.recuperarTexto}
              />
            ) : null}
          </View>

          {error ? <ErrorBanner mensaje={error} onCerrar={() => setError(null)} /> : null}

          <View style={styles.boton}>
            <PrimaryButton
              titulo={verificando ? 'Verificar código' : t.boton}
              onPress={enviar}
              cargando={cargando}
              deshabilitado={
                verificando
                  ? !/^\d{6}$/.test(codigoVerificacion) || reenviando
                  : !f.correo.trim() || !f.contrasena
                    || (esRegistro && (!f.confirmacion || !aceptado))
              }
            />
          </View>
          {!esRegistro && onRegistrarse ? (
            <View style={styles.registro}>
              <Text style={styles.registroPregunta}>
                ¿No tenés cuenta?
              </Text>

              <Pressable
                onPress={onRegistrarse}
                accessibilityRole="button"
                accessibilityLabel="Registrate para crear una cuenta"
                style={styles.botonRegistro}
              >
                <Text style={styles.registroEnlace}>
                  Registrate
                </Text>
              </Pressable>
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      {esRegistro && (
        <TerminosModal
          visible={verTerminos}
          onCerrar={() => setVerTerminos(false)}
          onAceptar={() => {
            setAceptado(true);
            setFaltaAceptar(false);
            setVerTerminos(false);
          }}
        />
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  contenido: { flexGrow: 1, paddingBottom: spacing.lg },
  formulario: { marginTop: spacing.lg },
  boton: { marginTop: spacing.sm },
  recuperar: { minHeight: 44, alignSelf: 'flex-end', justifyContent: 'center', paddingHorizontal: spacing.xs, marginTop: -spacing.sm, marginBottom: spacing.xs },
  recuperarTexto: { color: colors.primaryDark, fontWeight: '700', fontSize: fontSize.sm },
  registro: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
    gap: 6,
  },
  registroPregunta: {
    color: colors.textMuted,
    fontSize: fontSize.md,
    fontWeight: '400',
  },
  botonRegistro: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  registroEnlace: {
    color: '#B45309',
    fontSize: fontSize.md,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  registroTexto: { color: colors.textMuted, fontSize: fontSize.md },
  reenviar: { alignSelf: 'center', minHeight: 44, paddingVertical: spacing.xs },
  cambiarCorreo: { alignSelf: 'center', minHeight: 44, paddingVertical: spacing.xs },
  reenviarTexto: { color: colors.primary, fontWeight: '700', fontSize: fontSize.sm },
});
