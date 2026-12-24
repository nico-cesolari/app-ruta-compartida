// Archivo: mobile/src/presentation/navigation/BarraPestanas.tsx
/** Renderiza cuatro pestañas principales con una respuesta táctil fluida y accesible. */
import React, { useEffect, useRef, useState } from 'react';
import { BlurView } from 'expo-blur';
import {
  Animated,
  Easing,
  Platform,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  useColorScheme,
  type LayoutRectangle,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, spacing } from '../../core/theme/theme';
import { Icono, NombreIcono } from '../components/Icono';
import { useIdioma } from '../context/IdiomaContext';
import { usePreferenciaMovimientoReducido } from '../hooks/usePreferenciaMovimientoReducido';

export type TabId = 'home' | 'reservas' | 'mis-viajes' | 'mensajes' | 'perfil';

interface Props {
  activa: TabId;
  esConductor: boolean;
  onCambiar: (id: TabId) => void;
  chatsNoLeidos?: number;
  reservasPendientes?: number;
  onVolverArriba?: (id: TabId) => void;
  /** Pestaña que debe medirse para el foco del recorrido inicial. */
  pestanaObjetivoTour?: TabId | null;
  onMedirPestanaTour?: (id: TabId, rectangulo: LayoutRectangle) => void;
  blurTarget?: React.RefObject<React.ComponentRef<typeof View> | null>;
}

type ElementoMenu = {
  id: TabId;
  etiqueta: string;
  icono: NombreIcono;
};

type HaloPestana = {
  clave: number;
  pestana: TabId;
  progreso: Animated.Value;
};

/** Presenta las cuatro áreas principales y adapta el segundo acceso al rol activo. */
export function TabBar({
  activa,
  esConductor,
  onCambiar,
  chatsNoLeidos = 0,
  reservasPendientes = 0,
  onVolverArriba,
  pestanaObjetivoTour = null,
  onMedirPestanaTour,
  blurTarget,
}: Props) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const esquemaColor = useColorScheme();
  const { t } = useIdioma();

  const reducirMovimiento = usePreferenciaMovimientoReducido();

  const desenfoqueDisponible =
    Platform.OS === 'ios' ||
    (Platform.OS === 'android' && Boolean(blurTarget));
  // Colores de acento correspondientes a la referencia HTML.
  const colorHalo = esquemaColor === 'dark'
    ? '#D97732'
    : '#ff6f00ff';

  const layoutBarraTourRef = useRef<LayoutRectangle | null>(null);
  const layoutsPestanasTourRef = useRef<Partial<Record<TabId, LayoutRectangle>>>({});

  const barraAmplia = width >= 700;

  const [haloActivo, setHaloActivo] = useState<HaloPestana | null>(null);
  const haloActualRef = useRef<HaloPestana | null>(null);
  const siguienteIdHaloRef = useRef(0);

  const layoutsPestanasRef = useRef<Partial<Record<TabId, LayoutRectangle>>>({});
  const indicadorX = useRef(new Animated.Value(0)).current;

  // El ancho es estático: el driver nativo no admite animar propiedades de layout.
  const [anchoIndicador, setAnchoIndicador] = useState(44);
  const anchoIndicadorRef = useRef(44);
  const [pestanaEnArrastre, setPestanaEnArrastre] = useState<TabId | null>(null);
  const pestanaEnArrastreRef = useRef<TabId | null>(null);
  const arrastreActivoRef = useRef(false);
  const barraRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const barraXEnVentanaRef = useRef(0);
  const barraAnchoRef = useRef(0);
  const inicioToqueGestoRef = useRef(0);

  const escalaIconoActivo = useRef(new Animated.Value(1)).current;
  const indicadorInicializadoRef = useRef(false);
  const pestanaActivaAnteriorRef = useRef(activa);
  const ultimoToquePestanaRef = useRef<{ id: TabId; momento: number } | null>(null);
  const activaActualRef = useRef(activa);
  activaActualRef.current = activa;
  const pestanasActualesRef = useRef<ElementoMenu[]>([]);

  const pestanas: ElementoMenu[] = esConductor
    ? [
        { id: 'home', etiqueta: t('nav.trips'), icono: 'map-pin' },
        { id: 'mis-viajes', etiqueta: t('nav.myTrips'), icono: 'navigation' },
        { id: 'mensajes', etiqueta: t('nav.messages'), icono: 'message-circle' },
        { id: 'perfil', etiqueta: t('nav.profile'), icono: 'user' },
      ]
    : [
        { id: 'home', etiqueta: t('nav.trips'), icono: 'map-pin' },
        { id: 'reservas', etiqueta: t('nav.reservations'), icono: 'ticket' },
        { id: 'mensajes', etiqueta: t('nav.messages'), icono: 'message-circle' },
        { id: 'perfil', etiqueta: t('nav.profile'), icono: 'user' },
      ];
  pestanasActualesRef.current = pestanas;

  /** Comunica la posición de la pestaña al recorrido inicial. */
  const notificarMedicionTour = React.useCallback((id: TabId) => {
    if (id !== pestanaObjetivoTour || !onMedirPestanaTour) return;

    const barra = layoutBarraTourRef.current;
    const pestana = layoutsPestanasTourRef.current[id];

    if (!barra || !pestana) return;

    onMedirPestanaTour(id, {
      x: barra.x + pestana.x,
      y: barra.y + pestana.y,
      width: pestana.width,
      height: pestana.height,
    });
  }, [onMedirPestanaTour, pestanaObjetivoTour]);

  /** Posiciona la píldora deslizante debajo de la pestaña activa. */
  const posicionarIndicador = React.useCallback((id: TabId) => {
    const layout = layoutsPestanasRef.current[id];
    if (!layout || layout.width <= 0) return;

    const ancho = Math.max(40, layout.width - 18);
    const x = layout.x + (layout.width - ancho) / 2;

    if (anchoIndicadorRef.current !== ancho) {
      anchoIndicadorRef.current = ancho;
      setAnchoIndicador(ancho);
    }

    if (reducirMovimiento || !indicadorInicializadoRef.current) {
      indicadorX.setValue(x);
    } else {
      Animated.spring(indicadorX, {
        toValue: x,
        stiffness: 300,
        damping: 27,
        mass: 0.75,
        useNativeDriver: true,
      }).start();
    }

    indicadorInicializadoRef.current = true;
  }, [reducirMovimiento, indicadorX]);

  /** Limita el desplazamiento a las posiciones naturales de las pestañas de los extremos. */
  const limitarXIndicador = (x: number, ancho: number): number => {
    const primera = layoutsPestanasRef.current.home;
    const ultima = layoutsPestanasRef.current.perfil;

    if (!primera || !ultima) return x;

    const limiteIzquierdo =
      primera.x + (primera.width - ancho) / 2;

    const limiteDerecho =
      ultima.x + (ultima.width - ancho) / 2;

    return Math.max(
      limiteIzquierdo,
      Math.min(x, limiteDerecho),
    );
  };

  /** Mueve la píldora bajo el dedo y devuelve la pestaña más cercana. */
  const actualizarIndicadorPorDedo = (xEnVentana: number): TabId | null => {
    const anchoBarra = barraAnchoRef.current;
    if (anchoBarra <= 0) return null;

    const xLocal = Math.max(
      0,
      Math.min(anchoBarra, xEnVentana - barraXEnVentanaRef.current),
    );

    let objetivo: ElementoMenu | null = null;
    let distanciaMinima = Number.POSITIVE_INFINITY;

    for (const elemento of pestanasActualesRef.current) {
      const layout = layoutsPestanasRef.current[elemento.id];
      if (!layout || layout.width <= 0) continue;

      const centro = layout.x + layout.width / 2;
      const distancia = Math.abs(xLocal - centro);

      if (xLocal >= layout.x && xLocal <= layout.x + layout.width) {
        objetivo = elemento;
        break;
      }

      if (distancia < distanciaMinima) {
        distanciaMinima = distancia;
        objetivo = elemento;
      }
    }

    if (!objetivo) return null;

    const layoutObjetivo = layoutsPestanasRef.current[objetivo.id];
    if (!layoutObjetivo) return null;

    const ancho = Math.max(40, layoutObjetivo.width - 18);
    if (anchoIndicadorRef.current !== ancho) {
      anchoIndicadorRef.current = ancho;
      setAnchoIndicador(ancho);
    }

    const xCalculado = xLocal - ancho / 2;
    const x = limitarXIndicador(xCalculado, ancho);
    indicadorX.setValue(x);

    if (pestanaEnArrastreRef.current !== objetivo.id) {
      pestanaEnArrastreRef.current = objetivo.id;
      setPestanaEnArrastre(objetivo.id);
    }

    return objetivo.id;
  };

  useEffect(() => {
    if (!pestanaObjetivoTour) return;

    const frame = requestAnimationFrame(() =>
      notificarMedicionTour(pestanaObjetivoTour),
    );

    return () => cancelAnimationFrame(frame);
  }, [pestanaObjetivoTour, width, height, notificarMedicionTour]);

  // Detiene el halo cuando se activa reducir movimiento.
  useEffect(() => {
    if (reducirMovimiento !== true) return;

    haloActualRef.current?.progreso.stopAnimation();
    haloActualRef.current = null;
    setHaloActivo(null);
  }, [reducirMovimiento]);

  // Limpia las animaciones al desmontar la barra.
  useEffect(() => {
    return () => {
      haloActualRef.current?.progreso.stopAnimation();
      escalaIconoActivo.stopAnimation();
      indicadorX.stopAnimation();
    };
  }, [escalaIconoActivo, indicadorX]);

  // Conserva la animación original del icono activo y de la píldora.
  useEffect(() => {
    const cambio = pestanaActivaAnteriorRef.current !== activa;
    pestanaActivaAnteriorRef.current = activa;

    posicionarIndicador(activa);
    escalaIconoActivo.stopAnimation();

    if (reducirMovimiento || !cambio) {
      escalaIconoActivo.setValue(1);
      return;
    }

    escalaIconoActivo.setValue(0.88);

    Animated.spring(escalaIconoActivo, {
      toValue: 1,
      stiffness: 440,
      damping: 18,
      mass: 0.55,
      useNativeDriver: true,
    }).start();
  }, [activa, reducirMovimiento, posicionarIndicador, escalaIconoActivo]);

  /** Ejecuta el halo radial centrado detrás del icono. */
  const dispararHalo = (id: TabId) => {
    if (reducirMovimiento !== false) return;

    // Detiene el halo anterior para reiniciar también al tocar la pestaña activa.
    haloActualRef.current?.progreso.stopAnimation();

    const clave = ++siguienteIdHaloRef.current;
    const progreso = new Animated.Value(0);

    const nuevoHalo: HaloPestana = {
      clave,
      pestana: id,
      progreso,
    };

    haloActualRef.current = nuevoHalo;
    setHaloActivo(nuevoHalo);

    Animated.timing(progreso, {
      toValue: 1,
      duration: 1000,
      easing: Easing.out(Easing.ease),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (!finished) return;
      if (haloActualRef.current?.clave !== clave) return;

      haloActualRef.current = null;
      setHaloActivo(null);
    });
  };

  /** Conserva el gesto de doble toque para volver al inicio de una pestaña. */
  const seleccionar = (id: TabId) => {
    dispararHalo(id);

    const ahora = Date.now();
    const ultimo = ultimoToquePestanaRef.current;

    if (
      activa === id &&
      ultimo?.id === id &&
      ahora - ultimo.momento <= 420
    ) {
      onVolverArriba?.(id);
      ultimoToquePestanaRef.current = null;
    } else {
      ultimoToquePestanaRef.current = { id, momento: ahora };
    }

    onCambiar(id);
  };

  /** El arrastre selecciona al soltar y no se confunde con el doble toque. */
  const seleccionarPorArrastre = (id: TabId) => {
    ultimoToquePestanaRef.current = null;

    if (id !== activaActualRef.current) {
      dispararHalo(id);
      onCambiar(id);
    }

    posicionarIndicador(id);
  };

  const seleccionarPorArrastreRef = useRef(seleccionarPorArrastre);
  seleccionarPorArrastreRef.current = seleccionarPorArrastre;

  const posicionarIndicadorRef = useRef(posicionarIndicador);
  posicionarIndicadorRef.current = posicionarIndicador;

  const panResponderRef = useRef<ReturnType<typeof PanResponder.create> | null>(null);
  if (!panResponderRef.current) {
    panResponderRef.current = PanResponder.create({
      // Los toques normales siguen llegando a cada Pressable.
      onStartShouldSetPanResponderCapture: () => {
        inicioToqueGestoRef.current = Date.now();
        return false;
      },
      // Solo toma el gesto después de mantener y empezar a deslizar horizontalmente.
      onMoveShouldSetPanResponderCapture: (_evento, gesto) => {
        const desplazamientoHorizontal = Math.abs(gesto.dx);
        const desplazamientoVertical = Math.abs(gesto.dy);
        const tiempoPresionado = Date.now() - inicioToqueGestoRef.current;

        return (
          tiempoPresionado >= 160 &&
          desplazamientoHorizontal >= 9 &&
          desplazamientoHorizontal > desplazamientoVertical * 1.2
        );
      },
      onPanResponderGrant: (_evento, gesto) => {
        arrastreActivoRef.current = true;
        indicadorX.stopAnimation();
        actualizarIndicadorPorDedo(gesto.moveX);
      },
      onPanResponderMove: (_evento, gesto) => {
        if (!arrastreActivoRef.current) return;
        actualizarIndicadorPorDedo(gesto.moveX);
      },
      onPanResponderRelease: (_evento, gesto) => {
        const objetivo =
          actualizarIndicadorPorDedo(gesto.moveX) ??
          pestanaEnArrastreRef.current;

        arrastreActivoRef.current = false;
        pestanaEnArrastreRef.current = null;
        setPestanaEnArrastre(null);

        if (objetivo) {
          seleccionarPorArrastreRef.current(objetivo);
        } else {
          posicionarIndicadorRef.current(activaActualRef.current);
        }
      },
      onPanResponderTerminate: () => {
        arrastreActivoRef.current = false;
        pestanaEnArrastreRef.current = null;
        setPestanaEnArrastre(null);
        posicionarIndicadorRef.current(activaActualRef.current);
      },
      onPanResponderTerminationRequest: () => false,
    });
  }

  return (
    <View
      ref={barraRef}
      {...panResponderRef.current.panHandlers}
      testID="barra-pestanas"
      onLayout={evento => {
        layoutBarraTourRef.current = evento.nativeEvent.layout;
        barraAnchoRef.current = evento.nativeEvent.layout.width;
        barraRef.current?.measureInWindow(x => {
          barraXEnVentanaRef.current = x;
        });

        if (pestanaObjetivoTour) {
          notificarMedicionTour(pestanaObjetivoTour);
        }
      }}
      style={[
        styles.barra,
        barraAmplia && styles.barraAmplia,
        {
          backgroundColor: 'transparent',
          borderWidth: 1,
          borderColor: '#FFFFFF',
          marginBottom: Math.max(insets.bottom - 14, spacing.sm),
          paddingBottom: 2,
        },
      ]}
    >
    <View pointerEvents="none" style={styles.fondoVidrio}>
      <BlurView
        pointerEvents="none"
        intensity={22}
        tint="light"
        blurTarget={blurTarget}
        blurMethod={Platform.OS === 'android' ? 'dimezisBlurView' : undefined}
        blurReductionFactor={1}
        style={styles.fondoDifuminado}
      />
      <View
        pointerEvents="none"
        style={[
          styles.capaBlanca,
          {
            backgroundColor: desenfoqueDisponible
              ? 'rgba(255,255,255,0.55)'
              : 'rgba(255,255,255,0.97)',
          },
        ]}
      />
    </View>

      <Animated.View
        testID="indicador-pestana"
        pointerEvents="none"
        style={[
          styles.indicadorActivoMovil,
          {
            width: anchoIndicador,
            transform: [{ translateX: indicadorX }],
          },
        ]}
      />

      {pestanas.map(elemento => {
        const esActiva = (pestanaEnArrastre ?? activa) === elemento.id;
        const estaSeleccionada = activa === elemento.id;
        const muestraHalo = haloActivo?.pestana === elemento.id;

        const tieneMensajes =
          elemento.id === 'mensajes' && chatsNoLeidos > 0;

        const tieneReservas =
          (elemento.id === 'reservas' || elemento.id === 'mis-viajes') &&
          reservasPendientes > 0;

        const etiquetaAccesible = tieneMensajes
          ? t('nav.messagesUnread').replace(
              '{count}',
              String(chatsNoLeidos),
            )
          : tieneReservas
            ? `${elemento.etiqueta}, ${t('nav.pendingCount').replace(
                '{count}',
                String(reservasPendientes),
              )}`
            : elemento.etiqueta;

        return (
          <Pressable
            key={elemento.id}
            onLayout={evento => {
              const layout = evento.nativeEvent.layout;

              layoutsPestanasTourRef.current[elemento.id] = layout;
              layoutsPestanasRef.current[elemento.id] = layout;

              if (elemento.id === activa) {
                posicionarIndicador(activa);
              }

              notificarMedicionTour(elemento.id);
            }}
            accessibilityRole="tab"
            accessibilityLabel={etiquetaAccesible}
            accessibilityState={{ selected: estaSeleccionada }}
            accessibilityHint={
              estaSeleccionada
                ? t('nav.activeTabHint')
                : t('nav.changeTabHint')
            }
            hitSlop={8}
            onPress={() => seleccionar(elemento.id)}
            style={({ pressed }) => [
              styles.pestana,
              pressed && styles.pestanaPresionada,
            ]}
          >
            <View
              testID={`burbuja-pestana-${elemento.id}`}
              style={styles.burbuja}
            >
              {/* Halo radial centrado detrás del icono. */}
              {muestraHalo && haloActivo ? (
                <Animated.View
                  pointerEvents="none"
                  testID={`halo-pestana-${elemento.id}`}
                  style={[
                    styles.haloAnimado,
                    {
                      opacity: haloActivo.progreso.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.55, 0],
                      }),
                      transform: [
                        {
                          scale: haloActivo.progreso.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0.4, 2.2],
                          }),
                        },
                      ],
                    },
                  ]}
                >
                  <Svg
                    width={38}
                    height={38}
                    viewBox="0 0 38 38"
                  >
                    <Defs>
                      <RadialGradient
                        id={`halo-gradiente-${elemento.id}`}
                        cx="50%"
                        cy="50%"
                        r="50%"
                      >
                        <Stop
                          offset="0%"
                          stopColor={colorHalo}
                          stopOpacity={1}
                        />
                        <Stop
                          offset="70%"
                          stopColor={colorHalo}
                          stopOpacity={0}
                        />
                      </RadialGradient>
                    </Defs>

                    <Circle
                      cx={19}
                      cy={19}
                      r={19}
                      fill={`url(#halo-gradiente-${elemento.id})`}
                    />
                  </Svg>
                </Animated.View>
              ) : null}

              {/* Icono y contador siempre por encima del halo. */}
              <View style={styles.contenidoBurbuja}>
                <Animated.View
                  style={
                    esActiva
                      ? { transform: [{ scale: escalaIconoActivo }] }
                      : undefined
                  }
                >
                  <Icono
                    nombre={elemento.icono}
                    tamano={21}
                    color={
                      esActiva
                        ? colors.primaryAction
                        : colors.textMuted
                    }
                  />
                </Animated.View>

                {tieneMensajes || tieneReservas ? (
                  <View style={styles.contadorChats}>
                    <Text style={styles.contadorChatsTexto}>
                      {elemento.id === 'mensajes'
                        ? chatsNoLeidos > 99
                          ? '99+'
                          : chatsNoLeidos
                        : reservasPendientes > 99
                          ? '99+'
                          : reservasPendientes}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>

            <View
              testID={`etiqueta-pestana-${elemento.id}`}
              style={styles.contenedorEtiqueta}
            >
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.82}
                style={[
                  styles.texto,
                  esActiva && styles.textoActivo,
                ]}
              >
                {elemento.etiqueta}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  fondoVidrio: {
    ...StyleSheet.absoluteFill,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },


  barra: {
    position: 'relative',
    zIndex: 30,
    elevation: 8,
    overflow: 'visible',
    flexDirection: 'row',
    backgroundColor: colors.surface,
    marginHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 0,
    borderColor: 'transparent',
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.xs,
    shadowColor: '#000000',
    shadowOpacity: 0.08,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 3 },
  },

  barraAmplia: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
    marginHorizontal: 0,
  },

  pestana: {
    flex: 1,
    minWidth: 0,
    minHeight: 60,
    paddingHorizontal: 2,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'visible',
    zIndex: 1,
    borderRadius: radius.pill,
  },

  pestanaPresionada: {
    opacity: 0.86,
    transform: [{ scale: 0.975 }],
  },

  indicadorActivoMovil: {
    position: 'absolute',
    left: 0,
    top: 5,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    zIndex: 0,
  },

  burbuja: {
    width: 48,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'visible',
  },

  haloAnimado: {
    position: 'absolute',
    width: 38,
    height: 38,
    left: 5,
    top: -1,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 0,
  },

  contenidoBurbuja: {
    width: 48,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    zIndex: 2,
  },

  contadorChats: {
    position: 'absolute',
    top: -1,
    right: 1,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryAction,
    borderWidth: 1.5,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },

  contadorChatsTexto: {
    color: colors.onPrimary,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    textAlign: 'center',
  },

  contenedorEtiqueta: {
    width: '100%',
    minHeight: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 0,
    position: 'relative',
    zIndex: 2,
  },

  texto: {
    width: '100%',
    maxWidth: '100%',
    fontSize: 11,
    lineHeight: 15,
    color: colors.textMuted,
    fontWeight: '500',
    textAlign: 'center',
    flexShrink: 1,
  },

  textoActivo: {
    color: colors.primaryDark,
    fontWeight: '800',
  },
  fondoDifuminado: {
    ...StyleSheet.absoluteFill,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },

  capaBlanca: {
    ...StyleSheet.absoluteFill,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
});