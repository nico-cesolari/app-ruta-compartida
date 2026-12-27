// Archivo: mobile/src/presentation/navigation/BarraPestanas.tsx
/**
 * Barra inferior de navegación.
 * La ruta activa es la única fuente de verdad para selección e indicador.
 * Las tres capas visuales son hermanas: fondo, píldora transitoria y contenido.
 */
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { BlurView } from 'expo-blur';
import {
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type LayoutRectangle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Mask, Path, Rect } from 'react-native-svg';
import Animated, {
  cancelAnimation,
  interpolateColor,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useIdioma } from '../context/IdiomaContext';
import { usePreferenciaMovimientoReducido } from '../hooks/usePreferenciaMovimientoReducido';

export type TabId = 'home' | 'reservas' | 'mis-viajes' | 'mensajes' | 'perfil';

interface Props {
  /** Destino real de navegación. Nunca se replica en un estado local. */
  activa: TabId;
  esConductor: boolean;
  onCambiar: (id: TabId) => void;
  chatsNoLeidos?: number;
  reservasPendientes?: number;
  onVolverArriba?: (id: TabId) => void;
  pestanaObjetivoTour?: TabId | null;
  onMedirPestanaTour?: (id: TabId, rectangulo: LayoutRectangle) => void;
  blurTarget?: React.RefObject<React.ComponentRef<typeof View> | null>;
  /** Se conserva por compatibilidad con el navegador; no escala el contenido. */
  compacta?: boolean;
}

type TipoIcono = 'pin' | 'ticket' | 'navegacion' | 'globo' | 'persona';

type ElementoMenu = {
  id: TabId;
  etiqueta: string;
  icono: TipoIcono;
};

const COLOR_ACTIVO = '#A65A24';
const COLOR_INACTIVO = '#6B6B76';
const COLOR_PILDORA = '#F7EADF';
const ANCHO_BARRA_MAXIMO = 680;
const ALTO_BARRA = 68;
const ALTO_PILDORA = ALTO_BARRA - 8;
const RADIO_BARRA = 36;
const PADDING_INTERNO = 4;
const CANTIDAD_PESTANAS = 4;
const RESORTE = { stiffness: 380, damping: 30, mass: 0.8 } as const;

/** Geometría de reposo derivada del ancho y del índice real de la ruta. */
export function calcularGeometriaPildora(anchoBarra: number, indice: number) {
  const anchoInterior = Math.max(0, anchoBarra - PADDING_INTERNO * 2);
  const anchoColumna = anchoInterior / CANTIDAD_PESTANAS;
  const ancho = Math.max(0, anchoColumna - 8);
  const centro = PADDING_INTERNO + anchoColumna * (indice + 0.5);

  return {
    anchoColumna,
    ancho,
    centro,
    izquierda: centro - ancho / 2,
    derecha: centro + ancho / 2,
  };
}

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedText = Animated.Text;
const AnimatedBlurView = Animated.createAnimatedComponent(BlurView);

/** Un único SVG por pestaña: el estado cambia el relleno y el color, no la silueta. */
function IconoPestana({
  tipo,
  activo,
  testID,
}: {
  tipo: TipoIcono;
  activo: boolean;
  testID: string;
}) {
  const progreso = useSharedValue(activo ? 1 : 0);
  const idSvg = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const mascaraPin = `rc-pin-${idSvg}`;
  const mascaraTicket = `rc-ticket-${idSvg}`;

  useEffect(() => {
    progreso.value = withTiming(activo ? 1 : 0, { duration: 150 });
  }, [activo, progreso]);

  const propsAnimadas = useAnimatedProps(() => ({
    stroke: interpolateColor(
      progreso.value,
      [0, 1],
      [COLOR_INACTIVO, COLOR_ACTIVO],
    ),
    fillOpacity: progreso.value,
  }));

  const propsDetalle = useAnimatedProps(() => ({
    stroke: interpolateColor(
      progreso.value,
      [0, 1],
      [COLOR_INACTIVO, COLOR_ACTIVO],
    ),
  }));

  return (
    <Svg
      testID={testID}
      width={24}
      height={24}
      viewBox="0 0 24 24"
      fill="none"
      accessible={false}
    >
      {tipo === 'pin' ? (
        <>
          <Defs>
            <Mask
              id={mascaraPin}
              x="0"
              y="0"
              width="24"
              height="24"
              maskUnits="userSpaceOnUse"
            >
              <Rect x="0" y="0" width="24" height="24" fill="#FFFFFF" />
              <Circle cx="12" cy="10" r="3" fill="#000000" />
            </Mask>
          </Defs>
          <AnimatedPath
            testID={`${testID}-silueta`}
            d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0Z"
            fill={COLOR_ACTIVO}
            mask={activo ? `url(#${mascaraPin})` : undefined}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            animatedProps={propsAnimadas}
          />
          {!activo ? (
            <AnimatedCircle
              testID={`${testID}-detalle`}
              cx="12"
              cy="10"
              r="3"
              fill="none"
              strokeWidth={2}
              animatedProps={propsDetalle}
            />
          ) : null}
        </>
      ) : null}

      {tipo === 'ticket' ? (
        <>
          <Defs>
            <Mask
              id={mascaraTicket}
              x="0"
              y="0"
              width="24"
              height="24"
              maskUnits="userSpaceOnUse"
            >
              <Rect x="0" y="0" width="24" height="24" fill="#FFFFFF" />
              <Path
                d="M13 5v2M13 11v2M13 17v2"
                fill="none"
                stroke="#000000"
                strokeWidth={2.2}
                strokeLinecap="round"
              />
            </Mask>
          </Defs>
          <AnimatedPath
            testID={`${testID}-silueta`}
            d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"
            fill={COLOR_ACTIVO}
            mask={activo ? `url(#${mascaraTicket})` : undefined}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            animatedProps={propsAnimadas}
          />
          {!activo ? (
            <AnimatedPath
              testID={`${testID}-detalle`}
              d="M13 5v2M13 11v2M13 17v2"
              fill="none"
              strokeWidth={2}
              strokeLinecap="round"
              animatedProps={propsDetalle}
            />
          ) : null}
        </>
      ) : null}

      {tipo === 'globo' ? (
        <AnimatedPath
          testID={`${testID}-silueta`}
          d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"
          fill={COLOR_ACTIVO}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          animatedProps={propsAnimadas}
        />
      ) : null}

      {tipo === 'persona' ? (
        <>
          <AnimatedPath
            testID={`${testID}-silueta`}
            d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"
            fill={COLOR_ACTIVO}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            animatedProps={propsAnimadas}
          />
          <AnimatedCircle
            testID={`${testID}-cabeza`}
            cx="12"
            cy="7"
            r="4"
            fill={COLOR_ACTIVO}
            strokeWidth={2}
            animatedProps={propsAnimadas}
          />
        </>
      ) : null}

      {tipo === 'navegacion' ? (
        <>
          <AnimatedPath
            testID={`${testID}-silueta`}
            d="M20.5 3.5 13.7 20.4l-2.6-7.5-7.6-2.6 17-6.8Z"
            fill={COLOR_ACTIVO}
            fillRule="evenodd"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            animatedProps={propsAnimadas}
          />
          <AnimatedPath
            d="M13.7 20.4 11.1 12.9 20.5 3.5"
            fill="none"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            animatedProps={propsDetalle}
          />
        </>
      ) : null}
    </Svg>
  );
}

function EtiquetaPestana({
  texto,
  activa,
  testID,
}: {
  texto: string;
  activa: boolean;
  testID: string;
}) {
  const progreso = useSharedValue(activa ? 1 : 0);

  useEffect(() => {
    progreso.value = withTiming(activa ? 1 : 0, { duration: 150 });
  }, [activa, progreso]);

  const estiloColor = useAnimatedStyle(() => ({
    color: interpolateColor(
      progreso.value,
      [0, 1],
      [COLOR_INACTIVO, COLOR_ACTIVO],
    ),
  }));

  return (
    <AnimatedText
      testID={testID}
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.82}
      style={[
        styles.texto,
        activa && styles.textoActivo,
        estiloColor,
      ]}
    >
      {texto}
    </AnimatedText>
  );
}

/** Presenta los cuatro destinos existentes sin modificar la navegación del navegador. */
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
  compacta = false,
}: Props) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { t } = useIdioma();
  const reducirMovimiento = usePreferenciaMovimientoReducido();

  // La segunda pestaña conserva el destino contextual actual del rol.
  const pestanas = useMemo<ElementoMenu[]>(() => esConductor
    ? [
        { id: 'home', etiqueta: t('nav.trips'), icono: 'pin' },
        { id: 'mis-viajes', etiqueta: t('nav.myTrips'), icono: 'navegacion' },
        { id: 'mensajes', etiqueta: t('nav.messages'), icono: 'globo' },
        { id: 'perfil', etiqueta: t('nav.profile'), icono: 'persona' },
      ]
    : [
        { id: 'home', etiqueta: t('nav.trips'), icono: 'pin' },
        { id: 'reservas', etiqueta: t('nav.reservations'), icono: 'ticket' },
        { id: 'mensajes', etiqueta: t('nav.messages'), icono: 'globo' },
        { id: 'perfil', etiqueta: t('nav.profile'), icono: 'persona' },
      ], [esConductor, t]);

  const anchoBarra = Math.max(0, Math.min(width - 28, ANCHO_BARRA_MAXIMO));
  const [anchoMedido, setAnchoMedido] = useState(0);
  const indiceActivo = pestanas.findIndex(elemento => elemento.id === activa);
  const geometriaActiva = calcularGeometriaPildora(anchoMedido, indiceActivo);
  const { anchoColumna, ancho: anchoReposo, centro: centroActivo } = geometriaActiva;
  const [indiceBajoDedo, setIndiceBajoDedo] = useState<number | null>(null);
  const barraRef = useRef<View | null>(null);
  const barraXEnVentanaRef = useRef(0);
  const anchoBarraMedidaRef = useRef(0);
  const gestoActivoRef = useRef(false);
  const indiceActivoRef = useRef(indiceActivo);
  const centroActivoRef = useRef(centroActivo);
  const anchoReposoRef = useRef(anchoReposo);
  const pestanasRef = useRef(pestanas);
  const onCambiarRef = useRef(onCambiar);
  indiceActivoRef.current = indiceActivo;
  centroActivoRef.current = centroActivo;
  anchoReposoRef.current = anchoReposo;
  pestanasRef.current = pestanas;
  onCambiarRef.current = onCambiar;

  // Valores animables de geometría, nunca una segunda selección de pestaña.
  const centroPildora = useSharedValue(0);
  const anchoPildora = useSharedValue(0);
  const opacidadPildora = useSharedValue(0);
  const escalaFondo = useSharedValue(1);
  const pildoraInicializadaRef = useRef(false);
  const rutaAnteriorRef = useRef<TabId>(activa);
  const anchoAnteriorRef = useRef(0);

  // La ruta activa determina el centro. Los shared values solo representan el
  // movimiento en curso, de modo que una nueva ruta continúa desde la posición actual.
  useEffect(() => {
    if (gestoActivoRef.current) return;
    if (anchoMedido <= 0 || indiceActivo < 0 || anchoReposo <= 0) return;

    const centroObjetivo = centroActivo;
    const rutaCambio = rutaAnteriorRef.current !== activa;
    const anchoCambio = anchoAnteriorRef.current !== anchoMedido;
    const primeraMedicion = !pildoraInicializadaRef.current;

    if (primeraMedicion) {
      centroPildora.value = centroObjetivo;
      anchoPildora.value = anchoReposo;
      opacidadPildora.value = 0;
      pildoraInicializadaRef.current = true;
      rutaAnteriorRef.current = activa;
      anchoAnteriorRef.current = anchoMedido;
      return;
    }

    if (!rutaCambio) {
      if (anchoCambio) {
        cancelAnimation(centroPildora);
        cancelAnimation(anchoPildora);
        centroPildora.value = withTiming(centroObjetivo, { duration: 120 });
        anchoPildora.value = withTiming(anchoReposo, { duration: 120 });
      }
      anchoAnteriorRef.current = anchoMedido;
      return;
    }

    const rutaAnterior = rutaAnteriorRef.current;
    rutaAnteriorRef.current = activa;
    anchoAnteriorRef.current = anchoMedido;

    cancelAnimation(centroPildora);
    cancelAnimation(anchoPildora);
    cancelAnimation(opacidadPildora);
    cancelAnimation(escalaFondo);

    // Si la pantalla rotó al mismo tiempo que cambió la ruta, adapta primero
    // el punto de partida a las nuevas cuatro columnas.
    if (anchoCambio) {
      const indiceAnterior = pestanas.findIndex(elemento => elemento.id === rutaAnterior);
      if (indiceAnterior >= 0) {
        centroPildora.value = PADDING_INTERNO + anchoColumna * (indiceAnterior + 0.5);
      }
      anchoPildora.value = anchoReposo;
    }

    if (reducirMovimiento !== false) {
      centroPildora.value = withTiming(centroObjetivo, { duration: 150 });
      anchoPildora.value = withTiming(anchoReposo, { duration: 150 });
      opacidadPildora.value = withTiming(0, { duration: 150 });
      escalaFondo.value = 1;
      return;
    }

    // 0–100 ms: aparece translúcida sobre el punto anterior y crece apenas.
    opacidadPildora.value = withTiming(0.78, { duration: 100 });
    anchoPildora.value = withSequence(
      withTiming(anchoReposo * 1.08, { duration: 100 }),
      withSpring(anchoReposo * 1.3, RESORTE),
    );
    escalaFondo.value = withTiming(1.03, { duration: 100 });

    // 100–350 ms: se desplaza al destino real con resorte. Al terminar,
    // recupera el ancho normal y programa el desvanecimiento de reposo.
    centroPildora.value = withDelay(
      100,
      withSpring(centroObjetivo, RESORTE, terminado => {
        if (!terminado) return;
        anchoPildora.value = withSpring(anchoReposo, RESORTE);
        opacidadPildora.value = withDelay(
          400,
          withTiming(0, { duration: 200 }),
        );
        escalaFondo.value = withSpring(1, RESORTE);
      }),
    );
  }, [
    activa,
    indiceActivo,
    anchoMedido,
    anchoColumna,
    anchoReposo,
    centroActivo,
    reducirMovimiento,
    centroPildora,
    anchoPildora,
    opacidadPildora,
    escalaFondo,
    pestanas,
  ]);

  const estiloFondoAnimado = useAnimatedStyle(() => ({
    transform: [{ scale: escalaFondo.value }],
  }));

  const estiloPildoraAnimada = useAnimatedStyle(() => ({
    width: anchoPildora.value,
    opacity: opacidadPildora.value,
    transform: [{ translateX: centroPildora.value - anchoPildora.value / 2 }],
  }));

  const ultimoToquePestanaRef = useRef<{ id: TabId; momento: number } | null>(null);
  const seguirDedoRef = useRef<(xVentana: number, velocidadX?: number) => number | null>(() => null);
  const finalizarGestoRef = useRef<(indice: number | null, cancelado: boolean) => void>(() => {});

  const seguirDedo = useCallback((xVentana: number, velocidadX = 0) => {
    const ancho = anchoBarraMedidaRef.current;
    if (ancho <= 0) return null;

    const anchoInterior = ancho - PADDING_INTERNO * 2;
    const columna = anchoInterior / CANTIDAD_PESTANAS;
    const xLocal = Math.max(
      PADDING_INTERNO + columna / 2,
      Math.min(ancho - PADDING_INTERNO - columna / 2, xVentana - barraXEnVentanaRef.current),
    );
    const indice = Math.max(
      0,
      Math.min(CANTIDAD_PESTANAS - 1, Math.floor((xLocal - PADDING_INTERNO) / columna)),
    );
    const estiramientoVelocidad = Math.min(Math.abs(velocidadX) * 0.035, columna * 0.35);

    cancelAnimation(centroPildora);
    cancelAnimation(anchoPildora);
    cancelAnimation(opacidadPildora);
    centroPildora.value = xLocal;
    anchoPildora.value = columna * 1.14 + estiramientoVelocidad;
    opacidadPildora.value = 1;
    setIndiceBajoDedo(indice);
    return indice;
  }, [centroPildora, anchoPildora, opacidadPildora]);
  seguirDedoRef.current = seguirDedo;

  const finalizarGesto = useCallback((indiceRecibido: number | null, cancelado: boolean) => {
    if (!gestoActivoRef.current) return;
    gestoActivoRef.current = false;
    setIndiceBajoDedo(null);

    const indiceDestino = cancelado ? indiceActivoRef.current : indiceRecibido;
    const elementoDestino = indiceDestino === null ? null : pestanasRef.current[indiceDestino];
    const ancho = anchoBarraMedidaRef.current;
    const columna = (ancho - PADDING_INTERNO * 2) / CANTIDAD_PESTANAS;
    const centroDestino = PADDING_INTERNO + columna * ((indiceDestino ?? indiceActivoRef.current) + 0.5);
    const anchoDestino = Math.max(0, columna - 8);

    if (
      !cancelado &&
      elementoDestino &&
      elementoDestino.id !== pestanasRef.current[indiceActivoRef.current]?.id
    ) {
      onCambiarRef.current(elementoDestino.id);
      return;
    }

    cancelAnimation(centroPildora);
    cancelAnimation(anchoPildora);
    cancelAnimation(opacidadPildora);
    cancelAnimation(escalaFondo);
    centroPildora.value = withSpring(centroDestino, RESORTE);
    anchoPildora.value = withSpring(anchoDestino, RESORTE);
    opacidadPildora.value = withDelay(400, withTiming(0, { duration: 200 }));
    escalaFondo.value = withSpring(1, RESORTE);
  }, [centroPildora, anchoPildora, opacidadPildora, escalaFondo]);
  finalizarGestoRef.current = finalizarGesto;

  const panResponderRef = useRef<ReturnType<typeof PanResponder.create> | null>(null);
  if (!panResponderRef.current) {
    panResponderRef.current = PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_evento, gesto) => (
        Math.abs(gesto.dx) >= 8 && Math.abs(gesto.dx) > Math.abs(gesto.dy) * 1.15
      ),
      onPanResponderGrant: (_evento, gesto) => {
        gestoActivoRef.current = true;
        ultimoToquePestanaRef.current = null;
        cancelAnimation(centroPildora);
        cancelAnimation(anchoPildora);
        cancelAnimation(opacidadPildora);
        cancelAnimation(escalaFondo);
        escalaFondo.value = withTiming(1.03, { duration: 100 });
        if (opacidadPildora.value < 0.05) {
          centroPildora.value = centroActivoRef.current;
          anchoPildora.value = anchoReposoRef.current;
        }
        seguirDedoRef.current(gesto.moveX, gesto.vx);
      },
      onPanResponderMove: (_evento, gesto) => {
        if (gestoActivoRef.current) seguirDedoRef.current(gesto.moveX, gesto.vx);
      },
      onPanResponderRelease: (_evento, gesto) => {
        const indice = seguirDedoRef.current(gesto.moveX, gesto.vx);
        finalizarGestoRef.current(indice, false);
      },
      onPanResponderTerminate: () => {
        finalizarGestoRef.current(null, true);
      },
      onPanResponderTerminationRequest: () => false,
    });
  }

  const layoutBarraTourRef = useRef<LayoutRectangle | null>(null);
  const layoutsPestanasTourRef = useRef<Partial<Record<TabId, LayoutRectangle>>>({});
  const notificarMedicionTour = useCallback((id: TabId) => {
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

  useEffect(() => {
    if (!pestanaObjetivoTour) return;
    const frame = requestAnimationFrame(() => notificarMedicionTour(pestanaObjetivoTour));
    return () => cancelAnimationFrame(frame);
  }, [pestanaObjetivoTour, width, height, notificarMedicionTour]);

  useEffect(() => () => {
    cancelAnimation(centroPildora);
    cancelAnimation(anchoPildora);
    cancelAnimation(opacidadPildora);
    cancelAnimation(escalaFondo);
  }, [centroPildora, anchoPildora, opacidadPildora, escalaFondo]);

  const seleccionar = (id: TabId) => {
    const ahora = Date.now();
    const ultimoToque = ultimoToquePestanaRef.current;

    if (activa === id && ultimoToque?.id === id && ahora - ultimoToque.momento <= 420) {
      onVolverArriba?.(id);
      ultimoToquePestanaRef.current = null;
    } else {
      ultimoToquePestanaRef.current = { id, momento: ahora };
    }

    // No se cambia la selección aquí: la píldora espera la ruta que devuelve el navegador.
    onCambiar(id);
  };

  // compacta se mantiene en la API para no tocar NavegadorAplicacion. No se
  // comprime ni escala el contenedor ni el contenido: así el texto sigue nítido.
  void compacta;

  return (
    <View
      ref={barraRef}
      {...panResponderRef.current.panHandlers}
      testID="barra-pestanas"
      onLayout={evento => {
        layoutBarraTourRef.current = evento.nativeEvent.layout;
        anchoBarraMedidaRef.current = evento.nativeEvent.layout.width;
        setAnchoMedido(evento.nativeEvent.layout.width);
        barraRef.current?.measureInWindow(x => {
          barraXEnVentanaRef.current = x;
        });
        if (pestanaObjetivoTour) notificarMedicionTour(pestanaObjetivoTour);
      }}
      style={[
        styles.barra,
        {
          width: anchoBarra,
          marginBottom: Math.max(insets.bottom, 0) + 12,
        },
      ]}
    >
      {/* A. Fondo independiente: único elemento que recibe escala. */}
      <AnimatedBlurView
        testID="barra-pestanas-fondo"
        pointerEvents="none"
        intensity={18}
        tint="light"
        blurTarget={blurTarget}
        blurMethod={Platform.OS === 'android' ? 'dimezisBlurView' : undefined}
        blurReductionFactor={1}
        style={[
          StyleSheet.absoluteFill,
          styles.fondoVidrio,
          {
            backgroundColor: 'rgba(251,249,247,0.65)',
          },
          estiloFondoAnimado,
        ]}
      />

      {/* B. Una única píldora transitoria. Solo anima width y translateX. */}
      <Animated.View
        testID="indicador-pestana"
        pointerEvents="none"
        style={[styles.indicadorActivo, estiloPildoraAnimada]}
      />

      {/* C. El contenido nunca recibe transformaciones ni escalas. */}
      <View
        testID="barra-pestanas-contenido"
        style={[
          StyleSheet.absoluteFill,
          styles.contenidoBarra,
        ]}
      >
        {pestanas.map((elemento, indice) => {
          const esActiva = activa === elemento.id;
          const esActivaVisual = indiceBajoDedo === null
            ? esActiva
            : indiceBajoDedo === indice;
          const tieneMensajes = elemento.id === 'mensajes' && chatsNoLeidos > 0;
          const tieneReservas =
            (elemento.id === 'reservas' || elemento.id === 'mis-viajes') &&
            reservasPendientes > 0;

          const etiquetaAccesible = tieneMensajes
            ? t('nav.messagesUnread').replace('{count}', String(chatsNoLeidos))
            : tieneReservas
              ? elemento.etiqueta + ', ' + t('nav.pendingCount').replace(
                  '{count}',
                  String(reservasPendientes),
                )
              : elemento.etiqueta;

          return (
            <Pressable
              key={elemento.id}
              testID={`pestana-${elemento.id}`}
              onLayout={evento => {
                layoutsPestanasTourRef.current[elemento.id] = evento.nativeEvent.layout;
                notificarMedicionTour(elemento.id);
              }}
              accessibilityRole="tab"
              accessibilityLabel={etiquetaAccesible}
              accessibilityState={{ selected: esActiva }}
              accessibilityHint={esActiva ? t('nav.activeTabHint') : t('nav.changeTabHint')}
              hitSlop={8}
              onPress={() => seleccionar(elemento.id)}
              style={styles.pestana}
            >
              <View style={styles.contenidoPestana}>
                <View
                  testID={`burbuja-pestana-${elemento.id}`}
                  style={styles.burbuja}
                >
                  <IconoPestana
                    tipo={elemento.icono}
                    activo={esActivaVisual}
                    testID={`icono-pestana-${elemento.id}`}
                  />

                  {tieneMensajes || tieneReservas ? (
                    <View style={styles.contadorChats}>
                      <Text style={styles.contadorChatsTexto}>
                        {elemento.id === 'mensajes'
                          ? chatsNoLeidos > 99 ? '99+' : chatsNoLeidos
                          : reservasPendientes > 99 ? '99+' : reservasPendientes}
                      </Text>
                    </View>
                  ) : null}
                </View>

                <View
                  testID={`etiqueta-pestana-${elemento.id}`}
                  style={styles.contenedorEtiqueta}
                >
                  <EtiquetaPestana
                    texto={elemento.etiqueta}
                    activa={esActivaVisual}
                    testID={`texto-pestana-${elemento.id}`}
                  />
                </View>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  barra: {
    position: 'relative',
    alignSelf: 'center',
    height: ALTO_BARRA,
    minHeight: ALTO_BARRA,
    marginHorizontal: 14,
    borderRadius: RADIO_BARRA,
    backgroundColor: 'transparent',
    zIndex: 30,
    elevation: 24,
    overflow: 'visible',
  },
  fondoVidrio: {
    borderRadius: RADIO_BARRA,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.88)',
    shadowColor: '#342318',
    shadowOpacity: 0.15,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  indicadorActivo: {
    position: 'absolute',
    zIndex: 1,
    left: 0,
    top: PADDING_INTERNO,
    height: ALTO_PILDORA,
    borderRadius: ALTO_PILDORA / 2,
    backgroundColor: COLOR_PILDORA,
  },
  contenidoBarra: {
    zIndex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: PADDING_INTERNO,
  },
  pestana: {
    flex: 1,
    minWidth: 0,
    height: ALTO_PILDORA,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    borderRadius: ALTO_PILDORA / 2,
  },
  contenidoPestana: {
    width: '100%',
    height: ALTO_PILDORA,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  burbuja: {
    width: 42,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'visible',
  },
  contadorChats: {
    position: 'absolute',
    top: -6,
    right: -3,
    minWidth: 19,
    height: 19,
    paddingHorizontal: 4,
    borderRadius: 11,
    backgroundColor: COLOR_ACTIVO,
    borderWidth: 1.5,
    borderColor: 'rgba(251,249,247,0.95)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  contadorChatsTexto: {
    color: '#FFFFFF',
    fontSize: 10,
    lineHeight: 13,
    fontWeight: '800',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  contenedorEtiqueta: {
    width: '100%',
    minHeight: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 1,
  },
  texto: {
    width: '100%',
    maxWidth: '100%',
    fontSize: 11.5,
    lineHeight: 14,
    color: COLOR_INACTIVO,
    fontWeight: '500',
    textAlign: 'center',
    flexShrink: 1,
  },
  textoActivo: {
    fontWeight: '800',
  },
});
