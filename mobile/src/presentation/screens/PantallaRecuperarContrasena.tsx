// Archivo: mobile/src/presentation/screens/PantallaRecuperarContrasena.tsx
/** Presenta la recuperación de contraseña sin revelar si una cuenta está registrada. */
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { BotonVolver } from '../components/BotonVolver';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppError } from '../../core/errors/AppError';
import { esCorreoValido } from '../../domain/validation/credenciales';
import { ScreenContainer } from '../components/ScreenContainer';
import { usePreferenciaMovimientoReducido } from '../hooks/usePreferenciaMovimientoReducido';

export const LINK_EXPIRY_MINUTES = 60;
export const RESEND_SECONDS = 45;
export const SUPPORT_URL = 'mailto:';

const MAX_REENVIOS = 3;
const VENTANA_REENVIOS_MS = 15 * 60 * 1000;
const CLAVE_ESTADO_RECUPERACION = '@ruta-compartida/recuperacion-contrasena';
const VIGENCIA_ESTADO_RECUPERACION_MS = LINK_EXPIRY_MINUTES * 60 * 1000;

const PALETA = {
  fondo: '#F6F7FB',
  texto: '#111B3A',
  secundario: '#5B6478',
  tenue: '#8A93A6',
  naranja: '#B45309',
  naranjaInicio: '#C25E0E',
  durazno: '#FFE9D2',
  duraznoClaro: '#FFE3C7',
  halo: 'rgba(255,205,150,0.45)',
  verde: '#1F7A3E',
  rojo: '#D92D20',
  borde: '#E3E6EF',
  bordePendiente: '#C9CEDB',
  aviso: '#FFF3E6',
  avisoBorde: '#F3D9BC',
  deshabilitado: '#F1F2F6',
  textoDeshabilitado: '#8A93A6',
};

type EstadoRecuperacion = 'confirmar' | 'otro' | 'enviado';

interface Props {
  onEnviar: (correo: string) => Promise<void>;
  onVolver: () => void;
  email?: string;
  onAbrirSoporte?: () => void;
}

/** Enmascara la parte local del correo sin ocultar su dominio. */
export function maskEmail(email: string): string {
  const separador = email.lastIndexOf('@');
  if (separador <= 0) return email;

  const parteLocal = email.slice(0, separador);
  const caracteresVisibles = parteLocal.length <= 2 ? 1 : 2;
  const cantidadAsteriscos = Math.min(
    6,
    Math.max(3, parteLocal.length - caracteresVisibles),
  );

  return parteLocal.slice(0, caracteresVisibles)
    + '*'.repeat(cantidadAsteriscos)
    + email.slice(separador);
}

/** Traduce errores de red y límites sin exponer la existencia de una cuenta. */
function obtenerMensajeError(error: unknown): string {
  if (error instanceof AppError && error.code === 'LIMITE') {
    return 'Hiciste muchos intentos. Esperá unos minutos antes de pedir otro enlace.';
  }

  if (typeof error === 'object' && error !== null) {
    const detalle = error as {
      code?: string;
      status?: number;
      response?: { status?: number };
    };

    if (
      detalle.code === 'LIMITE'
      || detalle.status === 429
      || detalle.response?.status === 429
    ) {
      return 'Hiciste muchos intentos. Esperá unos minutos antes de pedir otro enlace.';
    }
  }

  return 'No pudimos enviar el enlace. Revisá tu conexión e intentá de nuevo.';
}

/** Renderiza los estados de recuperación y delega el envío a la función existente. */
export function RecuperarContrasenaScreen({
  onEnviar,
  onVolver,
  email,
  onAbrirSoporte,
}: Props) {
  const insets = useSafeAreaInsets();
  const reducirMovimiento = usePreferenciaMovimientoReducido();
  const correoInicial = email?.trim() ?? '';

  const [estado, setEstado] = useState<EstadoRecuperacion>(
    correoInicial ? 'confirmar' : 'otro',
  );

  const [correoCuenta, setCorreoCuenta] = useState(correoInicial);
  const [correoAlternativo, setCorreoAlternativo] = useState('');
  const [correoTocado, setCorreoTocado] = useState(false);
  const [campoEnfocado, setCampoEnfocado] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [avisoReenvio, setAvisoReenvio] = useState<string | null>(null);
  const [segundosRestantes, setSegundosRestantes] = useState(RESEND_SECONDS);
  const [tecladoVisible, setTecladoVisible] = useState(false);
  const [alturaScroll, setAlturaScroll] = useState(0);

  const intentosReenvio = useRef<number[]>([]);
  const temporizadorAviso = useRef<ReturnType<typeof setTimeout> | null>(null);
  const escalaHero = useRef(new Animated.Value(1)).current;
  const escalaInsignia = useRef(new Animated.Value(0)).current;

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const campoCorreoY = useRef(0);
  const campoCorreoAltura = useRef(0);
  const desplazamientoScroll = useRef(0);

  const correoAlternativoValido = esCorreoValido(correoAlternativo.trim());

  const correoValido = estado === 'confirmar'
    ? esCorreoValido(correoCuenta.trim())
    : correoAlternativoValido;

  // Restaura el estado enviado si la pantalla se vuelve a montar al regresar de la app de correo.
  useEffect(() => {
    let activa = true;

    async function restaurarEstado() {
      try {
        const valorGuardado = await AsyncStorage.getItem(CLAVE_ESTADO_RECUPERACION);
        if (!activa) return;

        if (valorGuardado) {
          const guardado = JSON.parse(valorGuardado) as {
            correo?: string;
            enviadoEn?: number;
          };

          const antiguedad = Date.now() - (guardado.enviadoEn ?? 0);

          const guardadoValido = Boolean(
            guardado.correo
            && esCorreoValido(guardado.correo)
            && Number.isFinite(guardado.enviadoEn)
            && antiguedad >= 0
            && antiguedad < VIGENCIA_ESTADO_RECUPERACION_MS,
          );

          if (guardadoValido) {
            setCorreoCuenta(guardado.correo!);
            setEstado('enviado');
            setSegundosRestantes(
              Math.max(0, RESEND_SECONDS - Math.floor(antiguedad / 1000)),
            );
            return;
          }

          await AsyncStorage.removeItem(CLAVE_ESTADO_RECUPERACION);
        }

        setCorreoCuenta(correoInicial);
        setCorreoAlternativo('');
        setEstado(correoInicial ? 'confirmar' : 'otro');
        setCorreoTocado(false);
        setError(null);
      } catch {
        if (!activa) return;

        setCorreoCuenta(correoInicial);
        setCorreoAlternativo('');
        setEstado(correoInicial ? 'confirmar' : 'otro');
      }
    }

    void restaurarEstado();

    return () => {
      activa = false;
    };
  }, [correoInicial]);

  // Detecta el teclado y sincroniza el desplazamiento con su animación.
  useEffect(() => {
    const eventoMostrar = Platform.OS === 'ios'
      ? 'keyboardWillShow'
      : 'keyboardDidShow';

    const eventoOcultar = Platform.OS === 'ios'
      ? 'keyboardWillHide'
      : 'keyboardDidHide';

    const suscripcionMostrar = Keyboard.addListener(
      eventoMostrar,
      () => setTecladoVisible(true),
    );

    const suscripcionOcultar = Keyboard.addListener(
      eventoOcultar,
      () => {
        setTecladoVisible(false);
        scrollRef.current?.scrollTo({
          y: 0,
          animated: false,
        });
        desplazamientoScroll.current = 0;
      },
    );

    return () => {
      suscripcionMostrar.remove();
      suscripcionOcultar.remove();
    };
  }, []);

  // Desplaza únicamente lo necesario para que el correo no quede debajo del teclado.
  useEffect(() => {
    if (!tecladoVisible) {
      scrollRef.current?.scrollTo({
        y: 0,
        animated: false,
      });

      desplazamientoScroll.current = 0;
      return;
    }

    if (estado !== 'otro' || alturaScroll === 0) return;

    const frame = requestAnimationFrame(() => {
      const limiteInferiorCampo =
        campoCorreoY.current + campoCorreoAltura.current;

      const limiteInferiorVisible =
        desplazamientoScroll.current + alturaScroll;

      const desplazamientoNecesario =
        limiteInferiorCampo + 24 - limiteInferiorVisible;

      if (desplazamientoNecesario > 0) {
        const nuevaPosicion =
          desplazamientoScroll.current + desplazamientoNecesario;

        scrollRef.current?.scrollTo({
          y: nuevaPosicion,
          animated: true,
        });
      }
    });

    return () => cancelAnimationFrame(frame);
  }, [tecladoVisible, estado, alturaScroll]);

  useEffect(() => {
    if (estado !== 'enviado') return undefined;

    const temporizador = setInterval(() => {
      setSegundosRestantes(actual => Math.max(0, actual - 1));
    }, 1000);

    return () => clearInterval(temporizador);
  }, [estado]);

  useEffect(() => () => {
    if (temporizadorAviso.current) {
      clearTimeout(temporizadorAviso.current);
    }
  }, []);

  // Conserva la animación del icono y la insignia de éxito.
  useEffect(() => {
    if (reducirMovimiento !== false) {
      escalaHero.setValue(1);
      escalaInsignia.setValue(estado === 'enviado' ? 1 : 0);
      return undefined;
    }

    escalaHero.setValue(0.8);

    if (estado === 'enviado') {
      escalaInsignia.setValue(0);
    }

    const animacionHero = Animated.timing(escalaHero, {
      toValue: 1,
      duration: 200,
      useNativeDriver: true,
    });

    const animacionInsignia = estado === 'enviado'
      ? Animated.spring(escalaInsignia, {
          toValue: 1,
          speed: 24,
          bounciness: 6,
          useNativeDriver: true,
        })
      : Animated.timing(escalaInsignia, {
          toValue: 0,
          duration: 120,
          useNativeDriver: true,
        });

    animacionHero.start();
    animacionInsignia.start();

    return () => {
      animacionHero.stop();
      animacionInsignia.stop();
    };
  }, [estado, reducirMovimiento, escalaHero, escalaInsignia]);

  /** Envía el enlace al correo que identifica la cuenta que se quiere recuperar. */
  async function enviarEnlace() {
    const destino = estado === 'confirmar'
      ? correoCuenta.trim().toLowerCase()
      : correoAlternativo.trim().toLowerCase();

    if (!esCorreoValido(destino) || cargando) {
      setCorreoTocado(true);
      return;
    }

    setError(null);
    setAvisoReenvio(null);
    setCargando(true);

    try {
      await onEnviar(destino);

      const enviadoEn = Date.now();

      setCorreoCuenta(destino);
      setEstado('enviado');
      setSegundosRestantes(RESEND_SECONDS);

      try {
        await AsyncStorage.setItem(
          CLAVE_ESTADO_RECUPERACION,
          JSON.stringify({ correo: destino, enviadoEn }),
        );
      } catch {
        // El envío ya fue exitoso; un fallo de almacenamiento no debe cambiar ese resultado.
      }

      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => undefined);
    } catch (fallo) {
      setError(obtenerMensajeError(fallo));

      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Error,
      ).catch(() => undefined);
    } finally {
      setCargando(false);
    }
  }

  /** Reenvía al mismo correo y aplica un límite local adicional para evitar toques repetidos. */
  async function reenviarEnlace() {
    if (!correoCuenta || cargando || segundosRestantes > 0) return;

    const ahora = Date.now();

    const intentosRecientes = intentosReenvio.current.filter(
      marca => ahora - marca < VENTANA_REENVIOS_MS,
    );

    if (intentosRecientes.length >= MAX_REENVIOS) {
      setError('Hiciste muchos intentos. Esperá unos minutos antes de pedir otro enlace.');
      return;
    }

    intentosReenvio.current = [...intentosRecientes, ahora];

    setError(null);
    setAvisoReenvio(null);
    setSegundosRestantes(RESEND_SECONDS);
    setCargando(true);

    try {
      await onEnviar(correoCuenta.trim().toLowerCase());

      try {
        await AsyncStorage.setItem(
          CLAVE_ESTADO_RECUPERACION,
          JSON.stringify({
            correo: correoCuenta.trim().toLowerCase(),
            enviadoEn: Date.now(),
          }),
        );
      } catch {
        // El reenvío ya fue exitoso; se conserva el estado visible aunque falle el almacenamiento.
      }

      setAvisoReenvio('Te enviamos un nuevo enlace.');

      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => undefined);

      if (temporizadorAviso.current) {
        clearTimeout(temporizadorAviso.current);
      }

      temporizadorAviso.current = setTimeout(
        () => setAvisoReenvio(null),
        3200,
      );
    } catch (fallo) {
      setError(obtenerMensajeError(fallo));

      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Error,
      ).catch(() => undefined);
    } finally {
      setCargando(false);
    }
  }

  /** Abre el cliente de correo del dispositivo y conserva la pantalla ante fallos. */
  async function abrirAppCorreo() {
    setError(null);

    try {
      if (Platform.OS === 'ios') {
        await Linking.openURL('message://');
      } else if (Platform.OS === 'android') {
        const IntentLauncher = await import('expo-intent-launcher');

        await IntentLauncher.startActivityAsync('android.intent.action.MAIN', {
          category: 'android.intent.category.APP_EMAIL',
        });
      } else {
        await Linking.openURL('mailto:');
      }
    } catch {
      setError('No pudimos abrir tu correo. Abrilo manualmente.');
    }
  }

  /** Abre el soporte conectado o el canal público configurable de correo. */
  async function abrirSoporte() {
    if (onAbrirSoporte) {
      onAbrirSoporte();
      return;
    }

    try {
      await Linking.openURL(SUPPORT_URL);
    } catch {
      setError('No pudimos abrir el contacto de soporte. Volvé a intentarlo.');
    }
  }

  /** Elimina la recuperación pendiente cuando la persona abandona este flujo. */
  function volverAlInicioSesion() {
    void AsyncStorage.removeItem(CLAVE_ESTADO_RECUPERACION).catch(() => undefined);
    onVolver();
  }

  /** Vuelve al correo que se había recibido desde el formulario de inicio de sesión. */
  function volverAlCorreoAnterior() {
    void AsyncStorage.removeItem(CLAVE_ESTADO_RECUPERACION).catch(() => undefined);
    setCorreoAlternativo('');
    setCorreoTocado(false);
    setError(null);
    setEstado('confirmar');
  }

  const mostrarErrorCorreo = estado === 'otro'
    && correoTocado
    && !correoAlternativoValido;

  const minutosReenvio = Math.floor(segundosRestantes / 60);
  const segundosReenvio = String(segundosRestantes % 60).padStart(2, '0');

  return (
    <ScreenContainer sinPadding edges={[]}>
      <View style={styles.raiz}>
        <LinearGradient
          colors={['#FFF1E0', PALETA.fondo]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={styles.degradadoSuperior}
          pointerEvents="none"
        />

        <View style={styles.layout}>
          {/* Botón fijo, independiente del desplazamiento del formulario. */}
          <View
            style={[
              styles.botonVolverFijo,
              { top: insets.top + 24 },
            ]}
          >
            <BotonVolver onPress={volverAlInicioSesion} />
          </View>

          {/* Solo el formulario se adapta al teclado. */}
          <KeyboardAvoidingView
            style={styles.areaFormulario}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            <ScrollView
              ref={scrollRef}
              style={styles.scroll}
              contentContainerStyle={[
                styles.contenido,
                {
                  paddingTop: insets.top + 68,
                  paddingBottom: tecladoVisible
                    ? Math.max(alturaScroll, 20)
                    : 20,
                },
              ]}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
              showsVerticalScrollIndicator={false}
              onLayout={evento => {
                setAlturaScroll(evento.nativeEvent.layout.height);
              }}
              onScroll={evento => {
                desplazamientoScroll.current = evento.nativeEvent.contentOffset.y;
              }}
              scrollEventThrottle={16}
            >
              {/* ICONO PRINCIPAL */}
              <View style={styles.hero}>
                <View style={styles.heroExterior}>
                  <View style={styles.heroInterior}>
                    <Animated.View
                      style={{ transform: [{ scale: escalaHero }] }}
                      accessibilityElementsHidden
                      importantForAccessibility="no-hide-descendants"
                    >
                      <Ionicons
                        name={estado === 'enviado' ? 'mail-outline' : 'key-outline'}
                        size={35}
                        color={PALETA.naranja}
                      />
                    </Animated.View>

                    {estado === 'enviado' ? (
                      <Animated.View
                        style={[
                          styles.insigniaExito,
                          {
                            opacity: escalaInsignia,
                            transform: [{ scale: escalaInsignia }],
                          },
                        ]}
                        accessibilityElementsHidden
                        importantForAccessibility="no-hide-descendants"
                      >
                        <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                      </Animated.View>
                    ) : null}
                  </View>
                </View>
              </View>

              {/* TÍTULO */}
              <Text style={styles.titulo}>
                {estado === 'enviado'
                  ? 'Revisá tu correo'
                  : 'Recuperá tu contraseña'}
              </Text>

              {/* DESCRIPCIÓN */}
              <Text
                style={styles.subtitulo}
                accessibilityLiveRegion={estado === 'enviado' ? 'polite' : 'none'}
              >
                {estado === 'confirmar'
                  ? 'Te enviaremos un enlace para crear una contraseña nueva al correo de tu cuenta.'
                  : estado === 'otro'
                    ? 'Ingresá el correo de la cuenta que querés recuperar.'
                    : (
                      <>
                        Si <Text style={styles.correoSubrayado}>{maskEmail(correoCuenta)}</Text> está asociado a una cuenta, te enviamos un enlace para crear una contraseña nueva. Puede tardar unos minutos.
                      </>
                    )}
              </Text>

              {estado === 'confirmar' ? (
                <>
                  <EmailCard email={maskEmail(correoCuenta)} />

                  <View style={styles.vencimiento}>
                    <Ionicons name="time-outline" size={14} color={PALETA.tenue} />
                    <Text style={styles.vencimientoTexto}>
                      El enlace vence en {LINK_EXPIRY_MINUTES} minutos.
                    </Text>
                  </View>
                </>
              ) : null}

              {estado === 'otro' ? (
                <View
                  style={styles.campoGrupo}
                  onLayout={evento => {
                    campoCorreoY.current = evento.nativeEvent.layout.y;
                    campoCorreoAltura.current = evento.nativeEvent.layout.height;
                  }}
                >
                  <Text style={styles.etiquetaCampo}>
                    Correo electrónico
                  </Text>

                  <View
                    style={[
                      styles.campoContenedor,
                      {
                        borderColor: mostrarErrorCorreo
                          ? PALETA.rojo
                          : correoAlternativoValido
                            ? PALETA.verde
                            : campoEnfocado
                              ? PALETA.naranja
                              : PALETA.borde,
                        shadowColor: mostrarErrorCorreo
                          ? PALETA.rojo
                          : PALETA.naranja,
                        shadowOpacity: mostrarErrorCorreo
                          ? 0.09
                          : campoEnfocado
                            ? 0.13
                            : 0,
                        shadowRadius: campoEnfocado || mostrarErrorCorreo ? 4 : 0,
                      },
                    ]}
                  >
                    <Ionicons
                      name="mail-outline"
                      size={20}
                      color="#6B7488"
                    />

                    <TextInput
                      value={correoAlternativo}
                      onChangeText={valor => {
                        setCorreoAlternativo(valor);
                        setCorreoTocado(false);
                        setError(null);
                      }}
                      placeholder="nombre@correo.com"
                      placeholderTextColor="#9AA2B5"
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      autoComplete="email"
                      textContentType="emailAddress"
                      returnKeyType="send"
                      onSubmitEditing={() => {
                        void enviarEnlace();
                      }}
                      onFocus={() => setCampoEnfocado(true)}
                      onBlur={() => {
                        setCampoEnfocado(false);
                        setCorreoTocado(true);
                      }}
                      editable={!cargando}
                      accessibilityLabel="Correo electrónico de la cuenta que querés recuperar"
                      style={styles.inputCorreo}
                    />

                    {correoAlternativoValido ? (
                      <Ionicons
                        name="checkmark-circle-outline"
                        size={22}
                        color={PALETA.verde}
                      />
                    ) : null}
                  </View>

                  {mostrarErrorCorreo ? (
                    <View
                      style={styles.errorCampo}
                      accessibilityLiveRegion="polite"
                    >
                      <Ionicons
                        name="alert-circle-outline"
                        size={15}
                        color={PALETA.rojo}
                      />
                      <Text style={styles.errorCampoTexto}>
                        Ingresá un correo válido.
                      </Text>
                    </View>
                  ) : null}

                  <Text style={styles.ayudaCampo}>
                    Te enviaremos el enlace si ese correo está asociado a una cuenta.
                  </Text>
                </View>
              ) : null}

              {estado === 'enviado' ? (
                <View style={styles.aviso}>
                  <Ionicons
                    name="information-circle-outline"
                    size={18}
                    color={PALETA.naranja}
                  />
                  <Text style={styles.avisoTexto}>
                    <Text style={styles.avisoTextoFuerte}>¿No lo ves? </Text>
                    Revisá la carpeta de spam o correo no deseado.
                  </Text>
                </View>
              ) : null}
            </ScrollView>
          </KeyboardAvoidingView>

          {/* Pie fijo: permanece en el fondo y no se eleva sobre el teclado. */}
          <View
            style={[
              styles.footer,
              {
                paddingBottom: Math.max(insets.bottom + 12, 28),
              },
            ]}
          >
            {error ? (
              <View
                style={styles.bannerError}
                accessibilityLiveRegion="polite"
              >
                <Ionicons
                  name="alert-circle-outline"
                  size={18}
                  color={PALETA.rojo}
                />
                <Text style={styles.bannerErrorTexto}>
                  {error}
                </Text>
              </View>
            ) : null}

            <BotonPrincipalRecuperacion
              titulo={estado === 'enviado' ? 'Abrir app de correo' : 'Enviar enlace'}
              onPress={() => {
                if (estado === 'enviado') {
                  void abrirAppCorreo();
                } else {
                  void enviarEnlace();
                }
              }}
              cargando={cargando}
              deshabilitado={(estado !== 'enviado' && !correoValido) || cargando}
              reducirMovimiento={reducirMovimiento !== false}
              accessibilityLabel={estado === 'enviado'
                ? 'Abrir aplicación de correo'
                : 'Enviar enlace de recuperación'}
            />

            {estado === 'confirmar' ? (
              <Pressable
                onPress={() => {
                  void AsyncStorage.removeItem(CLAVE_ESTADO_RECUPERACION).catch(() => undefined);
                  setCorreoAlternativo('');
                  setCorreoTocado(false);
                  setError(null);
                  setEstado('otro');
                }}
                accessibilityRole="button"
                accessibilityLabel="Usar otro correo para recuperar otra cuenta"
                style={styles.enlaceFooter}
              >
                <Text style={styles.enlaceSecundario}>
                  ¿No es tu cuenta?
                </Text>
                <Text style={styles.enlaceNaranja}>
                  Usar otro correo
                </Text>
              </Pressable>
            ) : null}

            {estado === 'otro' && correoInicial ? (
              <Pressable
                onPress={volverAlCorreoAnterior}
                accessibilityRole="button"
                accessibilityLabel="Volver al correo anterior"
                style={styles.enlaceFooter}
              >
                <Text style={styles.enlaceNaranja}>
                  Volver al correo anterior
                </Text>
              </Pressable>
            ) : null}

            {estado === 'enviado' ? (
              <>
                <View style={styles.filaReenvio}>
                  <Text style={styles.enlaceSecundario}>
                    ¿No te llegó?
                  </Text>

                  {segundosRestantes > 0 ? (
                    <Text style={styles.reenvioDeshabilitado}>
                      Reenviar en {minutosReenvio}:{segundosReenvio}
                    </Text>
                  ) : (
                    <Pressable
                      onPress={() => {
                        void reenviarEnlace();
                      }}
                      disabled={cargando}
                      accessibilityRole="button"
                      accessibilityLabel="Reenviar enlace de recuperación"
                      accessibilityState={{ disabled: cargando }}
                      style={styles.areaReenvio}
                    >
                      <Text style={styles.enlaceNaranja}>
                        Reenviar enlace
                      </Text>
                    </Pressable>
                  )}
                </View>

                {avisoReenvio ? (
                  <Text
                    style={styles.avisoReenvio}
                    accessibilityLiveRegion="polite"
                  >
                    {avisoReenvio}
                  </Text>
                ) : null}

                <Pressable
                  onPress={volverAlInicioSesion}
                  accessibilityRole="button"
                  accessibilityLabel="Volver a iniciar sesión"
                  style={styles.volverLogin}
                >
                  <Ionicons
                    name="arrow-back"
                    size={16}
                    color={PALETA.naranja}
                  />
                  <Text style={styles.enlaceNaranja}>
                    Volver a iniciar sesión
                  </Text>
                </Pressable>
              </>
            ) : null}

            {estado !== 'otro' ? (
              <Pressable
                onPress={() => {
                  void abrirSoporte();
                }}
                accessibilityRole="link"
                accessibilityLabel="Escribir a soporte porque ya no tenés acceso al correo"
                style={styles.enlaceSoporte}
              >
                <Text style={styles.textoSoporte}>
                  ¿Ya no tenés acceso a ese correo? Escribinos
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
    </ScreenContainer>
  );
}

/** Muestra el correo enmascarado sin convertir la tarjeta en un control táctil. */
function EmailCard({ email }: { email: string }) {
  return (
    <View
      style={styles.tarjetaCorreo}
      accessible
      accessibilityLabel={'Se enviará a ' + email}
    >
      <View style={styles.iconoCorreo}>
        <Ionicons name="mail-outline" size={20} color={PALETA.naranja} />
      </View>

      <View style={styles.detalleCorreo}>
        <Text style={styles.etiquetaCorreo}>Se enviará a</Text>
        <Text style={styles.valorCorreo} numberOfLines={1}>
          {email}
        </Text>
      </View>
    </View>
  );
}

interface BotonProps {
  titulo: string;
  onPress: () => void;
  cargando: boolean;
  deshabilitado: boolean;
  reducirMovimiento: boolean;
  accessibilityLabel: string;
}

/** Mantiene el botón principal accesible y con respuesta táctil breve. */
function BotonPrincipalRecuperacion({
  titulo,
  onPress,
  cargando,
  deshabilitado,
  reducirMovimiento,
  accessibilityLabel,
}: BotonProps) {
  const escala = useRef(new Animated.Value(1)).current;

  /** Anima la compresión táctil solo cuando el usuario permite movimiento. */
  function animar(valor: number) {
    if (reducirMovimiento) {
      escala.setValue(1);
      return;
    }

    Animated.timing(escala, {
      toValue: valor,
      duration: 100,
      useNativeDriver: true,
    }).start();
  }

  return (
    <Animated.View
      style={[
        styles.botonPrincipalMarco,
        { transform: [{ scale: escala }] },
      ]}
    >
      <Pressable
        onPress={onPress}
        onPressIn={() => animar(0.98)}
        onPressOut={() => animar(1)}
        disabled={deshabilitado}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={{ disabled: deshabilitado, busy: cargando }}
        style={({ pressed }) => [
          styles.botonPrincipalPressable,
          pressed && styles.botonPrincipalPresionado,
        ]}
      >
        {deshabilitado && !cargando ? (
          <View style={styles.botonDeshabilitado}>
            <Text style={styles.textoBotonDeshabilitado}>
              {titulo}
            </Text>
          </View>
        ) : (
          <LinearGradient
            colors={[PALETA.naranjaInicio, PALETA.naranja]}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
            style={styles.botonGradiente}
          >
            {cargando ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.textoBoton}>
                {titulo}
              </Text>
            )}
          </LinearGradient>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  raiz: {
    flex: 1,
    backgroundColor: PALETA.fondo,
  },
  layout: {
    flex: 1,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  degradadoSuperior: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 330,
  },
  botonVolverFijo: {
    position: 'absolute',
    left: 20,
    zIndex: 20,
    elevation: 20,
  },
  areaFormulario: {
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  contenido: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },

  // Encabezado.
  hero: {
    alignItems: 'center',
    marginTop: 20,
  },
  heroExterior: {
    width: 132,
    height: 132,
    borderRadius: 66,
    backgroundColor: PALETA.halo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroInterior: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: PALETA.duraznoClaro,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: PALETA.naranja,
    shadowOpacity: 0.18,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  insigniaExito: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 3,
    borderColor: PALETA.aviso,
    backgroundColor: PALETA.verde,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titulo: {
    color: PALETA.texto,
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '800',
    letterSpacing: -0.4,
    textAlign: 'center',
    marginTop: 22,
  },
  subtitulo: {
    color: PALETA.secundario,
    fontSize: 14.5,
    lineHeight: 21,
    textAlign: 'center',
    paddingHorizontal: 16,
    marginTop: 10,
  },
  correoSubrayado: {
    color: PALETA.texto,
    fontWeight: '700',
  },
  tarjetaCorreo: {
    height: 78,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    marginTop: 24,
    borderWidth: 1.5,
    borderColor: PALETA.borde,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    shadowColor: '#111B3A',
    shadowOpacity: 0.05,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  iconoCorreo: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: PALETA.durazno,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detalleCorreo: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  etiquetaCorreo: {
    color: PALETA.secundario,
    fontSize: 12,
  },
  valorCorreo: {
    color: PALETA.texto,
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  vencimiento: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
  },
  vencimientoTexto: {
    color: PALETA.secundario,
    fontSize: 12.5,
  },
  bloquePasos: {
    marginTop: 28,
    gap: 12,
  },
  tituloPasos: {
    color: PALETA.tenue,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 1,
  },
  filaPaso: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  numeroPaso: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numeroPasoActual: {
    backgroundColor: PALETA.naranja,
  },
  numeroPasoCompletado: {
    backgroundColor: PALETA.naranja,
  },
  numeroPasoPendiente: {
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderColor: PALETA.bordePendiente,
  },
  numeroPasoTexto: {
    fontSize: 11,
    fontWeight: '700',
  },
  numeroPasoTextoActual: {
    color: '#FFFFFF',
  },
  numeroPasoTextoPendiente: {
    color: PALETA.tenue,
  },
  textoPaso: {
    flex: 1,
    fontSize: 13.5,
    lineHeight: 19,
  },
  textoPasoActual: {
    color: PALETA.texto,
    fontWeight: '700',
  },
  textoPasoPendiente: {
    color: PALETA.secundario,
    fontWeight: '500',
  },

  // Formulario.
  campoGrupo: {
    marginTop: 24,
  },
  etiquetaCampo: {
    color: PALETA.texto,
    fontSize: 13.5,
    fontWeight: '700',
    marginBottom: 7,
  },
  campoContenedor: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 0 },
    elevation: 1,
  },
  inputCorreo: {
    flex: 1,
    minWidth: 0,
    color: PALETA.texto,
    fontSize: 16,
    paddingVertical: 0,
  },
  errorCampo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 7,
  },
  errorCampoTexto: {
    color: PALETA.rojo,
    fontSize: 12.5,
    fontWeight: '600',
  },
  ayudaCampo: {
    color: PALETA.secundario,
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 7,
  },
  aviso: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 13,
    paddingHorizontal: 14,
    marginTop: 22,
    borderWidth: 1,
    borderColor: PALETA.avisoBorde,
    borderRadius: 16,
    backgroundColor: PALETA.aviso,
  },
  avisoTexto: {
    flex: 1,
    color: PALETA.secundario,
    fontSize: 13,
    lineHeight: 18,
  },
  avisoTextoFuerte: {
    color: PALETA.texto,
    fontWeight: '700',
  },

  // Pie de pantalla.
  footer: {
    flexShrink: 0,
    paddingHorizontal: 20,
    paddingTop: 8,
    backgroundColor: PALETA.fondo,
  },
  bannerError: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#FECDCA',
    borderRadius: 12,
    backgroundColor: '#FEF3F2',
  },
  bannerErrorTexto: {
    flex: 1,
    color: PALETA.rojo,
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '600',
  },
  botonPrincipalMarco: {
    width: '100%',
  },
  botonPrincipalPressable: {
    width: '100%',
    minHeight: 56,
    borderRadius: 16,
    overflow: 'visible',
  },
  botonPrincipalPresionado: {
    opacity: 0.92,
  },
  botonGradiente: {
    minHeight: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: PALETA.naranja,
    shadowOpacity: 0.32,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  textoBoton: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  botonDeshabilitado: {
    minHeight: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: PALETA.deshabilitado,
  },
  textoBotonDeshabilitado: {
    color: PALETA.textoDeshabilitado,
    fontSize: 16,
    fontWeight: '700',
  },
  enlaceFooter: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
  },
  enlaceSecundario: {
    color: PALETA.secundario,
    fontSize: 14,
  },
  enlaceNaranja: {
    color: PALETA.naranja,
    fontSize: 14,
    fontWeight: '700',
  },
  filaReenvio: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
  },
  reenvioDeshabilitado: {
    color: PALETA.tenue,
    fontSize: 14,
    fontWeight: '600',
  },
  areaReenvio: {
    minHeight: 44,
    justifyContent: 'center',
  },
  avisoReenvio: {
    color: PALETA.verde,
    fontSize: 12.5,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 2,
  },
  volverLogin: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginTop: 6,
  },
  enlaceSoporte: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  textoSoporte: {
    color: PALETA.secundario,
    fontSize: 13,
    textDecorationLine: 'underline',
  },
});