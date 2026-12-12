// Archivo: mobile/src/presentation/navigation/BarraPestanas.tsx
/** Renderiza cuatro pestañas principales con una respuesta táctil fluida y accesible. */
import React, { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type LayoutRectangle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, spacing } from '../../core/theme/theme';
import { Icono, NombreIcono } from '../components/Icono';
import { IconoQrBanco } from '../components/IconoQrBanco';
import { useIdioma } from '../context/IdiomaContext';

export type TabId = 'home' | 'reservas' | 'mis-viajes' | 'mensajes' | 'perfil';

interface Props {
  activa: TabId;
  esConductor: boolean;
  onCambiar: (id: TabId) => void;
  onEscanearQr?: () => void;
  mostrarQr?: boolean;
  chatsNoLeidos?: number;
  reservasPendientes?: number;
  onVolverArriba?: (id: TabId) => void;
  /** Pestaña que debe medirse para el foco del recorrido inicial. */
  pestanaObjetivoTour?: TabId | null;
  onMedirPestanaTour?: (id: TabId, rectangulo: LayoutRectangle) => void;
}

type ElementoMenu = { id: TabId; etiqueta: string; icono: NombreIcono } | { id: 'qr'; etiqueta: string };

/** Presenta las cuatro áreas principales y adapta el segundo acceso al rol activo. */
export function TabBar({
  activa,
  esConductor,
  onCambiar,
  onEscanearQr,
  mostrarQr = true,
  chatsNoLeidos = 0,
  reservasPendientes = 0,
  onVolverArriba,
  pestanaObjetivoTour = null,
  onMedirPestanaTour,
}: Props) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const layoutBarraTourRef = useRef<LayoutRectangle | null>(null);
  const layoutsPestanasTourRef = useRef<Partial<Record<TabId, LayoutRectangle>>>({});
  const barraAmplia = width >= 700;
  const { t } = useIdioma();
  const [reducirMovimiento, setReducirMovimiento] = useState(false);
  const [pestanaConOnda, setPestanaConOnda] = useState<TabId | null>(null);
  const progresoOnda = useRef(new Animated.Value(0)).current;
  const escalaToqueQr = useRef(new Animated.Value(1)).current;
  const progresoOndaQrA = useRef(new Animated.Value(0)).current;
  const progresoOndaQrB = useRef(new Animated.Value(0)).current;
  const layoutsPestanasRef = useRef<Partial<Record<TabId, LayoutRectangle>>>({});
  const indicadorX = useRef(new Animated.Value(0)).current;
  // El ancho es estático: el driver nativo no admite animar propiedades de layout.
  const [anchoIndicador, setAnchoIndicador] = useState(44);
  const escalaIconoActivo = useRef(new Animated.Value(1)).current;
  const indicadorInicializadoRef = useRef(false);
  const pestanaActivaAnteriorRef = useRef(activa);
  const ultimoToquePestanaRef = useRef<{ id: TabId; momento: number } | null>(null);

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
        ...(mostrarQr ? [{ id: 'qr' as const, etiqueta: 'QR' }] : []),
        { id: 'mensajes', etiqueta: t('nav.messages'), icono: 'message-circle' },
        { id: 'perfil', etiqueta: t('nav.profile'), icono: 'user' },
      ];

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

  const posicionarIndicador = React.useCallback((id: TabId) => {
    const layout = layoutsPestanasRef.current[id];
    if (!layout || layout.width <= 0) return;

    const ancho = Math.max(40, layout.width - 18);
    const x = layout.x + (layout.width - ancho) / 2;
    setAnchoIndicador(ancho);

    if (reducirMovimiento || !indicadorInicializadoRef.current) {
      indicadorX.setValue(x);
    } else {
      // El nodo Animated.View usa exclusivamente el driver nativo (translateX).
      // El ancho se actualiza como layout estático para no mezclar drivers.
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

  useEffect(() => {
    if (!pestanaObjetivoTour) return;
    const frame = requestAnimationFrame(() => notificarMedicionTour(pestanaObjetivoTour));
    return () => cancelAnimationFrame(frame);
  }, [pestanaObjetivoTour, width, height, notificarMedicionTour]);

  useEffect(() => {
    let vigente = true;
    const suscripcion = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducirMovimiento);
    AccessibilityInfo.isReduceMotionEnabled().then(valor => {
      if (vigente) setReducirMovimiento(valor);
    }).catch(() => {
      if (vigente) setReducirMovimiento(false);
    });
    return () => {
      vigente = false;
      suscripcion.remove();
    };
  }, []);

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

  useEffect(() => {
    escalaToqueQr.stopAnimation();
    if (reducirMovimiento) {
      escalaToqueQr.setValue(1);
      return;
    }
    Animated.spring(escalaToqueQr, {
      toValue: 1,
      stiffness: 300,
      damping: 18,
      mass: 0.7,
      useNativeDriver: true,
    }).start();
  }, [escalaToqueQr, reducirMovimiento]);

  // Dos ondas alternadas salen continuamente del botón QR, sin animar propiedades de layout.
  useEffect(() => {
    progresoOndaQrA.stopAnimation();
    progresoOndaQrB.stopAnimation();
    progresoOndaQrA.setValue(0);
    progresoOndaQrB.setValue(0);

    if (reducirMovimiento || esConductor || !mostrarQr) {
      progresoOndaQrA.setValue(1);
      progresoOndaQrB.setValue(1);
      return undefined;
    }

    const crearOnda = (progreso: Animated.Value, demora: number) => Animated.loop(
      Animated.sequence([
        Animated.delay(demora),
        Animated.timing(progreso, {
          toValue: 1,
          duration: 1750,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(progreso, {
          toValue: 0,
          duration: 1,
          useNativeDriver: true,
        }),
      ]),
    );

    const ondaA = crearOnda(progresoOndaQrA, 0);
    const ondaB = crearOnda(progresoOndaQrB, 875);
    ondaA.start();
    ondaB.start();

    return () => {
      ondaA.stop();
      ondaB.stop();
      progresoOndaQrA.stopAnimation();
      progresoOndaQrB.stopAnimation();
    };
  }, [esConductor, mostrarQr, progresoOndaQrA, progresoOndaQrB, reducirMovimiento]);

  const escalaOndaQrA = progresoOndaQrA.interpolate({
    inputRange: [0, 1],
    outputRange: [1.04, 1.86],
  });
  const escalaOndaQrB = progresoOndaQrB.interpolate({
    inputRange: [0, 1],
    outputRange: [1.04, 1.86],
  });
  const opacidadOndaQrA = progresoOndaQrA.interpolate({
    inputRange: [0, 0.12, 1],
    outputRange: [0.38, 0.32, 0],
  });
  const opacidadOndaQrB = progresoOndaQrB.interpolate({
    inputRange: [0, 0.12, 1],
    outputRange: [0.38, 0.32, 0],
  });

  const animarToqueQr = (presionado: boolean) => {
    Animated.spring(escalaToqueQr, {
      toValue: presionado ? 0.92 : 1,
      stiffness: 420,
      damping: 19,
      mass: 0.6,
      useNativeDriver: true,
    }).start();
  };

  /** Lanza ondas y pequeñas gotas desde el icono de la pestaña seleccionada. */
  const dispararOnda = (id: TabId) => {
    progresoOnda.stopAnimation();
    progresoOnda.setValue(0);
    if (reducirMovimiento) {
      setPestanaConOnda(null);
      return;
    }

    setPestanaConOnda(id);
    Animated.timing(progresoOnda, {
      toValue: 1,
      duration: 620,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        setPestanaConOnda(actual => actual === id ? null : actual);
      }
    });
  };

  const opacidadOndaExterior = progresoOnda.interpolate({
    inputRange: [0, 0.08, 0.72, 1],
    outputRange: [0, 0.42, 0.13, 0],
  });
  const escalaOndaExterior = progresoOnda.interpolate({
    inputRange: [0, 1],
    outputRange: [0.36, 1.78],
  });
  const opacidadOndaInterior = progresoOnda.interpolate({
    inputRange: [0, 0.12, 0.82, 1],
    outputRange: [0, 0.34, 0.08, 0],
  });
  const escalaOndaInterior = progresoOnda.interpolate({
    inputRange: [0, 1],
    outputRange: [0.24, 1.4],
  });
  const opacidadGotas = progresoOnda.interpolate({
    inputRange: [0, 0.12, 0.62, 1],
    outputRange: [0, 0.95, 0.6, 0],
  });
  const escalaGotas = progresoOnda.interpolate({
    inputRange: [0, 0.22, 1],
    outputRange: [0.25, 1, 0.55],
  });
  const moverGotaIzquierdaX = progresoOnda.interpolate({ inputRange: [0, 1], outputRange: [0, -12] });
  const moverGotaIzquierdaY = progresoOnda.interpolate({ inputRange: [0, 1], outputRange: [0, -10] });
  const moverGotaDerechaX = progresoOnda.interpolate({ inputRange: [0, 1], outputRange: [0, 12] });
  const moverGotaDerechaY = progresoOnda.interpolate({ inputRange: [0, 1], outputRange: [0, -10] });
  const moverGotaAbajoY = progresoOnda.interpolate({ inputRange: [0, 1], outputRange: [0, 13] });

  /** Conserva el gesto de doble toque para volver al inicio de una pestaña. */
  const seleccionar = (id: TabId) => {
    dispararOnda(id);
    const ahora = Date.now();
    const ultimo = ultimoToquePestanaRef.current;
    if (activa === id && ultimo?.id === id && ahora - ultimo.momento <= 420) {
      onVolverArriba?.(id);
      ultimoToquePestanaRef.current = null;
    } else {
      ultimoToquePestanaRef.current = { id, momento: ahora };
    }
    onCambiar(id);
  };

  return (
    <View
      testID="barra-pestanas"
      onLayout={evento => {
        layoutBarraTourRef.current = evento.nativeEvent.layout;
        if (pestanaObjetivoTour) notificarMedicionTour(pestanaObjetivoTour);
      }}
      style={[
        styles.barra,
        barraAmplia && styles.barraAmplia,
        {
          marginBottom: Math.max(insets.bottom, spacing.sm),
          paddingBottom: spacing.xs,
        },
      ]}
    >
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
        if (elemento.id === 'qr') {
          return (
            <Pressable
              key="qr"
              accessibilityRole="button"
              accessibilityLabel="Escanear código QR"
              accessibilityState={{ disabled: !onEscanearQr }}
              accessibilityHint={onEscanearQr
                ? "Abre la cámara para leer un código QR."
                : "El escaneo QR no está disponible en este momento."}
              disabled={!onEscanearQr}
              onPress={onEscanearQr}
              onPressIn={() => animarToqueQr(true)}
              onPressOut={() => animarToqueQr(false)}
              style={({ pressed }) => [styles.pestanaQr, pressed && styles.pestanaQrPresionada]}
            >
              <View style={styles.qrFlotante}>
                <Animated.View
                  pointerEvents="none"
                  testID="onda-qr-1"
                  style={[
                    styles.ondaQr,
                    { opacity: opacidadOndaQrA, transform: [{ scale: escalaOndaQrA }] },
                  ]}
                />
                <Animated.View
                  pointerEvents="none"
                  testID="onda-qr-2"
                  style={[
                    styles.ondaQr,
                    { opacity: opacidadOndaQrB, transform: [{ scale: escalaOndaQrB }] },
                  ]}
                />
                <Animated.View style={[styles.burbujaQr, { transform: [{ scale: escalaToqueQr }] }]}>
                  <IconoQrBanco size={42} color={colors.onPrimary} />
                </Animated.View>
              </View>
            </Pressable>
          );
        }
        const esActiva = activa === elemento.id;
        const muestraOnda = pestanaConOnda === elemento.id;
        const tieneMensajes = elemento.id === 'mensajes' && chatsNoLeidos > 0;
        const tieneReservas = (elemento.id === 'reservas' || elemento.id === 'mis-viajes')
          && reservasPendientes > 0;
        const etiquetaAccesible = tieneMensajes
          ? t('nav.messagesUnread').replace('{count}', String(chatsNoLeidos))
          : tieneReservas
            ? `${elemento.etiqueta}, ${t('nav.pendingCount').replace('{count}', String(reservasPendientes))}`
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
            accessibilityState={{ selected: esActiva }}
            accessibilityHint={esActiva ? t('nav.activeTabHint') : t('nav.changeTabHint')}
            hitSlop={8}
            onPress={() => seleccionar(elemento.id)}
            style={({ pressed }) => [styles.pestana, pressed && styles.pestanaPresionada]}
          >
            <View testID={`burbuja-pestana-${elemento.id}`} style={styles.burbuja}>
              {muestraOnda ? (
                <View pointerEvents="none" testID={`onda-pestana-${elemento.id}`} style={styles.capasAgua}>
                  <Animated.View
                    style={[
                      styles.onda,
                      styles.ondaExterior,
                      { opacity: opacidadOndaExterior, transform: [{ scale: escalaOndaExterior }] },
                    ]}
                  />
                  <Animated.View
                    style={[
                      styles.onda,
                      styles.ondaInterior,
                      { opacity: opacidadOndaInterior, transform: [{ scale: escalaOndaInterior }] },
                    ]}
                  />
                  <Animated.View
                    style={[
                      styles.gota,
                      styles.gotaIzquierda,
                      {
                        opacity: opacidadGotas,
                        transform: [
                          { translateX: moverGotaIzquierdaX },
                          { translateY: moverGotaIzquierdaY },
                          { scale: escalaGotas },
                        ],
                      },
                    ]}
                  />
                  <Animated.View
                    style={[
                      styles.gota,
                      styles.gotaDerecha,
                      {
                        opacity: opacidadGotas,
                        transform: [
                          { translateX: moverGotaDerechaX },
                          { translateY: moverGotaDerechaY },
                          { scale: escalaGotas },
                        ],
                      },
                    ]}
                  />
                  <Animated.View
                    style={[
                      styles.gota,
                      styles.gotaAbajo,
                      {
                        opacity: opacidadGotas,
                        transform: [{ translateY: moverGotaAbajoY }, { scale: escalaGotas }],
                      },
                    ]}
                  />
                </View>
              ) : null}
              <View style={styles.contenidoBurbuja}>
                <Animated.View style={esActiva ? { transform: [{ scale: escalaIconoActivo }] } : undefined}>
                  <Icono
                    nombre={elemento.icono}
                    tamano={21}
                    color={esActiva ? colors.primaryAction : colors.textMuted}
                  />
                </Animated.View>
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
            </View>
            <View testID={`etiqueta-pestana-${elemento.id}`} style={styles.contenedorEtiqueta}>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.82}
                style={[styles.texto, esActiva && styles.textoActivo]}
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
  barra: {
    position: 'relative',
    zIndex: 30,
    elevation: 30,
    overflow: 'visible',
    flexDirection: 'row',
    backgroundColor: colors.surface,
    marginHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 0,
    borderColor: 'transparent',
    paddingHorizontal: spacing.sm,
    paddingTop: spacing.xs,
    shadowColor: colors.shadowColor,
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: -5 },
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
    minHeight: 70,
    paddingHorizontal: 2,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
    borderRadius: radius.pill,
  },
  pestanaPresionada: { opacity: 0.86, transform: [{ scale: 0.975 }] },
  indicadorActivoMovil: {
    position: 'absolute',
    left: 0,
    top: 12,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    zIndex: 0,
  },
  pestanaQr: { flex: 1, minWidth: 0, minHeight: 70, paddingHorizontal: 1, alignItems: 'center', justifyContent: 'center', gap: 0, zIndex: 20, elevation: 20 },
  pestanaQrPresionada: { opacity: 0.96 },
  qrFlotante: { width: 70, height: 70, alignItems: 'center', justifyContent: 'center', overflow: 'visible', transform: [{ translateY: -16 }] },
  ondaQr: {
    position: 'absolute',
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.primaryAction,
    backgroundColor: 'transparent',
    zIndex: 1,
  },
  burbujaQr: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.primaryAction, shadowColor: colors.primaryAction, shadowOpacity: 0.22, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 7, zIndex: 2 },
  burbuja: {
    width: 48,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'visible',
  },
  capasAgua: {
    position: 'absolute',
    width: 48,
    height: 44,
    left: 0,
    top: 0,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
    zIndex: 1,
  },
  onda: {
    position: 'absolute',
    width: 42,
    height: 42,
    borderRadius: radius.pill,
    borderWidth: 1.5,
  },
  ondaExterior: { borderColor: colors.primary },
  ondaInterior: { borderColor: colors.primarySoftBorder },
  gota: {
    position: 'absolute',
    width: 6,
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
  },
  gotaIzquierda: { top: 8, left: 8 },
  gotaDerecha: { top: 8, right: 8 },
  gotaAbajo: { bottom: 4, left: 21, width: 5, height: 5 },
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
    lineHeight: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  contenedorEtiqueta: { width: '100%', minHeight: 22, justifyContent: 'center', alignItems: 'center', marginTop: 0 },
  texto: {
    width: '100%',
    maxWidth: '100%',
    fontSize: 11,
    lineHeight: 13,
    color: colors.textMuted,
    fontWeight: '500',
    textAlign: 'center',
    flexShrink: 1,
  },
  textoActivo: { color: colors.primaryDark, fontWeight: '800' },
});
