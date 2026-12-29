// Archivo: mobile/src/presentation/screens/PantallaInicioSesion.tsx
/** Presenta las opciones de acceso y registro de Ruta Compartida. */
import React, { useEffect, useRef, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ActivityIndicator,
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Entrance } from '../components/auth/Entrada';
import { ChevronRight, Mail } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { escalar } from '../../core/theme/responsive';
import { AppConfig } from '../../core/config/AppConfig';
import { colors, fontSize, spacing } from '../../core/theme/theme';
import { AppleButton } from '../components/auth/AppleButton';
import { GoogleButton } from '../components/auth/GoogleButton';
import { ErrorBanner } from '../components/errors/BannerError';
import {
  FondoAccesoContenido,
  FondoAccesoOlas,
} from '../components/marca/FondoAcceso';
import { LogoPin } from '../components/marca/LogoPin';
import { ScreenContainer } from '../components/ScreenContainer';
import { useAuth } from '../context/AuthContext';
import { usePreferenciaMovimientoReducido } from '../hooks/usePreferenciaMovimientoReducido';

interface LoginScreenProps {
  /** Lleva a la pantalla de login con correo y contraseña. */
  onIngresarConCorreo: () => void;
  /** Lleva a verificar edad solo si el proveedor identifica una cuenta nueva. */
  onRequiereVerificarEdad: (proveedor: 'google' | 'apple') => void;
  /** Lleva a la pantalla de registro. */
  onRegistrarse: () => void;
}

/** Renderiza la pantalla de login. */
export function LoginScreen({
  onIngresarConCorreo,
  onRequiereVerificarEdad,
  onRegistrarse,
}: LoginScreenProps) {
  const {
    iniciarSesionConGoogle,
    iniciarSesionConApple,
    proveedorActivo,
    cargando,
    error,
    limpiarError,
  } = useAuth();

  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const pantallaCompacta = height < 760;
  const progresoPresionCorreo = useRef(new Animated.Value(0)).current;
  const escalaPresionCorreo = progresoPresionCorreo.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.98],
  });
  const opacidadPresionCorreo = progresoPresionCorreo.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.92],
  });

  // Anima el feedback táctil del acceso por correo.
  const animarPresionCorreo = (presionado: boolean) => {
    Animated.timing(progresoPresionCorreo, {
      toValue: presionado ? 1 : 0,
      duration: 100,
      useNativeDriver: true,
    }).start();
  };

  // Inicia sesión con Google y deriva a la validación de edad si corresponde.
  const entrarConGoogle = async () => {
    try {
      const requiereEdad = await iniciarSesionConGoogle();
      if (requiereEdad) onRequiereVerificarEdad('google');
    } catch {
      // AuthContext ya publica el error para mostrarlo en ErrorBanner.
    }
  };

  // Inicia sesión con Apple y deriva a la validación de edad si corresponde.
  const entrarConApple = async () => {
    try {
      const requiereEdad = await iniciarSesionConApple();
      if (requiereEdad) onRequiereVerificarEdad('apple');
    } catch {
      // AuthContext ya publica el error para mostrarlo en ErrorBanner.
    }
  };

  const paddingSuperiorMarca = pantallaCompacta ? escalar(58) : escalar(100);
  const posicionVerticalRuta =
    insets.top + escalar(24) + paddingSuperiorMarca + escalar(53) - 130;

  return (
    <View style={styles.pantalla}>
      <StatusBar style="dark" />
      <ScrollView
        style={styles.scrollAcceso}
        contentContainerStyle={[
          styles.contenidoScroll,
          { minHeight: height },
        ]}
        showsVerticalScrollIndicator={false}
        contentInsetAdjustmentBehavior="never"
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        bounces={false}
        alwaysBounceVertical={false}
        overScrollMode="never"
        decelerationRate="normal"
        removeClippedSubviews={false}
      >
        {/* Las formas decorativas viajan con el contenido y cubren los rebotes. */}
        <FondoAccesoContenido />
        <FondoAccesoOlas />


        {/* El padding seguro y horizontal pertenece solo al contenido. */}
        <View
          style={[
            styles.contenidoInterno,
            {
              paddingTop: insets.top + escalar(24),
              paddingBottom: insets.bottom + escalar(54),
              paddingHorizontal: escalar(20),
            },
          ]}
        >
          <View style={styles.contenidoCompleto}>
            {/* MARCA */}
            <View
              style={[
                styles.marca,
                pantallaCompacta && styles.marcaCompacta,
              ]}
            >
              {/* 0. LOGO */}
              <Entrance index={0}>
                <View style={styles.logoMarco}>
                  <LogoPin tamano={escalar(68)} color="#D9640A" />
                </View>
              </Entrance>
              {/* 1. TÍTULO */}
              <Entrance index={1}>
                <Text
                  style={styles.nombreMarca}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                >
                  <Text style={styles.nombreMarcaFuerte}>Ruta</Text>
                  {' '}Compartida
                </Text>
              </Entrance>
              {/* 2. FRASE */}
              <Entrance index={2}>
                <View style={styles.subtituloContenedor}>
                  <Text
                    style={styles.subtitulo}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    Cada viaje, un momento para compartir.
                  </Text>
                </View>
              </Entrance>
            </View>

            {/* El aviso queda junto a la frase de marca, sin separar los botones. */}
            {error ? (
              <ErrorBanner
                mensaje={error}
                onCerrar={limpiarError}
              />
            ) : null}

            {/* ACCIONES DE AUTENTICACIÓN */}
            <View style={[styles.acciones, error ? styles.accionesConError : null]}>
              {/* ACCESO CON CORREO */}
              <Entrance index={3}>
                <Animated.View
                  style={[
                    styles.botonAnimado,
                    {
                      opacity: opacidadPresionCorreo,
                      transform: [{ scale: escalaPresionCorreo }],
                    },
                  ]}
                >
                  <Pressable
                    onPress={onIngresarConCorreo}
                    onPressIn={() => animarPresionCorreo(true)}
                    onPressOut={() => animarPresionCorreo(false)}
                    disabled={cargando}
                    accessibilityRole="button"
                    accessibilityLabel="Iniciar sesión con correo"
                    accessibilityState={{ disabled: cargando }}
                    style={[
                      styles.botonCorreo,
                      cargando && styles.botonCorreoDeshabilitado,
                    ]}
                  >
                    <LinearGradient
                      colors={['#D9640A', '#C2570A']}
                      start={{ x: 0, y: 0.5 }}
                      end={{ x: 1, y: 0.5 }}
                      style={StyleSheet.absoluteFill}
                      pointerEvents="none"
                    />
                    {cargando && !proveedorActivo ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <>
                        <View style={styles.iconoCorreo}>
                          <Mail
                            size={escalar(24)}
                            color="#FFFFFF"
                            strokeWidth={2.2}
                          />
                        </View>

                        <View style={styles.divisorCorreo} />

                        <Text
                          style={styles.textoBotonCorreo}
                          numberOfLines={1}
                          adjustsFontSizeToFit
                        >
                          Iniciar sesión con correo
                        </Text>

                        <View
                          style={styles.flechaCorreo}
                          pointerEvents="none"
                          accessibilityElementsHidden
                          importantForAccessibility="no"
                        >
                          <ChevronRight
                            size={escalar(25)}
                            color="#FFFFFF"
                            strokeWidth={2.1}
                          />
                        </View>
                      </>
                    )}
                  </Pressable>
                </Animated.View>
              </Entrance>
              {/* SEPARADOR */}
              <Entrance index={4}>
                <View
                  style={styles.separadorMetodos}
                  accessible
                  accessibilityLabel="O continuá con"
                >
                  <View style={styles.lineaSeparador} />

                  <Text style={styles.textoSeparador}>
                    o continuá con
                  </Text>

                  <View style={styles.lineaSeparador} />
                </View>
              </Entrance>

              {/* 5. ACCESO CON GOOGLE */}
              {(Platform.OS === 'ios' ||
                Platform.OS === 'android') && (
                <Entrance index={5}>
                  <GoogleButton
                    onPress={() => {
                      void entrarConGoogle();
                    }}
                    cargando={proveedorActivo === 'google'}
                    deshabilitado={cargando}
                  />
                </Entrance>
              )}

              {/*6. ACCESO CON APPLE */}
              {Platform.OS === 'ios' && AppConfig.auth.appleSignInEnabled && (
                <Entrance index={6}>
                  <View style={styles.espacioBotonSecundario}>
                    <AppleButton
                      onPress={() => {
                        void entrarConApple();
                      }}
                      cargando={proveedorActivo === 'apple'}
                      deshabilitado={cargando}
                    />
                  </View>
                </Entrance>
              )}

              {/*7. REGISTRO */}
              <Entrance index={7}>
                <Pressable
                  onPress={onRegistrarse}
                  disabled={cargando}
                  accessibilityRole="button"
                  accessibilityLabel="¿No tenés cuenta? Creá una"
                  accessibilityState={{ disabled: cargando }}
                  hitSlop={8}
                  style={styles.registro}
                >
                  <Text style={styles.registroTexto}>
                    ¿No tenés cuenta?{' '}
                    <Text style={styles.registroEnlace}>
                      Creá una
                    </Text>
                  </Text>
                </Pressable>
              </Entrance>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

/**
 * Presenta la transición entre la autenticación confirmada y la aplicación.
 */
export function IngresoEnCursoScreen({
  cuentaCreada = false,
  onFinalizada,
}: {
  cuentaCreada?: boolean;
  onFinalizada?: () => void;
}) {
  const [opacidad] = useState(
    () => new Animated.Value(1),
  );

  const reducirMovimiento = usePreferenciaMovimientoReducido();

  useEffect(() => {
    if (reducirMovimiento !== false) {
      opacidad.setValue(1);
      return;
    }

    opacidad.setValue(0);

    const animacion = Animated.timing(opacidad, {
      toValue: 1,
      duration: 220,
      useNativeDriver: true,
    });

    animacion.start();

    return () => {
      animacion.stop();
      opacidad.stopAnimation();
    };
  }, [opacidad, reducirMovimiento]);

  // Finaliza la transición cuando se creó una cuenta.
  useEffect(() => {
    if (!cuentaCreada || !onFinalizada) return undefined;

    const temporizador = setTimeout(onFinalizada, 1450);

    return () => clearTimeout(temporizador);
  }, [cuentaCreada, onFinalizada]);

  return (
    <ScreenContainer>
      <View style={styles.ingresoContenedor}>
        <Animated.View
          style={[
            styles.ingresoTarjeta,
            { opacity: opacidad },
          ]}
          accessibilityRole="progressbar"
          accessibilityLabel="Ingresando a tu cuenta"
        >
          <View style={styles.ingresoLogo}>
            <LogoPin tamano={48} />
          </View>

          <Text style={styles.ingresoTitulo}>
            {cuentaCreada
              ? '¡Cuenta creada!'
              : 'Ingresando a tu cuenta'}
          </Text>

          <Text style={styles.ingresoDetalle}>
            {cuentaCreada
              ? 'Tu perfil está listo. ¡Ya podés empezar a compartir viajes!'
              : 'Estamos dejando todo listo para vos.'}
          </Text>

          <View style={styles.ingresoEstado}>
            {cuentaCreada ? (
              <Text
                accessibilityLabel="Cuenta creada correctamente"
                style={styles.ingresoCheck}
              >
                ✓
              </Text>
            ) : (
              <ActivityIndicator
                size="small"
                color={colors.primaryAction}
              />
            )}

            <Text style={styles.ingresoEstadoTexto}>
              {cuentaCreada ? 'Todo listo' : 'Un momento…'}
            </Text>
          </View>
        </Animated.View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  pantalla: {
    flex: 1,
    backgroundColor: '#FCF8F3',
  },

  scrollAcceso: {
    flex: 1,
    backgroundColor: '#FCF8F3',
  },

  contenidoScroll: {
    flexGrow: 1,
    position: 'relative',
    backgroundColor: '#FCF8F3',
  },

  contenidoInterno: {
    flexGrow: 1,
    width: '100%',
    alignItems: 'center',
    position: 'relative',
    zIndex: 3,
  },

  botonAnimado: {
    width: '100%',
  },

  contenidoCompleto: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    justifyContent: 'flex-start',
    position: 'relative',
    zIndex: 3,
  },

  marca: {
    width: '100%',
    alignItems: 'center',
    paddingTop: escalar(100),
    paddingBottom: escalar(18),
  },

  marcaCompacta: {
    paddingTop: escalar(58),
  },

  logoMarco: {
    width: escalar(106),
    height: escalar(106),
    borderRadius: escalar(53),
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FDEBD3',
    marginBottom: 0,
  },

  nombreMarca: {
    color: colors.ink,
    marginTop: escalar(8),
    fontSize: escalar(34),
    fontWeight: '400',
    letterSpacing: -0.9,
    lineHeight: escalar(42),
    textAlign: 'center',
  },

  nombreMarcaFuerte: {
    fontWeight: '800',
  },

  subtituloContenedor: {
    width: '100%',
    alignItems: 'center',
  },

  subtitulo: {
    color: colors.textMuted,
    fontSize: fontSize.md + 1,
    fontWeight: '400',
    lineHeight: escalar(24),
    textAlign: 'center',
    marginTop: escalar(6),
  },

  acciones: {
    width: '100%',
    marginTop: escalar(45),
    paddingBottom: escalar(4),
  },

  accionesConError: {
    // El margen inferior del aviso define la separación con el botón.
    marginTop: 0,
  },

  botonCorreo: {
    width: '100%',
    minHeight: escalar(60),
    borderRadius: escalar(30),
    paddingHorizontal: escalar(16),
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#D95F0A',
    shadowOpacity: 0.35,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },

  botonCorreoDeshabilitado: {
    opacity: 0.72,
  },

  iconoCorreo: {
    width: escalar(44),
    alignItems: 'center',
    justifyContent: 'center',
  },

  divisorCorreo: {
    width: StyleSheet.hairlineWidth,
    height: escalar(28),
    backgroundColor: colors.onPrimaryOverlay42,
  },

  textoBotonCorreo: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: fontSize.md + 1,
    fontWeight: '600',
    textAlign: 'center',
    paddingHorizontal: escalar(8),
  },

  flechaCorreo: {
    width: escalar(30),
    alignItems: 'flex-end',
    justifyContent: 'center',
  },

  separadorMetodos: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: escalar(14),
    marginTop: escalar(24),
    marginBottom: escalar(17),
  },

  lineaSeparador: {
    flex: 1,
    height: escalar(1.6),
    borderRadius: escalar(1),
    backgroundColor: colors.border,
  },

  textoSeparador: {
    color: colors.textMuted,
    fontSize: fontSize.sm + 1,
    fontWeight: '600',
  },

  espacioBotonSecundario: {
    marginTop: escalar(8),
  },

  registro: {
    minHeight: escalar(44),
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: escalar(24),
  },

  registroTexto: {
    textAlign: 'center',
    fontSize: fontSize.md + 1,
    color: colors.textMuted,
  },

  registroEnlace: {
    color: '#C2570A',
    fontWeight: '700',
    textDecorationLine: 'underline',
  },

  ingresoContenedor: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.background,
  },

  ingresoTarjeta: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
    borderRadius: 24,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },

  ingresoLogo: {
    width: 76,
    height: 76,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
    marginBottom: spacing.lg,
  },

  ingresoTitulo: {
    color: colors.ink,
    fontSize: fontSize.lg,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: -0.3,
  },

  ingresoDetalle: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
    textAlign: 'center',
    lineHeight: 21,
    marginTop: spacing.sm,
    maxWidth: 280,
  },

  ingresoEstado: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xl,
  },

  ingresoEstadoTexto: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },

  ingresoCheck: {
    color: colors.success,
    fontSize: 24,
    lineHeight: 28,
    fontWeight: '800',
  },
});