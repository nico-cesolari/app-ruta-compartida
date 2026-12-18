// Archivo: mobile/src/presentation/components/auth/Entrada.tsx
/** Coordina las animaciones de entrada y evita reproducirlas más de una vez por sesión. */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  AccessibilityInfo,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

// Duración y distancia de la animación principal.
export const ENTRY_DISTANCE = 10;
export const ENTRY_DURATION = 350;
export const ENTRY_STEP = 45;
export const ENTRY_BASE = 50;

// Configuración complementaria.
export const ENTRY_INITIAL_SCALE = 0.94;
export const ENTRY_REDUCED_DURATION = 200;
export const BACKGROUND_FADE_DURATION = 600;

const ENTRY_EASING = Easing.bezier(0.22, 1, 0.36, 1);

interface EstadoEntrada {
  splashOculto: boolean;
  reducirMovimiento: boolean;
  marcarSplashOculto: () => void;
  entradaYaIniciada: (index: number) => boolean;
  reservarEntrada: (index: number) => boolean;
  fondoYaIniciado: (id: string) => boolean;
  reservarFondo: (id: string) => boolean;
  reiniciarAnimacionesEntrada: () => void;
}

const EntradaContext = createContext<EstadoEntrada | null>(null);

interface ProviderProps {
  children: React.ReactNode;
}

/** Comparte el estado del splash y recuerda las animaciones ya iniciadas. */
export function EntradaProvider({ children }: ProviderProps) {
  const preferenciaInicial = useReducedMotion();
  const [splashOculto, setSplashOculto] = useState(false);
  const [reducirMovimiento, setReducirMovimiento] = useState(preferenciaInicial);

  // Estos registros sobreviven al desmontaje de las pantallas.
  const entradasIniciadas = useRef<Set<number>>(new Set());
  const fondosIniciados = useRef<Set<string>>(new Set());

  /** Habilita las animaciones después de ocultar el splash nativo. */
  const marcarSplashOculto = useCallback(() => {
    setSplashOculto(true);
  }, []);

  /** Comprueba si un elemento ya inició su animación en esta sesión. */
  const entradaYaIniciada = useCallback((index: number) => {
    return entradasIniciadas.current.has(index);
  }, []);

  /** Reserva una animación para impedir que se reproduzca nuevamente. */
  const reservarEntrada = useCallback((index: number) => {
    if (entradasIniciadas.current.has(index)) return false;

    entradasIniciadas.current.add(index);
    return true;
  }, []);

  /** Comprueba si un fondo ya inició su fundido. */
  const fondoYaIniciado = useCallback((id: string) => {
    return fondosIniciados.current.has(id);
  }, []);

  /** Reserva el fundido de un fondo para toda la sesión. */
  const reservarFondo = useCallback((id: string) => {
    if (fondosIniciados.current.has(id)) return false;

    fondosIniciados.current.add(id);
    return true;
  }, []);

  // Permite reproducir nuevamente la bienvenida después de cerrar sesión.
  const reiniciarAnimacionesEntrada = useCallback(() => {
    entradasIniciadas.current.clear();
    fondosIniciados.current.clear();
  }, []);

  // Escucha los cambios de accesibilidad del dispositivo.
  useEffect(() => {
    let activo = true;

    AccessibilityInfo.isReduceMotionEnabled()
      .then(valor => {
        if (activo) setReducirMovimiento(valor);
      })
      .catch(() => undefined);

    const suscripcion = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReducirMovimiento,
    );

    return () => {
      activo = false;
      suscripcion.remove();
    };
  }, []);

  const valor = useMemo(
    () => ({
      splashOculto,
      reducirMovimiento,
      marcarSplashOculto,
      entradaYaIniciada,
      reservarEntrada,
      fondoYaIniciado,
      reservarFondo,
      reiniciarAnimacionesEntrada,
    }),
    [
      splashOculto,
      reducirMovimiento,
      marcarSplashOculto,
      entradaYaIniciada,
      reservarEntrada,
      fondoYaIniciado,
      reservarFondo,
      reiniciarAnimacionesEntrada,
    ],
  );

  return (
    <EntradaContext.Provider value={valor}>
      {children}
    </EntradaContext.Provider>
  );
}

/** Obtiene el estado compartido de las animaciones de entrada. */
export function useEntradaSplash(): EstadoEntrada {
  const contexto = useContext(EntradaContext);

  if (!contexto) {
    throw new Error(
      'Los componentes Entrance deben estar dentro de EntradaProvider.',
    );
  }

  return contexto;
}

interface EntranceProps {
  index: number;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** Anima un elemento una sola vez durante la sesión de la aplicación. */
export function Entrance({
  index,
  children,
  style,
}: EntranceProps) {
  const {
    splashOculto,
    reducirMovimiento,
    entradaYaIniciada,
    reservarEntrada,
  } = useEntradaSplash();

  // Si el elemento ya apareció, comienza visible desde el primer render.
  const yaIniciada = entradaYaIniciada(index);

  const opacidad = useSharedValue(yaIniciada ? 1 : 0);
  const desplazamiento = useSharedValue(yaIniciada ? 0 : ENTRY_DISTANCE);
  const escala = useSharedValue(yaIniciada ? 1 : ENTRY_INITIAL_SCALE);

  const iniciada = useRef(yaIniciada);

  // Inicia la animación únicamente si todavía no se reprodujo.
  useEffect(() => {
    if (!splashOculto || iniciada.current) return;

    iniciada.current = true;

    // Otro montaje ya consumió esta entrada: mostrar directamente.
    if (!reservarEntrada(index)) {
      opacidad.value = 1;
      desplazamiento.value = 0;
      escala.value = 1;
      return;
    }

    if (reducirMovimiento) {
      desplazamiento.value = 0;
      escala.value = 1;

      opacidad.value = withTiming(1, {
        duration: ENTRY_REDUCED_DURATION,
      });

      return;
    }

    const retraso = ENTRY_BASE + index * ENTRY_STEP;

    opacidad.value = withDelay(
      retraso,
      withTiming(1, {
        duration: ENTRY_DURATION,
        easing: ENTRY_EASING,
      }),
    );

    desplazamiento.value = withDelay(
      retraso,
      withTiming(0, {
        duration: ENTRY_DURATION,
        easing: ENTRY_EASING,
      }),
    );

    escala.value = withDelay(
      retraso,
      withTiming(1, {
        duration: ENTRY_DURATION,
        easing: ENTRY_EASING,
      }),
    );
  }, [
    splashOculto,
    reducirMovimiento,
    index,
    reservarEntrada,
    opacidad,
    desplazamiento,
    escala,
  ]);

  const estiloAnimado = useAnimatedStyle(() => ({
    opacity: opacidad.value,
    transform: [
      { translateY: desplazamiento.value },
      { scale: escala.value },
    ],
  }));

  return (
    <Animated.View style={[estiloAnimado, style]}>
      {children}
    </Animated.View>
  );
}

interface FondoEntranceProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  id?: string;
}

/** Aplica un fundido que no vuelve a reproducirse durante la sesión. */
export function FondoEntrance({
  children,
  style,
  id = 'principal',
}: FondoEntranceProps) {
  const {
    splashOculto,
    reducirMovimiento,
    fondoYaIniciado,
    reservarFondo,
  } = useEntradaSplash();

  const yaIniciado = fondoYaIniciado(id);
  const opacidad = useSharedValue(yaIniciado ? 1 : 0);
  const iniciada = useRef(yaIniciado);

  // Hace aparecer el fondo una sola vez después de ocultar el splash.
  useEffect(() => {
    if (!splashOculto || iniciada.current) return;

    iniciada.current = true;

    if (!reservarFondo(id)) {
      opacidad.value = 1;
      return;
    }

    opacidad.value = withTiming(1, {
      duration: reducirMovimiento
        ? ENTRY_REDUCED_DURATION
        : BACKGROUND_FADE_DURATION,
      easing: Easing.out(Easing.quad),
    });
  }, [
    splashOculto,
    reducirMovimiento,
    id,
    reservarFondo,
    opacidad,
  ]);

  const estiloAnimado = useAnimatedStyle(() => ({
    opacity: opacidad.value,
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[estiloAnimado, style]}
    >
      {children}
    </Animated.View>
  );
}