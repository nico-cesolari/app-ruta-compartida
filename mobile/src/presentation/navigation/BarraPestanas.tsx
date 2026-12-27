// Archivo: mobile/src/presentation/navigation/BarraPestanas.tsx
/** Barra inferior Liquid Glass con selección continua, arrastre y accesibilidad. */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BlurView } from 'expo-blur';
import FontAwesome from '@expo/vector-icons/FontAwesome';
import {
  Animated,
  Platform,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type LayoutRectangle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
  pestanaObjetivoTour?: TabId | null;
  onMedirPestanaTour?: (id: TabId, rectangulo: LayoutRectangle) => void;
  blurTarget?: React.RefObject<React.ComponentRef<typeof View> | null>;
  compacta?: boolean;
}

type ElementoMenu = {
  id: TabId;
  etiqueta: string;
  icono: NombreIcono;
};

type IconoSolido = React.ComponentProps<typeof FontAwesome>['name'];

const ICONOS_SOLIDOS: Record<TabId, IconoSolido> = {
  home: 'map-marker',
  reservas: 'ticket',
  'mis-viajes': 'location-arrow',
  mensajes: 'comment',
  perfil: 'user',
};

const COLOR_ACTIVO = '#A65A24';
const COLOR_INACTIVO = '#6B6B76';
const COLOR_PILDORA = '#F7EADF';
const RESORTE = { stiffness: 380, damping: 30, mass: 0.8, useNativeDriver: true } as const;

/** Presenta los cuatro accesos de navegación y conserva el destino contextual por rol. */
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
  const reducirMovimientoRef = useRef(reducirMovimiento);
  reducirMovimientoRef.current = reducirMovimiento;

  const desenfoqueDisponible =
    Platform.OS === 'ios' ||
    (Platform.OS === 'android' && Boolean(blurTarget));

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

  const layoutBarraTourRef = useRef<LayoutRectangle | null>(null);
  const layoutsPestanasTourRef = useRef<Partial<Record<TabId, LayoutRectangle>>>({});
  const layoutsPestanasRef = useRef<Partial<Record<TabId, LayoutRectangle>>>({});
  const barraRef = useRef<React.ComponentRef<typeof Animated.View> | null>(null);
  const barraXEnVentanaRef = useRef(0);
  const barraAnchoRef = useRef(0);
  const inicioToqueGestoRef = useRef(0);
  const arrastreActivoRef = useRef(false);
  const pestanaEnArrastreRef = useRef<TabId | null>(null);
  const ultimaPosicionIndicadorRef = useRef(0);
  const indicadorInicializadoRef = useRef(false);
  const activaActualRef = useRef(activa);
  activaActualRef.current = activa;
  const pestanaActivaAnteriorRef = useRef(activa);
  const pestanasActualesRef = useRef(pestanas);
  pestanasActualesRef.current = pestanas;
  const ultimoToquePestanaRef = useRef<{ id: TabId; momento: number } | null>(null);

  const indicadorX = useRef(new Animated.Value(0)).current;
  const indicadorEscalaX = useRef(new Animated.Value(1)).current;
  const indicadorEscalaY = useRef(new Animated.Value(1)).current;
  const indicadorOpacidad = useRef(new Animated.Value(1)).current;
  const indicadorDesplazamiento = useRef(new Animated.Value(0)).current;
  const escalaBarra = useRef(new Animated.Value(1)).current;
  const escalaCompactaY = useRef(new Animated.Value(1)).current;
  const desplazamientoCompactoY = useRef(new Animated.Value(0)).current;
  const escalasPestanasRef = useRef<Record<TabId, Animated.Value>>({
    home: new Animated.Value(1),
    reservas: new Animated.Value(1),
    'mis-viajes': new Animated.Value(1),
    mensajes: new Animated.Value(1),
    perfil: new Animated.Value(1),
  });
  const [anchoIndicador, setAnchoIndicador] = useState(72);
  const [pestanaEnArrastre, setPestanaEnArrastre] = useState<TabId | null>(null);

  const barraAmplia = width >= 700;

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

  const animarEscalaPestana = useCallback((id: TabId) => {
    const escalas = escalasPestanasRef.current;
    (Object.keys(escalas) as TabId[]).forEach(clave => {
      const valor = escalas[clave];
      valor.stopAnimation();
      if (reducirMovimiento !== false) {
        valor.setValue(1);
        return;
      }
      Animated.spring(valor, {
        toValue: clave === id ? 1.08 : 1,
        ...RESORTE,
      }).start();
    });
  }, [reducirMovimiento]);

  const posicionarIndicador = useCallback((id: TabId) => {
    const layout = layoutsPestanasRef.current[id];
    if (!layout || layout.width <= 0) return;

    const ancho = Math.max(44, layout.width - 8);
    const destinoX = layout.x + (layout.width - ancho) / 2;
    setAnchoIndicador(ancho);

    if (!indicadorInicializadoRef.current) {
      indicadorX.setValue(destinoX);
      indicadorEscalaX.setValue(1);
      indicadorEscalaY.setValue(1);
      indicadorDesplazamiento.setValue(0);
      indicadorOpacidad.setValue(1);
      ultimaPosicionIndicadorRef.current = destinoX;
      indicadorInicializadoRef.current = true;
      return;
    }

    if (reducirMovimiento !== false) {
      indicadorX.setValue(destinoX);
      indicadorEscalaX.setValue(1);
      indicadorEscalaY.setValue(1);
      indicadorDesplazamiento.setValue(0);
      indicadorOpacidad.setValue(0.72);
      ultimaPosicionIndicadorRef.current = destinoX;
      Animated.timing(indicadorOpacidad, {
        toValue: 1,
        duration: 150,
        useNativeDriver: true,
      }).start();
      return;
    }

    const direccion = destinoX >= ultimaPosicionIndicadorRef.current ? 1 : -1;
    ultimaPosicionIndicadorRef.current = destinoX;
    indicadorX.stopAnimation();
    indicadorEscalaX.stopAnimation();
    indicadorDesplazamiento.stopAnimation();
    indicadorOpacidad.stopAnimation();

    Animated.parallel([
      Animated.spring(indicadorX, { toValue: destinoX, ...RESORTE }),
      Animated.sequence([
        Animated.timing(indicadorEscalaX, {
          toValue: 1.3,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.spring(indicadorEscalaX, { toValue: 1, ...RESORTE }),
      ]),
      Animated.sequence([
        Animated.timing(indicadorDesplazamiento, {
          toValue: direccion * ancho * 0.12,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.spring(indicadorDesplazamiento, { toValue: 0, ...RESORTE }),
      ]),
      Animated.sequence([
        Animated.timing(indicadorEscalaY, {
          toValue: 1.06,
          duration: 95,
          useNativeDriver: true,
        }),
        Animated.spring(indicadorEscalaY, { toValue: 1, ...RESORTE }),
      ]),
      Animated.sequence([
        Animated.timing(indicadorOpacidad, {
          toValue: 0.86,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.spring(indicadorOpacidad, { toValue: 1, ...RESORTE }),
      ]),
    ]).start();
  }, [
    reducirMovimiento,
    indicadorX,
    indicadorEscalaX,
    indicadorEscalaY,
    indicadorDesplazamiento,
    indicadorOpacidad,
  ]);

  const animarPulsoBarra = useCallback(() => {
    escalaBarra.stopAnimation();
    indicadorEscalaY.stopAnimation();
    indicadorOpacidad.stopAnimation();

    if (reducirMovimiento !== false) {
      indicadorOpacidad.setValue(0.76);
      Animated.timing(indicadorOpacidad, {
        toValue: 1,
        duration: 150,
        useNativeDriver: true,
      }).start();
      return;
    }

    Animated.sequence([
      Animated.timing(escalaBarra, {
        toValue: 1.03,
        duration: 95,
        useNativeDriver: true,
      }),
      Animated.spring(escalaBarra, { toValue: 1, ...RESORTE }),
    ]).start();

    Animated.sequence([
      Animated.timing(indicadorEscalaY, {
        toValue: 1.1,
        duration: 95,
        useNativeDriver: true,
      }),
      Animated.spring(indicadorEscalaY, { toValue: 1, ...RESORTE }),
    ]).start();
  }, [reducirMovimiento, escalaBarra, indicadorEscalaY, indicadorOpacidad]);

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

    const ancho = Math.max(44, layoutObjetivo.width - 8);
    setAnchoIndicador(ancho);
    const destinoX = Math.max(4, Math.min(xLocal - ancho / 2, anchoBarra - ancho - 4));
    indicadorX.setValue(destinoX);
    indicadorEscalaX.setValue(reducirMovimientoRef.current === false ? 1.12 : 1);
    indicadorDesplazamiento.setValue(0);
    ultimaPosicionIndicadorRef.current = destinoX;

    if (pestanaEnArrastreRef.current !== objetivo.id) {
      const anterior = pestanaEnArrastreRef.current;
      pestanaEnArrastreRef.current = objetivo.id;
      setPestanaEnArrastre(objetivo.id);
      if (anterior) escalasPestanasRef.current[anterior].setValue(1);
      if (reducirMovimientoRef.current === false) {
        Animated.spring(escalasPestanasRef.current[objetivo.id], {
          toValue: 1.08,
          ...RESORTE,
        }).start();
      } else {
        escalasPestanasRef.current[objetivo.id].setValue(1);
      }
    }
    return objetivo.id;
  };

  useEffect(() => {
    if (!pestanaObjetivoTour) return;
    const frame = requestAnimationFrame(() => notificarMedicionTour(pestanaObjetivoTour));
    return () => cancelAnimationFrame(frame);
  }, [pestanaObjetivoTour, width, height, notificarMedicionTour]);

  useEffect(() => {
    const cambio = pestanaActivaAnteriorRef.current !== activa;
    pestanaActivaAnteriorRef.current = activa;
    activaActualRef.current = activa;
    posicionarIndicador(activa);
    animarEscalaPestana(activa);
    if (cambio) animarPulsoBarra();
  }, [activa, posicionarIndicador, animarEscalaPestana, animarPulsoBarra]);

  useEffect(() => {
    if (reducirMovimiento !== false) {
      escalaCompactaY.setValue(compacta ? 0.91 : 1);
      desplazamientoCompactoY.setValue(compacta ? 3 : 0);
      return;
    }
    Animated.parallel([
      Animated.spring(escalaCompactaY, {
        toValue: compacta ? 0.91 : 1,
        ...RESORTE,
      }),
      Animated.spring(desplazamientoCompactoY, {
        toValue: compacta ? 3 : 0,
        ...RESORTE,
      }),
    ]).start();
  }, [compacta, reducirMovimiento, escalaCompactaY, desplazamientoCompactoY]);

  useEffect(() => () => {
    indicadorX.stopAnimation();
    indicadorEscalaX.stopAnimation();
    indicadorEscalaY.stopAnimation();
    indicadorOpacidad.stopAnimation();
    indicadorDesplazamiento.stopAnimation();
    escalaBarra.stopAnimation();
    escalaCompactaY.stopAnimation();
    desplazamientoCompactoY.stopAnimation();
    (Object.values(escalasPestanasRef.current) as Animated.Value[]).forEach(valor => valor.stopAnimation());
  }, [
    indicadorX,
    indicadorEscalaX,
    indicadorEscalaY,
    indicadorOpacidad,
    indicadorDesplazamiento,
    escalaBarra,
    escalaCompactaY,
    desplazamientoCompactoY,
  ]);

  const seleccionar = (id: TabId) => {
    const ahora = Date.now();
    const ultimo = ultimoToquePestanaRef.current;

    if (activa === id && ultimo?.id === id && ahora - ultimo.momento <= 420) {
      animarPulsoBarra();
      onVolverArriba?.(id);
      ultimoToquePestanaRef.current = null;
    } else {
      ultimoToquePestanaRef.current = { id, momento: ahora };
    }
    onCambiar(id);
  };

  const seleccionarPorArrastre = (id: TabId) => {
    ultimoToquePestanaRef.current = null;
    pestanaEnArrastreRef.current = null;
    setPestanaEnArrastre(null);
    if (id !== activaActualRef.current) {
      onCambiar(id);
    } else {
      posicionarIndicador(id);
    }
  };

  const seleccionarPorArrastreRef = useRef(seleccionarPorArrastre);
  seleccionarPorArrastreRef.current = seleccionarPorArrastre;
  const posicionarIndicadorRef = useRef(posicionarIndicador);
  posicionarIndicadorRef.current = posicionarIndicador;

  const panResponderRef = useRef<ReturnType<typeof PanResponder.create> | null>(null);
  if (!panResponderRef.current) {
    panResponderRef.current = PanResponder.create({
      onStartShouldSetPanResponderCapture: () => {
        inicioToqueGestoRef.current = Date.now();
        return false;
      },
      onMoveShouldSetPanResponderCapture: (_evento, gesto) => {
        const horizontal = Math.abs(gesto.dx);
        const vertical = Math.abs(gesto.dy);
        return (
          Date.now() - inicioToqueGestoRef.current >= 130 &&
          horizontal >= 8 &&
          horizontal > vertical * 1.15
        );
      },
      onPanResponderGrant: (_evento, gesto) => {
        arrastreActivoRef.current = true;
        indicadorX.stopAnimation();
        indicadorEscalaX.stopAnimation();
        indicadorDesplazamiento.stopAnimation();
        pestanaEnArrastreRef.current = activaActualRef.current;
        setPestanaEnArrastre(activaActualRef.current);
        actualizarIndicadorPorDedo(gesto.moveX);
      },
      onPanResponderMove: (_evento, gesto) => {
        if (arrastreActivoRef.current) actualizarIndicadorPorDedo(gesto.moveX);
      },
      onPanResponderRelease: (_evento, gesto) => {
        const objetivo =
          actualizarIndicadorPorDedo(gesto.moveX) ??
          pestanaEnArrastreRef.current;
        arrastreActivoRef.current = false;
        if (objetivo) {
          seleccionarPorArrastreRef.current(objetivo);
        } else {
          pestanaEnArrastreRef.current = null;
          setPestanaEnArrastre(null);
          posicionarIndicadorRef.current(activaActualRef.current);
        }
      },
      onPanResponderTerminate: () => {
        arrastreActivoRef.current = false;
        pestanaEnArrastreRef.current = null;
        setPestanaEnArrastre(null);
        posicionarIndicadorRef.current(activaActualRef.current);
        (Object.values(escalasPestanasRef.current) as Animated.Value[]).forEach(valor => valor.setValue(1));
      },
      onPanResponderTerminationRequest: () => false,
    });
  }

  return (
    <Animated.View
      ref={barraRef}
      {...panResponderRef.current.panHandlers}
      testID="barra-pestanas"
      onLayout={evento => {
        layoutBarraTourRef.current = evento.nativeEvent.layout;
        barraAnchoRef.current = evento.nativeEvent.layout.width;
        barraRef.current?.measureInWindow(x => {
          barraXEnVentanaRef.current = x;
        });
        if (pestanaObjetivoTour) notificarMedicionTour(pestanaObjetivoTour);
      }}
      style={[
        styles.barra,
        barraAmplia && styles.barraAmplia,
        {
          width: Math.max(0, Math.min(width - 28, barraAmplia ? 680 : width - 28)),
          marginBottom: Math.max(insets.bottom, 0) + 12,
          transform: [
            { scale: escalaBarra },
            { scaleY: escalaCompactaY },
            { translateY: desplazamientoCompactoY },
          ],
        },
      ]}
    >
      <View pointerEvents="none" testID="barra-pestanas-fondo" style={styles.fondoVidrio}>
        <BlurView
          pointerEvents="none"
          intensity={30}
          tint="light"
          blurTarget={blurTarget}
          blurMethod={Platform.OS === 'android' ? 'dimezisBlurView' : undefined}
          blurReductionFactor={1}
          style={StyleSheet.absoluteFill}
        />
        <View
          pointerEvents="none"
          testID="barra-pestanas-tinte"
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: desenfoqueDisponible
                ? 'rgba(251,249,247,0.75)'
                : 'rgba(251,249,247,0.96)',
            },
          ]}
        />
        <View pointerEvents="none" style={styles.brilloSuperior} />
      </View>

      <Animated.View
        testID="indicador-pestana"
        pointerEvents="none"
        style={[
          styles.indicadorActivo,
          {
            width: anchoIndicador,
            opacity: indicadorOpacidad,
            transform: [
              { translateX: indicadorX },
              { translateX: indicadorDesplazamiento },
              { scaleX: indicadorEscalaX },
              { scaleY: indicadorEscalaY },
            ],
          },
        ]}
      >
        <View pointerEvents="none" style={styles.brilloIndicador} />
      </Animated.View>

      {pestanas.map(elemento => {
        const esActiva = (pestanaEnArrastre ?? activa) === elemento.id;
        const estaSeleccionada = activa === elemento.id;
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
            onLayout={evento => {
              const layout = evento.nativeEvent.layout;
              layoutsPestanasTourRef.current[elemento.id] = layout;
              layoutsPestanasRef.current[elemento.id] = layout;
              if (elemento.id === activa) posicionarIndicador(activa);
              notificarMedicionTour(elemento.id);
            }}
            accessibilityRole="tab"
            accessibilityLabel={etiquetaAccesible}
            accessibilityState={{ selected: estaSeleccionada }}
            accessibilityHint={estaSeleccionada ? t('nav.activeTabHint') : t('nav.changeTabHint')}
            hitSlop={8}
            onPress={() => seleccionar(elemento.id)}
            style={styles.pestana}
          >
            <Animated.View
              testID={'contenido-pestana-' + elemento.id}
              style={[
                styles.contenidoPestana,
                { transform: [{ scale: escalasPestanasRef.current[elemento.id] }] },
              ]}
            >
              <View testID={'burbuja-pestana-' + elemento.id} style={styles.burbuja}>
                {esActiva ? (
                  <FontAwesome
                    name={ICONOS_SOLIDOS[elemento.id]}
                    size={24}
                    color={COLOR_ACTIVO}
                  />
                ) : (
                  <Icono
                    nombre={elemento.icono}
                    tamano={24}
                    color={COLOR_INACTIVO}
                  />
                )}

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

              <View testID={'etiqueta-pestana-' + elemento.id} style={styles.contenedorEtiqueta}>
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
            </Animated.View>
          </Pressable>
        );
      })}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  barra: {
    position: 'relative',
    zIndex: 30,
    elevation: 24,
    overflow: 'visible',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'transparent',
    marginHorizontal: 14,
    borderRadius: 36,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.92)',
    height: 68,
    minHeight: 68,
    paddingHorizontal: 4,
    paddingVertical: 4,
    shadowColor: '#342318',
    shadowOpacity: 0.16,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 9 },
  },
  barraAmplia: {
    maxWidth: 680,
    alignSelf: 'center',
  },
  fondoVidrio: {
    ...StyleSheet.absoluteFill,
    borderRadius: 36,
    overflow: 'hidden',
    backgroundColor: 'rgba(251,249,247,0.96)',
  },
  brilloSuperior: {
    position: 'absolute',
    top: 0,
    left: 24,
    right: 24,
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.96)',
  },
  indicadorActivo: {
    position: 'absolute',
    left: 0,
    top: 4,
    height: 58,
    borderRadius: 30,
    backgroundColor: COLOR_PILDORA,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.82)',
    shadowColor: '#B96A38',
    shadowOpacity: 0.10,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 2 },
    zIndex: 0,
    overflow: 'hidden',
  },
  brilloIndicador: {
    position: 'absolute',
    top: 0,
    left: 8,
    right: 8,
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.9)',
  },
  pestana: {
    flex: 1,
    minWidth: 0,
    minHeight: 58,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    zIndex: 1,
    borderRadius: 30,
  },
  contenidoPestana: {
    width: '100%',
    minHeight: 58,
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
    color: COLOR_ACTIVO,
    fontWeight: '800',
  },
});
