// Archivo: mobile/src/presentation/navigation/BarraPestanas.tsx
/**
 * Barra inferior de navegación.
 * La ruta activa es la única fuente de verdad para selección e indicador.
 * Las tres capas visuales son hermanas: fondo, píldora transitoria y contenido.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BlurView } from 'expo-blur';
import {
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
const AnimatedText = Animated.Text;
const AnimatedBlurView = Animated.createAnimatedComponent(BlurView);

/** Un solo SVG por pestaña: el estado cambia el relleno/color, no el dibujo. */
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

  const propsTrazoAnimadas = useAnimatedProps(() => ({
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
        <AnimatedPath
          d="M12 21s-7.25-6.15-7.25-11.2a7.25 7.25 0 1 1 14.5 0C19.25 14.85 12 21 12 21Z M12 13a3.15 3.15 0 1 0 0-6.3A3.15 3.15 0 0 0 12 13Z"
          fill={activo ? COLOR_ACTIVO : 'none'}
          fillRule="evenodd"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          animatedProps={propsAnimadas}
        />
      ) : null}

      {tipo === 'ticket' ? (
        <>
          <Defs>
            <Mask
              id="ticket-cutouts-mask"
              x="0"
              y="0"
              width="24"
              height="24"
              maskUnits="userSpaceOnUse"
            >
              <Rect x="0" y="0" width="24" height="24" fill="#FFFFFF" />
              <Path
                d="M12 7.4v9.2"
                stroke="#000000"
                strokeWidth={2.1}
                strokeDasharray="1.2 2.1"
                strokeLinecap="round"
              />
            </Mask>
          </Defs>
          <AnimatedPath
            d="M5 4.5h14a1.5 1.5 0 0 1 1.5 1.5v3a3 3 0 0 0 0 6v3a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 18v-3a3 3 0 0 0 0-6V6A1.5 1.5 0 0 1 5 4.5Z"
            fill={activo ? COLOR_ACTIVO : 'none'}
            fillRule="evenodd"
            mask={activo ? 'url(#ticket-cutouts-mask)' : undefined}
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
            animatedProps={propsAnimadas}
          />
          {!activo ? (
            <AnimatedPath
              d="M12 7.4v9.2"
              fill="none"
              strokeWidth={1.8}
              strokeDasharray="1.2 2.1"
              strokeLinecap="round"
              animatedProps={propsTrazoAnimadas}
            />
          ) : null}
        </>
      ) : null}

      {tipo === 'navegacion' ? (
        <AnimatedPath
          d="M20.5 3.5 13.7 20.4l-2.6-7.5-7.6-2.6 17-6.8ZM13.7 20.4l-2.6-7.5"
          fill={activo ? COLOR_ACTIVO : 'none'}
          fillRule="evenodd"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          animatedProps={propsAnimadas}
        />
      ) : null}

      {tipo === 'globo' ? (
        <>
          <Defs>
            <Mask
              id="globo-cutouts-mask"
              x="0"
              y="0"
              width="24"
              height="24"
              maskUnits="userSpaceOnUse"
            >
              <Rect x="0" y="0" width="24" height="24" fill="#FFFFFF" />
              <Circle cx="8" cy="11.5" r="1.05" fill="#000000" />
              <Circle cx="12" cy="11.5" r="1.05" fill="#000000" />
              <Circle cx="16" cy="11.5" r="1.05" fill="#000000" />
            </Mask>
          </Defs>
          <AnimatedPath
            d="M20.3 11.4a8.25 8.25 0 0 1-8.25 8.25 8.4 8.4 0 0 1-3.45-.74L4 20l1.22-4.12a8.2 8.2 0 1 1 15.08-4.48Z"
            fill={activo ? COLOR_ACTIVO : 'none'}
            mask={activo ? 'url(#globo-cutouts-mask)' : undefined}
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
            animatedProps={propsAnimadas}
          />
          {!activo ? (
            <AnimatedPath
              d="M8 11.5h.01M12 11.5h.01M16 11.5h.01"
              fill="none"
              strokeWidth={2.2}
              strokeLinecap="round"
              animatedProps={propsTrazoAnimadas}
            />
          ) : null}
        </>
      ) : null}

      {tipo === 'persona' ? (
        <AnimatedPath
          d="M12 12.4a4.1 4.1 0 1 0 0-8.2 4.1 4.1 0 0 0 0 8.2ZM4.3 20.5a7.7 7.7 0 0 1 15.4 0v.2H4.3v-.2Z"
          fill={activo ? COLOR_ACTIVO : 'none'}
          fillRule="evenodd"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          animatedProps={propsAnimadas}
        />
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

  const layoutBarraTourRef = useRef<LayoutRectangle | null>(null);
  const layoutsPestanasTourRef = useRef<Partial<Record<TabId, LayoutRectangle>>>({});
  const ultimoToquePestanaRef = useRef<{ id: TabId; momento: number } | null>(null);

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

  const desenfoqueDisponible = Platform.OS === 'ios' || Boolean(blurTarget);

  return (
    <View
      testID="barra-pestanas"
      onLayout={evento => {
        layoutBarraTourRef.current = evento.nativeEvent.layout;
        setAnchoMedido(evento.nativeEvent.layout.width);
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
        intensity={30}
        tint="light"
        blurTarget={blurTarget}
        blurMethod={Platform.OS === 'android' ? 'dimezisBlurView' : undefined}
        blurReductionFactor={1}
        style={[
          StyleSheet.absoluteFill,
          styles.fondoVidrio,
          {
            backgroundColor: desenfoqueDisponible
              ? 'rgba(251,249,247,0.8)'
              : 'rgba(251,249,247,0.96)',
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
        {pestanas.map(elemento => {
          const esActiva = activa === elemento.id;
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
                    activo={esActiva}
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
                    activa={esActiva}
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
