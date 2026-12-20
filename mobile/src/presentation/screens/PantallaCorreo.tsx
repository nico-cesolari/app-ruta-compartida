// Archivo: mobile/src/presentation/screens/PantallaCorreo.tsx
/** Gestiona el ingreso, registro y confirmación por correo electrónico. */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  BackHandler,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { BotonVolver } from '../components/BotonVolver';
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
import { IndicadorProgresoRegistro } from '../components/auth/IndicadorProgresoRegistro';
import { Icono } from '../components/Icono';
import { usePreferenciaMovimientoReducido } from '../hooks/usePreferenciaMovimientoReducido';
import { obtenerUrlDocumentoLegal, type DocumentoLegal } from '../../core/config/EnlacesLegales';
import { CasillaCodigoAnimada } from '../components/auth/CasillaCodigoAnimada';
import { TildeDibujado } from '../components/auth/TildeDibujado';
import { REGISTRO_EXITO } from '../animations/registroExito.config';
import { PantallaRegistroExitoso } from './PantallaRegistroExitoso';

export type ModoCorreo = 'login' | 'registro';

// La API actual genera y valida seis dígitos: modelos.py exige /^\d{6}$/.
// Cambiar a alphanumeric requiere modificar también el contrato y generador del backend.
const CODE_LENGTH = 6;
const CODE_TYPE: 'numeric' | 'alphanumeric' = 'numeric';
const AUTO_SUBMIT = false;
const RESEND_COOLDOWN_SECONDS = 30;
const ERROR_CODIGO_INCORRECTO = 'El código no es correcto. Revisalo e intentá de nuevo.';
const FONDO_AUTENTICACION = '#REEMPLAZAR_POR_EL_HEX_DE_RECUPERAR';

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

export interface BorradorRegistroCorreo {
  correo: string;
  contrasena: string;
  confirmacion: string;
  aceptado: boolean;
}

interface Props {
  modo: ModoCorreo;
  /** Debe lanzar un Error con mensaje legible si falla. */
  onEnviar: (correo: string, contrasena: string) => Promise<void>;
  onConfirmar?: (correo: string, codigo: string) => Promise<void>;
  onReenviar?: (correo: string) => Promise<void>;
  onVolver: () => void;
  onRecuperarContrasena?: () => void;
  onRegistrarse?: () => void;
  borradorInicial?: Partial<BorradorRegistroCorreo>;
  onBorradorChange?: (borrador: BorradorRegistroCorreo) => void;
  onFinalizarRegistro?: () => Promise<void> | void;
}

/** Presenta acceso, registro y la verificación por correo en una misma pantalla. */
export function CorreoScreen({
  modo,
  onEnviar,
  onConfirmar,
  onReenviar,
  onVolver,
  onRecuperarContrasena,
  onRegistrarse,
  borradorInicial,
  onBorradorChange,
  onFinalizarRegistro,
}: Props) {
  const t = TEXTOS[modo];
  const esRegistro = modo === 'registro';
  const evitarSugerenciaIOS = esRegistro && Platform.OS === 'ios';
  const f = useFormularioCorreo(esRegistro, borradorInicial);
  const { width: anchoPantalla } = useWindowDimensions();
  const reducirMovimiento = usePreferenciaMovimientoReducido();

  const [aceptado, setAceptado] = useState(borradorInicial?.aceptado ?? false);
  const [faltaAceptar, setFaltaAceptar] = useState(false);
  const [documentoLegal, setDocumentoLegal] = useState<DocumentoLegal | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verificando, setVerificando] = useState(false);
  const [codigoVerificacion, setCodigoVerificacion] = useState('');
  const [reenviando, setReenviando] = useState(false);
  const [segundosReenvio, setSegundosReenvio] = useState(RESEND_COOLDOWN_SECONDS);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [verificacionExitosa, setVerificacionExitosa] = useState(false);
  const [animandoExito, setAnimandoExito] = useState(false);
  const [mostrarPantallaExito, setMostrarPantallaExito] = useState(false);
  const [finalizandoRegistro, setFinalizandoRegistro] = useState(false);
  const [anchoFilaCasillas, setAnchoFilaCasillas] = useState(0);

  const refContrasena = useRef<TextInputRef>(null);
  const refConfirmacion = useRef<TextInputRef>(null);
  const refCodigo = useRef<React.ElementRef<typeof TextInput>>(null);
  const ultimaTeclaContrasena = useRef<string | null>(null);
  const ultimaTeclaConfirmacion = useRef<string | null>(null);
  const ultimoCodigoAutoEnviado = useRef('');
  const cursorOpacidad = useRef(new Animated.Value(1)).current;
  const desplazamientoSacudida = useRef(new Animated.Value(0)).current;
  const [, forzarRestauracionContrasena] = useState(0);

  const anchoDisponible = anchoFilaCasillas > 0 ? anchoFilaCasillas : anchoPantalla - 40;
  const anchoCasilla = Math.max(36, Math.floor((anchoDisponible - (5 * 10)) / CODE_LENGTH));
  const codigoCompleto = codigoVerificacion.length === CODE_LENGTH;
  const codigoValido = CODE_TYPE === 'numeric'
    ? new RegExp(`^\\d{${CODE_LENGTH}}$`).test(codigoVerificacion)
    : new RegExp(`^[A-Z0-9]{${CODE_LENGTH}}$`).test(codigoVerificacion);
  const indiceActivo = Math.min(codigoVerificacion.length, CODE_LENGTH - 1);
  const reenvioDisponible = segundosReenvio === 0 && !reenviando && Boolean(onReenviar);

  // Conserva los datos del registro en memoria mientras se navega entre pasos.
  useEffect(() => {
    if (!esRegistro || !onBorradorChange) return;
    onBorradorChange({
      correo: f.correo,
      contrasena: f.contrasena,
      confirmacion: f.confirmacion,
      aceptado,
    });
  }, [esRegistro, f.correo, f.contrasena, f.confirmacion, aceptado, onBorradorChange]);

  // Abre el enlace público configurado o usa el documento integrado como respaldo.
  async function abrirDocumentoLegal(documento: DocumentoLegal) {
    const url = obtenerUrlDocumentoLegal(documento);
    if (url) {
      try {
        await Linking.openURL(url);
        return;
      } catch {
        // No bloquea el registro: se muestra el documento integrado si falla el enlace.
      }
    }
    setDocumentoLegal(documento);
  }

  // Desde verificación vuelve a correo; desde correo vuelve a datos personales.
  const volver = useCallback(() => {
    if (cargando || reenviando) return;
    if (esRegistro && verificando) {
      refCodigo.current?.blur();
      setVerificando(false);
      setCodigoVerificacion('');
      setError(null);
      setMensajeExito(null);
      return;
    }
    onVolver();
  }, [cargando, reenviando, esRegistro, verificando, onVolver]);

  // Hace que el botón Atrás de Android respete el mismo recorrido que el encabezado.
  useEffect(() => {
    const suscripcion = BackHandler.addEventListener('hardwareBackPress', () => {
      volver();
      return true;
    });
    return () => suscripcion.remove();
  }, [volver]);

  // Borra la contraseña de a un carácter cuando iOS devuelve el campo vacío.
  function cambiarContrasena(valor: string) {
    const anterior = f.contrasena;
    const fueBorrado = ultimaTeclaContrasena.current === 'Backspace';

    ultimaTeclaContrasena.current = null;

    if (fueBorrado && valor.length === 0) {
      const caracteres = Array.from(anterior);

      if (caracteres.length > 1) {
        valor = caracteres.slice(0, -1).join('');
      }
    }

    if (
      evitarSugerenciaIOS
      && valor.length === 0
      && anterior.length > 0
      && !fueBorrado
    ) {
      forzarRestauracionContrasena(actual => actual + 1);
      return;
    }

    f.cambiarContrasena(valor);
    setError(null);
  }

  // Borra la confirmación de a un carácter cuando iOS devuelve el campo vacío.
  function cambiarConfirmacion(valor: string) {
    const anterior = f.confirmacion;
    const fueBorrado = ultimaTeclaConfirmacion.current === 'Backspace';

    ultimaTeclaConfirmacion.current = null;

    if (fueBorrado && valor.length === 0) {
      const caracteres = Array.from(anterior);

      if (caracteres.length > 1) {
        valor = caracteres.slice(0, -1).join('');
      }
    }

    if (
      evitarSugerenciaIOS
      && valor.length === 0
      && anterior.length > 0
      && !fueBorrado
    ) {
      forzarRestauracionContrasena(actual => actual + 1);
      return;
    }

    f.cambiarConfirmacion(valor);
    setError(null);
  }

  // Normaliza pegado y escritura según el formato aceptado por el backend.
  function normalizarCodigo(valor: string): string {
    const normalizado = valor.toUpperCase();
    const filtrado = CODE_TYPE === 'numeric'
      ? normalizado.replace(/[^0-9]/g, '')
      : normalizado.replace(/[^A-Z0-9]/g, '');
    return filtrado.slice(0, CODE_LENGTH);
  }

  // Reproduce la sacudida de error si el sistema no pide reducir movimiento.
  function sacudirCasillas() {
    if (reducirMovimiento !== false) return;
    desplazamientoSacudida.setValue(0);
    Animated.sequence([
      Animated.timing(desplazamientoSacudida, { toValue: 6, duration: 50, useNativeDriver: true }),
      Animated.timing(desplazamientoSacudida, { toValue: -6, duration: 50, useNativeDriver: true }),
      Animated.timing(desplazamientoSacudida, { toValue: 6, duration: 50, useNativeDriver: true }),
      Animated.timing(desplazamientoSacudida, { toValue: -6, duration: 50, useNativeDriver: true }),
      Animated.timing(desplazamientoSacudida, { toValue: 0, duration: 100, useNativeDriver: true }),
    ]).start();
  }

  // Verifica el código usando la función existente recibida desde la navegación.
  async function enviar(codigoForzado?: string) {
    setError(null);
    if (esRegistro && verificando) {
      const codigo = codigoForzado ?? codigoVerificacion;
      if (!codigoValido && codigoForzado === undefined) {
        setError('Ingresá los 6 dígitos que recibiste por correo.');
        return;
      }
      if (!onConfirmar) {
        setError('No está disponible la confirmación del registro. Volvé a intentarlo.');
        return;
      }
      if (!new RegExp(CODE_TYPE === 'numeric'
        ? `^\\d{${CODE_LENGTH}}$`
        : `^[A-Z0-9]{${CODE_LENGTH}}$`).test(codigo)) return;

      if (cargando) return;
      setCargando(true);
      try {
        await onConfirmar(f.correo.trim(), codigo);
        // La secuencia de éxito empieza únicamente cuando la API confirma el código.
        setError(null);
        setVerificacionExitosa(true);
        setAnimandoExito(true);
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      } catch (e) {
        const mensaje = e instanceof Error ? e.message : 'No pudimos verificar el código.';
        setError(/código no es correcto/i.test(mensaje) ? ERROR_CODIGO_INCORRECTO : mensaje);
        sacudirCasillas();
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
      } finally {
        setCargando(false);
        ultimoCodigoAutoEnviado.current = '';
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
      if (esRegistro) {
        setCodigoVerificacion('');
        setSegundosReenvio(RESEND_COOLDOWN_SECONDS);
        setMensajeExito(null);
        setVerificacionExitosa(false);
        setAnimandoExito(false);
        setMostrarPantallaExito(false);
        setVerificando(true);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos completar la operación.');
    } finally {
      setCargando(false);
    }
  }

  // Reenvía el código sin cambiar la función ni el contrato existente.
  async function reenviarCodigo() {
    if (!onReenviar || reenviando || cargando || segundosReenvio > 0) return;
    setError(null);
    setMensajeExito(null);
    setReenviando(true);
    try {
      await onReenviar(f.correo.trim());
      setCodigoVerificacion('');
      ultimoCodigoAutoEnviado.current = '';
      setSegundosReenvio(RESEND_COOLDOWN_SECONDS);
      setMensajeExito('Te enviamos un nuevo código.');
      refCodigo.current?.focus();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No pudimos reenviar el código.');
    } finally {
      setReenviando(false);
    }
  }

  // Actualiza el estado único del código; el TextInput nativo resuelve pegado y Backspace.
  function cambiarCodigo(valor: string) {
    const codigo = normalizarCodigo(valor);
    setCodigoVerificacion(codigo);
    setError(null);
    setMensajeExito(null);
    if (codigo.length < CODE_LENGTH) ultimoCodigoAutoEnviado.current = '';
    if (AUTO_SUBMIT && codigo.length === CODE_LENGTH && codigo !== ultimoCodigoAutoEnviado.current) {
      ultimoCodigoAutoEnviado.current = codigo;
      void enviar(codigo);
    }
  }

  // Descuenta el tiempo de espera y se detiene al llegar a cero.
  useEffect(() => {
    if (!verificando || segundosReenvio <= 0) return undefined;
    const temporizador = setTimeout(
      () => setSegundosReenvio(actual => Math.max(0, actual - 1)),
      1000,
    );
    return () => clearTimeout(temporizador);
  }, [verificando, segundosReenvio]);

  // Oculta el aviso de reenvío después de unos segundos.
  useEffect(() => {
    if (!mensajeExito) return undefined;
    const temporizador = setTimeout(() => setMensajeExito(null), 3000);
    return () => clearTimeout(temporizador);
  }, [mensajeExito]);

  // Tras completar el verde escalonado y el tilde, funde hacia la pantalla de éxito.
  useEffect(() => {
    if (!animandoExito) return undefined;
    const duracion = reducirMovimiento === true
      ? REGISTRO_EXITO.SCREEN_FADE_MS
      : REGISTRO_EXITO.STAGGER_MS * (CODE_LENGTH - 1)
        + REGISTRO_EXITO.CELL_PULSE_MS
        + REGISTRO_EXITO.CHECK_MS
        + 80;
    const temporizador = setTimeout(() => {
      setAnimandoExito(false);
      setMostrarPantallaExito(true);
    }, duracion);
    return () => clearTimeout(temporizador);
  }, [animandoExito, reducirMovimiento]);

  // Finaliza el registro después de que el usuario vea o saltee la pantalla de éxito.
  async function finalizarRegistroExitoso() {
    if (finalizandoRegistro) return;
    setFinalizandoRegistro(true);
    try {
      await onFinalizarRegistro?.();
    } catch (e) {
      setFinalizandoRegistro(false);
      setError(e instanceof Error ? e.message : 'No pudimos completar tu cuenta.');
      throw e;
    }
  }

  // Permite omitir la animación intermedia sin alterar el resultado de la verificación.
  function saltarAnimacionExito() {
    setAnimandoExito(false);
    setMostrarPantallaExito(true);
  }

  // Anima el cursor solo si la persona no tiene activada la reducción de movimiento.
  useEffect(() => {
    cursorOpacidad.stopAnimation();
    if (!verificando || cargando || reducirMovimiento !== false || codigoCompleto) {
      cursorOpacidad.setValue(1);
      return undefined;
    }
    const animacion = Animated.loop(Animated.sequence([
      Animated.timing(cursorOpacidad, { toValue: 0.15, duration: 500, useNativeDriver: true }),
      Animated.timing(cursorOpacidad, { toValue: 1, duration: 500, useNativeDriver: true }),
    ]));
    animacion.start();
    return () => animacion.stop();
  }, [verificando, cargando, reducirMovimiento, codigoCompleto, cursorOpacidad]);

  const subtitulo = verificando ? (
    <>
      Revisá tu bandeja de entrada e ingresá el código que enviamos a{' '}
      <Text style={styles.correoDestacado}>{f.correo.trim()}</Text>.
    </>
  ) : t.subtitulo;

  const textoEspera = `Reenviar en ${Math.floor(segundosReenvio / 60)}:${String(segundosReenvio % 60).padStart(2, '0')}`;

  if (esRegistro && mostrarPantallaExito) {
    return (
      <PantallaRegistroExitoso
        reducirMovimiento={reducirMovimiento === true}
        error={error}
        onContinuar={finalizarRegistroExitoso}
      />
    );
  }

  return (
    <ScreenContainer degradado={['#FFF1E0', '#F6F7FB']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.flex}>
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.contenido}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            showsVerticalScrollIndicator={false}
          >
            {esRegistro ? (
              <>
                <View style={styles.cabeceraRegistro}>
                  <BotonVolver
                    onPress={volver}
                    style={styles.volverRegistro}
                  />
                </View>

                <IndicadorProgresoRegistro
                  pasoActual={verificando ? 3 : 2}
                  totalPasos={3}
                  etiqueta={verificando ? 'Verificación' : 'Datos de acceso'}
                  verificacionExitosa={verificacionExitosa}
                  reducirMovimiento={reducirMovimiento === true}
                />

                <Encabezado
                  titulo={verificando ? 'Verificá tu correo' : t.titulo}
                  subtitulo={subtitulo}
                />
              </>
            ) : (
              <Encabezado
                titulo={verificando ? 'Verificá tu correo' : t.titulo}
                subtitulo={subtitulo}
                onVolver={volver}
              />
            )}

            <View style={styles.formulario}>
              {!verificando ? (
                <>
                  <CampoTexto
                    etiqueta="Correo electrónico"
                    placeholder="nombre@correo.com"
                    value={f.correo}
                    onChangeText={valor => { f.cambiarCorreo(valor); setError(null); }}
                    {...f.props('correo')}
                    keyboardType="email-address"
                    maxLength={254}
                    autoCapitalize="none"
                    autoComplete={
                      Platform.OS === 'android'
                        ? (esRegistro ? 'email' : 'username')
                        : undefined
                    }
                    textContentType={
                      Platform.OS === 'ios'
                        ? (esRegistro ? 'emailAddress' : 'username')
                        : undefined
                    }
                    importantForAutofill={
                      Platform.OS === 'android' ? 'yes' : undefined
                    }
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
                    autoComplete={
                      Platform.OS === 'android'
                        ? (evitarSugerenciaIOS ? 'off' : t.autoComplete)
                        : undefined
                    }
                    textContentType={
                      Platform.OS === 'ios'
                        ? (evitarSugerenciaIOS ? 'none' : t.contentType)
                        : undefined
                    }
                    importantForAutofill={
                      Platform.OS === 'android' ? 'yes' : undefined
                    }
                    onKeyPress={evento => { ultimaTeclaContrasena.current = evento.nativeEvent.key; }}
                    returnKeyType={esRegistro ? 'next' : 'done'}
                    onSubmitEditing={esRegistro ? () => refConfirmacion.current?.focus() : () => void enviar()}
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
                        onSubmitEditing={() => void enviar()}
                      />
                      <TerminosCheck
                        aceptado={aceptado}
                        onCambiar={valor => {
                          setAceptado(valor);
                          if (valor) setFaltaAceptar(false);
                        }}
                        onVerTerminos={() => { void abrirDocumentoLegal('terminos'); }}
                        onVerPrivacidad={() => { void abrirDocumentoLegal('privacidad'); }}
                        mostrarError={faltaAceptar}
                      />
                    </>
                  )}
                </>
              ) : (
                <>
                  <Text style={styles.etiquetaCodigo}>Código de verificación</Text>
                  <View
                    style={styles.areaCasillas}
                    onLayout={evento => setAnchoFilaCasillas(evento.nativeEvent.layout.width)}
                  >
                    <Animated.View
                      style={[
                        styles.filaCasillas,
                        { transform: [{ translateX: desplazamientoSacudida }] },
                      ]}
                    >
                      {Array.from({ length: CODE_LENGTH }, (_, indice) => {
                        const caracter = codigoVerificacion[indice] ?? '';
                        const activa = indice === indiceActivo && !codigoCompleto && !cargando;
                        return (
                          <CasillaCodigoAnimada
                            key={indice}
                            indice={indice}
                            ancho={anchoCasilla}
                            caracter={caracter}
                            activa={activa}
                            error={Boolean(error)}
                            bloqueada={cargando || reenviando || verificacionExitosa}
                            animarExito={animandoExito && verificacionExitosa}
                            reducirMovimiento={reducirMovimiento === true}
                            cursorOpacidad={cursorOpacidad}
                            onPress={() => refCodigo.current?.focus()}
                          />
                        );
                      })}
                    </Animated.View>
                    <TextInput
                      ref={refCodigo}
                      value={codigoVerificacion}
                      onChangeText={cambiarCodigo}
                      onKeyPress={({ nativeEvent }) => {
                        if (nativeEvent.key === 'Backspace') setError(null);
                      }}
                      onSubmitEditing={() => void enviar()}
                      style={styles.inputCodigoOculto}
                      pointerEvents="none"
                      accessibilityLabel="Código de verificación"
                      accessibilityHint={`Ingresá ${CODE_LENGTH} ${CODE_TYPE === 'numeric' ? 'dígitos' : 'caracteres'} de verificación.`}
                      accessibilityState={{ disabled: cargando || reenviando || verificacionExitosa }}
                      keyboardType={CODE_TYPE === 'numeric' ? 'number-pad' : 'default'}
                      maxLength={CODE_LENGTH}
                      autoCapitalize="characters"
                      autoCorrect={false}
                      spellCheck={false}
                      textContentType="oneTimeCode"
                      autoComplete={Platform.OS === 'android' ? 'sms-otp' : 'off'}
                      editable={!cargando && !reenviando && !verificacionExitosa}
                      caretHidden
                      selection={{ start: codigoVerificacion.length, end: codigoVerificacion.length }}
                      selectTextOnFocus={false}
                      importantForAutofill="yes"
                    />
                  </View>
                  <Text style={styles.ayudaCodigo}>
                    Ingresá los 6 dígitos que te enviamos.
                  </Text>

                  {error ? (
                    <View style={styles.mensajeError} accessibilityLiveRegion="polite" accessibilityRole="alert">
                      <Icono nombre="alert-circle" tamano={16} color="#D92D20" />
                      <Text style={styles.mensajeErrorTexto}>{error}</Text>
                    </View>
                  ) : null}
                  {mensajeExito ? (
                    <View style={styles.mensajeExito} accessibilityLiveRegion="polite">
                      <Icono nombre="check-circle" tamano={15} color="#17804A" />
                      <Text style={styles.mensajeExitoTexto}>{mensajeExito}</Text>
                    </View>
                  ) : null}

                  <View style={styles.filaReenvio}>
                    <Text style={styles.textoNoLlego}>¿No te llegó?</Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={segundosReenvio > 0 ? textoEspera : 'Reenviar código'}
                      accessibilityState={{ disabled: !reenvioDisponible, busy: reenviando }}
                      disabled={!reenvioDisponible || cargando}
                      onPress={() => void reenviarCodigo()}
                      style={styles.botonReenvio}
                    >
                      {reenviando ? (
                        <ActivityIndicator size="small" color="#B45309" />
                      ) : (
                        <Text style={[
                          styles.textoReenvio,
                          !reenvioDisponible && styles.textoReenvioDeshabilitado,
                        ]}>
                          {segundosReenvio > 0 ? textoEspera : 'Reenviar código'}
                        </Text>
                      )}
                    </Pressable>
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Cambiar correo electrónico"
                    disabled={cargando || reenviando}
                    onPress={() => {
                      refCodigo.current?.blur();
                      setVerificando(false);
                      setCodigoVerificacion('');
                      setError(null);
                      setMensajeExito(null);
                    }}
                    style={styles.botonCambiarCorreo}
                  >
                    <Text style={styles.textoCambiarCorreo}>Cambiar correo</Text>
                  </Pressable>
                </>
              )}
            </View>

            {!verificando && error ? (
              <ErrorBanner mensaje={error} onCerrar={() => setError(null)} />
            ) : null}

            {/* BOTÓN INGRESAR */}
            {!verificando ? (
              <View style={styles.botonFormulario}>
                <PrimaryButton
                  titulo={t.boton}
                  onPress={() => void enviar()}
                  cargando={cargando}
                  deshabilitado={
                    !f.correo.trim() || !f.contrasena
                    || (esRegistro && (!f.confirmacion || !aceptado))
                  }
                />
              </View>
            ) : null}

            {/* RECUPERAR CONTRASEÑA */}
            {esRegistro ? null : onRecuperarContrasena ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="¿Olvidaste tu contraseña? Restablecer"
                onPress={onRecuperarContrasena}
                style={styles.botonRecuperar}
              >
                <Text style={styles.registroPregunta}>
                  ¿Olvidaste tu contraseña?{' '}
                  <Text style={styles.registroEnlace}>Restablecer</Text>
                </Text>
              </Pressable>
            ) : null}

            {/* REGISTRO */}
            {!verificando && !esRegistro && onRegistrarse ? (
              <View style={styles.registro}>
                <Text style={styles.registroPregunta}>¿No tenés cuenta?</Text>
                <Pressable
                  onPress={onRegistrarse}
                  accessibilityRole="button"
                  accessibilityLabel="Registrate para crear una cuenta"
                  style={styles.botonRegistro}
                >
                  <Text style={styles.registroEnlace}>Crear una</Text>
                </Pressable>
              </View>
            ) : null}
          </ScrollView>

          {verificando ? (
            <View style={styles.pieFijo}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Verificar código"
                accessibilityHint="Confirma los seis dígitos ingresados."
                accessibilityState={{ disabled: !codigoValido || cargando || reenviando || verificacionExitosa, busy: cargando }}
                disabled={!codigoValido || cargando || reenviando || verificacionExitosa}
                onPress={() => void enviar()}
                style={({ pressed }) => [
                  styles.botonVerificar,
                  (!codigoValido || reenviando) && !verificacionExitosa && styles.botonVerificarDeshabilitado,
                  verificacionExitosa && styles.botonVerificarExito,
                  pressed && codigoValido && !cargando && !verificacionExitosa && styles.botonVerificarPresionado,
                ]}
              >
                {cargando ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : verificacionExitosa ? (
                  <View style={styles.contenidoBotonVerificado}>
                    <TildeDibujado visible reducirMovimiento={reducirMovimiento === true} />
                    <Text style={styles.textoBotonVerificar}>Verificado</Text>
                  </View>
                ) : (
                  <Text style={[
                    styles.textoBotonVerificar,
                    (!codigoValido || reenviando) && styles.textoBotonVerificarDeshabilitado,
                  ]}>
                    Verificar código
                  </Text>
                )}
              </Pressable>
            </View>
          ) : null}
        </View>
      </KeyboardAvoidingView>

      {animandoExito ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Omitir animación de verificación exitosa"
          onPress={saltarAnimacionExito}
          style={styles.capaSaltarAnimacion}
        />
      ) : null}

      {esRegistro ? (
        <TerminosModal
          visible={documentoLegal !== null}
          modo={documentoLegal ?? 'terminos'}
          onCerrar={() => setDocumentoLegal(null)}
        />
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minHeight: 0 },
  contenido: { flexGrow: 1, paddingBottom: spacing.md },
  formulario: { marginTop: spacing.lg, marginHorizontal: +12},
  botonFormulario: { marginTop: spacing.sm },
  recuperar: { minHeight: 44, alignSelf: 'flex-end', justifyContent: 'center', paddingHorizontal: spacing.xs, marginTop: -spacing.sm, marginBottom: spacing.xs },
  recuperarTexto: { color: colors.primaryDark, fontWeight: '700', fontSize: fontSize.sm },
  botonRecuperar: { minHeight: 36, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, marginTop: +15 },
  registro: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: -4, gap: 6 },
  registroPregunta: { color: colors.textMuted, fontSize: fontSize.md, fontWeight: '400' },
  botonRegistro: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 4, textAlign: 'center' },
  registroEnlace: { color: '#B45309', fontSize: fontSize.md, fontWeight: '700', textDecorationLine: 'underline' },
  correoDestacado: { color: '#111B3A', fontWeight: '700' },
  etiquetaCodigo: { color: '#111B3A', fontSize: 16, lineHeight: 22, fontWeight: '700', marginBottom: 10 },
  areaCasillas: { position: 'relative', marginHorizontal: 4 },
  filaCasillas: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  ayudaCodigo: { color: '#5B6478', fontSize: 13, lineHeight: 19, marginTop: 8 },
  mensajeError: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  mensajeErrorTexto: { flex: 1, color: '#D92D20', fontSize: 14, lineHeight: 19, fontWeight: '600' },
  mensajeExito: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  mensajeExitoTexto: { color: '#17804A', fontSize: 13, lineHeight: 18, fontWeight: '600' },
  filaReenvio: { minHeight: 44, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: 14 },
  textoNoLlego: { color: '#5B6478', fontSize: 14 },
  botonReenvio: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  textoReenvio: { color: '#B45309', fontSize: 14, fontWeight: '600' },
  textoReenvioDeshabilitado: { color: '#8A93A6', fontWeight: '500' },
  botonCambiarCorreo: { minHeight: 44, alignSelf: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  textoCambiarCorreo: { color: '#5B6478', fontSize: 14, fontWeight: '500', textDecorationLine: 'underline' },
  pieFijo: { paddingHorizontal: 4, paddingTop: 8, paddingBottom: 16, backgroundColor: 'transparent' },
  botonVerificar: {
    height: 56,
    minHeight: 56,
    borderRadius: 16,
    backgroundColor: '#B45309',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#B45309',
    shadowOpacity: 0.18,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },
  botonVerificarDeshabilitado: { backgroundColor: '#F1F2F6', shadowOpacity: 0, elevation: 0 },
  botonVerificarExito: { backgroundColor: '#1F7A3E', shadowColor: '#1F7A3E' },
  contenidoBotonVerificado: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  capaSaltarAnimacion: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 50, backgroundColor: 'transparent' },
  botonVerificarPresionado: { opacity: 0.9, transform: [{ scale: 0.995 }] },
  textoBotonVerificar: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  textoBotonVerificarDeshabilitado: { color: '#8A93A6' },
  inputCodigoOculto: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0,
    color: 'transparent',
    backgroundColor: 'transparent',
    zIndex: 2,
  },
  degradadoSuperior: {
    position: 'absolute',
    top: -spacing.md,
    left: -spacing.md,
    right: -spacing.md,
    height: 330,
  },
  cabeceraRegistro: {
    height: 56,
    position: 'relative',
  },
  volverRegistro: {
    position: 'absolute',
    top: 8,
    left: 4,
    zIndex: 10,
  },
});
