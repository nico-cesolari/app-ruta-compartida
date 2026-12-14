// Archivo: mobile/src/presentation/screens/PantallaInicioSesion.tsx
/** Presenta las opciones de acceso y registro de Ruta Compartida. */
import React, { useEffect, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ActivityIndicator,
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { escalar } from '../../core/theme/responsive';
import { colors, fontSize, spacing } from '../../core/theme/theme';
import { AppleButton } from '../components/auth/AppleButton';
import { GoogleButton } from '../components/auth/GoogleButton';
import { TerminosModal } from '../components/auth/TerminosModal';
import { ErrorBanner } from '../components/errors/BannerError';
import { LogoPin } from '../components/marca/LogoPin';
import { PrimaryButton } from '../components/PrimaryButton';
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

interface Props {
  inicioEntradaHome: number | null;
  onDatosInicialesListos: () => void;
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

  const [documentoLegal, setDocumentoLegal] = useState<'terminos' | 'privacidad' | null>(null);
  const insets = useSafeAreaInsets();
  const reducirMovimiento = usePreferenciaMovimientoReducido();

  const entrarConGoogle = async () => {
    try {
      const requiereEdad = await iniciarSesionConGoogle();
      if (requiereEdad) onRequiereVerificarEdad('google');
    } catch {
      // AuthContext ya publica el error para mostrarlo en ErrorBanner.
    }
  };

  const entrarConApple = async () => {
    try {
      const requiereEdad = await iniciarSesionConApple();
      if (requiereEdad) onRequiereVerificarEdad('apple');
    } catch {
      // AuthContext ya publica el error para mostrarlo en ErrorBanner.
    }
  };

  // Respeta la preferencia de accesibilidad del sistema antes de iniciar la entrada.
  const [opacidad] = useState(() => new Animated.Value(0));
  const [elevacionEntrada] = useState(() => new Animated.Value(14));
  useEffect(() => {
    if (reducirMovimiento === null) return;

    if (reducirMovimiento) {
      opacidad.setValue(1);
      elevacionEntrada.setValue(0);
      return;
    }

    Animated.parallel([
      Animated.timing(opacidad, {
        toValue: 1,
        duration: 560,
        useNativeDriver: true,
      }),
      Animated.spring(elevacionEntrada, {
        toValue: 0,
        speed: 14,
        bounciness: 2,
        useNativeDriver: true,
      }),
    ]).start();
  }, [opacidad, elevacionEntrada, reducirMovimiento]);

  return (
    <ScreenContainer>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.fondo, { paddingBottom: insets.bottom + 16 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View style={[styles.contenido, { opacity: opacidad, transform: [{ translateY: elevacionEntrada }] }]}>
          <View style={styles.marca}>
            <View style={styles.logo}>
              <View style={styles.halo} pointerEvents="none" />
              <LogoPin tamano={62} />
            </View>
            <Text style={styles.titulo}>Ruta</Text>
            <Text style={styles.tituloLigero}>Compartida</Text>
            <Text style={styles.subtitulo}>
              Viajá mejor,{'\n'}compartí el camino.
            </Text>
          </View>

          <View style={styles.acciones}>
            {error ? <ErrorBanner mensaje={error} onCerrar={limpiarError} /> : null}


            <PrimaryButton
              titulo="Iniciar sesión con correo"
              onPress={onIngresarConCorreo}
              deshabilitado={cargando}
            />

            <>
              <View style={styles.separadorMetodos} accessible accessibilityLabel="O continuá con">
                <View style={styles.lineaSeparador} />
                <Text style={styles.textoSeparador}>O CONTINUÁ CON</Text>
                <View style={styles.lineaSeparador} />
              </View>

              {Platform.OS === 'ios' || Platform.OS === 'android' ? (
                <GoogleButton
                  onPress={() => { void entrarConGoogle(); }}
                  cargando={proveedorActivo === 'google'}
                  deshabilitado={cargando}
                />
              ) : null}
              {Platform.OS === 'ios' ? (
                <AppleButton
                  onPress={() => { void entrarConApple(); }}
                  cargando={proveedorActivo === 'apple'}
                  deshabilitado={cargando}
                />
              ) : null}
            </>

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
                ¿No tenés cuenta? <Text style={styles.registroEnlace}>Creá una</Text>
              </Text>
            </Pressable>

            <Text style={styles.legal}>
              Al continuar, aceptás nuestros{' '}
              <Text accessibilityRole="link" style={styles.enlaceTerminos} onPress={() => setDocumentoLegal('terminos')}>
                Términos y Condiciones
              </Text>
              {'\n'}y la{' '}
              <Text accessibilityRole="link" style={styles.enlaceTerminos} onPress={() => setDocumentoLegal('privacidad')}>
                Política de Privacidad
              </Text>
              .
            </Text>
          </View>
        </Animated.View>
      </ScrollView>

      <TerminosModal
        visible={documentoLegal !== null}
        modo={documentoLegal ?? 'terminos'}
        onCerrar={() => setDocumentoLegal(null)}
      />
    </ScreenContainer>
  );
}

/**
 * Transición breve y automática entre autenticación confirmada y la app.
 * Se presenta desde el navegador mientras las pestañas se preparan.
 */
export function IngresoEnCursoScreen({ cuentaCreada = false, onFinalizada }: { cuentaCreada?: boolean; onFinalizada?: () => void }) {
  const [opacidad] = useState(() => new Animated.Value(0));
  const reducirMovimiento = usePreferenciaMovimientoReducido();

  useEffect(() => {
    if (reducirMovimiento === null) return;
    if (reducirMovimiento) {
      opacidad.setValue(1);
      return;
    }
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

  useEffect(() => {
    if (!cuentaCreada || !onFinalizada) return undefined;
    const temporizador = setTimeout(onFinalizada, 1450);
    return () => clearTimeout(temporizador);
  }, [cuentaCreada, onFinalizada]);

  return (
    <ScreenContainer>
      <View style={styles.ingresoContenedor}>
        <Animated.View
          style={[styles.ingresoTarjeta, { opacity: opacidad }]}
          accessibilityRole="progressbar"
          accessibilityLabel="Ingresando a tu cuenta"
        >
          <View style={styles.ingresoLogo}>
            <LogoPin tamano={48} />
          </View>
          <Text style={styles.ingresoTitulo}>{cuentaCreada ? '¡Cuenta creada!' : 'Ingresando a tu cuenta'}</Text>
          <Text style={styles.ingresoDetalle}>
            {cuentaCreada ? 'Tu perfil está listo. ¡Ya podés empezar a compartir viajes!' : 'Estamos dejando todo listo para vos.'}
          </Text>
          <View style={styles.ingresoEstado}>
            {cuentaCreada
              ? <Text accessibilityLabel="Cuenta creada correctamente" style={styles.ingresoCheck}>✓</Text>
              : <ActivityIndicator size="small" color={colors.primaryAction} />}
            <Text style={styles.ingresoEstadoTexto}>{cuentaCreada ? 'Todo listo' : 'Un momento…'}</Text>
          </View>
        </Animated.View>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  ingresoContenedor: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg, backgroundColor: colors.background },
  ingresoTarjeta: { width: '100%', maxWidth: 360, alignItems: 'center', paddingHorizontal: spacing.xl, paddingVertical: spacing.xl, borderRadius: 24, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  ingresoLogo: { width: 76, height: 76, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft, marginBottom: spacing.lg },
  ingresoTitulo: { color: colors.ink, fontSize: fontSize.lg, fontWeight: '700', textAlign: 'center', letterSpacing: -0.3 },
  ingresoDetalle: { color: colors.textMuted, fontSize: fontSize.sm, textAlign: 'center', lineHeight: 21, marginTop: spacing.sm, maxWidth: 280 },
  ingresoEstado: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xl },
  ingresoEstadoTexto: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  ingresoCheck: { color: colors.success, fontSize: 24, lineHeight: 28, fontWeight: '800' },
  scroll: { flex: 1 },
  fondo: { flexGrow: 1, paddingTop: spacing.sm },
  contenido: { flexGrow: 1, width: '100%', justifyContent: 'space-between', alignItems: 'center' },
  marca: { width: '100%', alignItems: 'center', justifyContent: 'center', flexGrow: 1, paddingTop: escalar(48), paddingBottom: spacing.md },
  logo: { width: escalar(112), height: escalar(112), marginBottom: spacing.sm, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', top: escalar(4), left: escalar(4), width: escalar(104), height: escalar(104), borderRadius: escalar(52), backgroundColor: colors.primarySoft, borderWidth: 0 },
  titulo: {
    fontSize: escalar(38),
    fontWeight: '700',
    color: colors.text,
    letterSpacing: -1,
    lineHeight: escalar(44),
  },
  tituloLigero: {
    fontSize: escalar(34),
    fontWeight: '300',
    color: colors.text,
    letterSpacing: -0.7,
    lineHeight: escalar(38),
  },
  subtitulo: {
    fontSize: fontSize.md,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: escalar(24),
    marginTop: spacing.md,
  },
  acciones: { width: '100%', marginTop: spacing.md, gap: spacing.sm, paddingBottom: spacing.xs },
  separadorMetodos: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: 14, marginBottom: 14 },
  lineaSeparador: { flex: 1, height: 1, backgroundColor: colors.border },
  textoSeparador: { color: colors.textMuted, fontSize: 12, fontWeight: '700', letterSpacing: 0.6 },
  registro: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: spacing.xs, marginBottom: spacing.xs },
  registroTexto: { textAlign: 'center', fontSize: fontSize.sm + 1, color: colors.textMuted },
  registroEnlace: { color: colors.primaryDark, fontWeight: '700', textDecorationLine: 'underline' },
  legal: {
    textAlign: 'center',
    fontSize: fontSize.sm - 1,
    color: colors.textMuted,
    lineHeight: 19,
  },
  enlaceTerminos: {
    color: colors.textMuted,
    fontWeight: '500',
    textDecorationLine: 'underline',
  },
});