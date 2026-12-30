/**
 * Archivo: mobile/src/presentation/navigation/TabBar.tsx
/**
 * Barra inferior flotante. La ruta activa es la única fuente de verdad.
 * Toque corto: cambia directo. Mantener o arrastrar: aparece la burbuja y sigue al dedo.
 */
import React, { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { BlurView } from 'expo-blur';
import {
  PanResponder, Platform, Pressable, StyleSheet, Text, View,
  useWindowDimensions, type LayoutRectangle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Mask, Path, Rect } from 'react-native-svg';
import { CarFront } from 'lucide-react-native';
import Animated, {
  useAnimatedProps, useAnimatedStyle, useSharedValue,
  withSpring, withTiming, Easing, type SharedValue,
} from 'react-native-reanimated';
import { useRefraccion } from '../hooks/useRefraccion';
import { LenteSkia } from './LenteSkia';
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

type TipoIcono = 'home' | 'pin' | 'ticket' | 'navegacion' | 'globo' | 'persona' | 'carFront';

const COLOR_ACTIVO = '#A65A24';
const COLOR_INACTIVO = '#6B6B76';
const LLENO = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 } as const;
const ALTO_BARRA = 60;
const PADDING = 4;
const ALTO_PILDORA = ALTO_BARRA - PADDING * 2;
const ESPERA_MANTENER = 130; // ms: menos que esto es un toque
const UMBRAL_ARRASTRE = 8;   // px
/** Cuánto crece el contenido bajo la burbuja. Se dibuja ya en este tamaño y en
 *  reposo se reduce: nunca se estira por encima de 1, así no se pixela. */
const AUMENTO = 1.14;
const TAMANO_ICONO = 26;
/** cabeza llega primero y cola la alcanza: la píldora se estira y se recoge. */
const VIAJE = {
  toque: { cabeza: { stiffness: 620, damping: 39, mass: 0.6 }, cola: { stiffness: 360, damping: 30, mass: 0.6 } },
  dedo: { cabeza: { stiffness: 1100, damping: 52, mass: 0.6 }, cola: { stiffness: 650, damping: 40, mass: 0.6 } },
} as const;
const RESORTE_CRECER = { stiffness: 700, damping: 36, mass: 0.6 } as const;

export function calcularGeometriaPildora(anchoBarra: number, indice: number) {
  const anchoColumna = Math.max(0, anchoBarra - PADDING * 2) / 4;
  const ancho = Math.max(0, anchoColumna - 8);
  const centro = PADDING + anchoColumna * (indice + 0.5);
  return { anchoColumna, ancho, centro, izquierda: centro - ancho / 2, derecha: centro + ancho / 2 };
}

/** forma: se rellena. detalle: queda calado cuando el ícono está relleno. */
const ICONOS: Record<TipoIcono, { forma: string; detalle?: string; huecoLleno?: boolean; relleno?: string; soloTrazo?: boolean; tamano?: number }> = {
  home: {
    forma: 'M12 2.5c-.7 0-1.4.25-1.9.7L3.65 8.95a3 3 0 0 0-1.05 2.3v7.2A3.55 3.55 0 0 0 6.15 22h11.7a3.55 3.55 0 0 0 3.55-3.55v-7.2a3 3 0 0 0-1.05-2.3L13.9 3.2c-.5-.45-1.2-.7-1.9-.7Z',
    detalle: 'M8.5 15.5h7',
  },
  pin: {
    forma: 'M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0Z',
    detalle: 'M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
    huecoLleno: true,
  },
  ticket: {
    forma: 'M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z',
    detalle: 'M13 5v2M13 11v2M13 17v2',
  },
  globo: { forma: 'M7.9 20A9 9 0 1 0 4 16.1L2 22Z' },
  persona: {
    forma: 'M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
    // El relleno baja hasta el borde exterior; el contorno conserva la silueta original.
    relleno: 'M19 22v-3a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v3Z M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  },
  navegacion: { forma: 'M20.5 3.5 13.7 20.4l-2.6-7.5-7.6-2.6 17-6.8Z', detalle: 'M11.1 12.9 20.5 3.5' },
  carFront: {
    // Geometría exacta de Lucide CarFront; la capa Skia usa este mismo trazado.
    forma: 'm21 8-2 2-1.5-3.7A2 2 0 0 0 15.646 5H8.4a2 2 0 0 0-1.903 1.257L5 10 3 8 M7 14h.01 M17 14h.01 M5 18v2 M19 18v2 M5 10h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2Z',
    soloTrazo: true,
    tamano: 32,
  },
};

const AnimatedPath = Animated.createAnimatedComponent(Path);

const IconoPestana = React.memo(function IconoPestana({ tipo, activo, testID }: {
  tipo: TipoIcono; activo: boolean; testID: string;
}) {
  const { forma, detalle, huecoLleno, relleno: formaRelleno, soloTrazo } = ICONOS[tipo];
  const mascara = `rc-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const color = activo ? COLOR_ACTIVO : COLOR_INACTIVO;
  const relleno = useSharedValue(activo ? 1 : 0);

  useEffect(() => { relleno.value = withTiming(activo ? 1 : 0, { duration: 120 }); }, [activo, relleno]);
  const propsRelleno = useAnimatedProps(() => ({ fillOpacity: relleno.value }));
  if (soloTrazo) {
    return (
      <View>
        <CarFront testID={testID} size={32} strokeWidth={2} color={color} />
      </View>
    );
  }
  return (
    <View>
      <Svg testID={testID} width={TAMANO_ICONO} height={TAMANO_ICONO} viewBox="0 0 24 24" fill="none">
        <Defs>
          <Mask id={mascara} x="0" y="0" width="24" height="24" maskUnits="userSpaceOnUse">
            <Rect x="0" y="0" width="24" height="24" fill="#FFFFFF" />
            {activo && detalle ? (
              <Path d={detalle} fill={huecoLleno ? '#000000' : 'none'}
                stroke={huecoLleno ? 'none' : '#000000'} strokeWidth={2} strokeLinecap="round" />
            ) : null}
          </Mask>
        </Defs>
        <AnimatedPath testID={`${testID}-silueta`}
          d={activo && formaRelleno ? formaRelleno : activo && tipo === 'persona' ? forma.replace('v2M', 'v2ZM') : forma}
          fill={COLOR_ACTIVO} stroke={activo && formaRelleno ? 'none' : color}
          strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
          mask={activo && detalle ? `url(#${mascara})` : undefined} animatedProps={propsRelleno} />
        {activo && formaRelleno ? (
          <Path testID={`${testID}-contorno`} d={forma} fill="none" stroke={color}
            strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        ) : null}
        {!activo && detalle ? (
          <Path testID={`${testID}-detalle`} d={detalle} stroke={color} strokeWidth={2}
            strokeLinecap="round" strokeLinejoin="round" />
        ) : null}
      </Svg>
    </View>
  );
});

/** Amplía el contenido según lo cerca que esté la burbuja. */
function Lupa({ x, ancho, centro, inflar, children }: {
  x: number;
  ancho: number;
  centro: SharedValue<number>;
  inflar: SharedValue<number>;
  children: ReactNode;
}) {
  const estilo = useAnimatedStyle(() => {
    const cerca = Math.max(0, 1 - Math.abs(centro.value - x) / Math.max(1, ancho));
    const k = cerca * Math.max(0, Math.min(1, inflar.value));
    // En reposo el contenido queda más compacto; al sostener o arrastrar se amplía.
    return { transform: [{ scale: (1 + (AUMENTO - 1) * k) / AUMENTO }] };
  });
  return <Animated.View style={[styles.lupa, estilo]}>{children}</Animated.View>;
}

export function TabBar({
  activa, esConductor, onCambiar, chatsNoLeidos = 0, reservasPendientes = 0,
  onVolverArriba, pestanaObjetivoTour = null, onMedirPestanaTour, blurTarget,
}: Props) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { t } = useIdioma();
  const reducir = usePreferenciaMovimientoReducido() !== false;

  const pestanas = useMemo<{ id: TabId; etiqueta: string; icono: TipoIcono }[]>(() => [
    { id: 'home', etiqueta: t('nav.trips'), icono: 'home' },
    esConductor
      ? { id: 'mis-viajes', etiqueta: t('nav.myTrips'), icono: 'carFront' }
      : { id: 'reservas', etiqueta: t('nav.reservations'), icono: 'ticket' },
    { id: 'mensajes', etiqueta: t('nav.messages'), icono: 'globo' },
    { id: 'perfil', etiqueta: t('nav.profile'), icono: 'persona' },
  ], [esConductor, t]);

  const anchoBarra = Math.max(0, Math.min(width - 28, 520));
  const indiceActivo = Math.max(0, pestanas.findIndex(p => p.id === activa));
  const { anchoColumna, centro: centroActivo } = calcularGeometriaPildora(anchoBarra, indiceActivo);
  const [bajoDedo, setBajoDedo] = useState<number | null>(null);

  const centro = useSharedValue(centroActivo);
  const inflar = useSharedValue(0); // 0 = píldora, 1 = burbuja
  const cola = useSharedValue(centroActivo);

  // Lista estable: la burbuja solo se redibuja si cambia algo de verdad.
  const itemsLente = useMemo(() => pestanas.map(p => ({
    id: p.id, etiqueta: p.etiqueta, ...ICONOS[p.icono],
    cuenta: p.id === 'mensajes' ? chatsNoLeidos
      : p.id === 'reservas' || p.id === 'mis-viajes' ? reservasPendientes : 0,
  })), [pestanas, chatsNoLeidos, reservasPendientes]);

  const barraRef = useRef<React.ComponentRef<typeof View> | null>(null);
  const barraX = useRef((width - anchoBarra) / 2);
  const toque = useRef({ activo: false, manteniendo: false, inicioX: 0, x: 0 });
  const espera = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(espera.current), []);

  const animar = (valor: number, duracion: number) =>
    reducir ? valor : withTiming(valor, { duration: duracion, easing: Easing.out(Easing.cubic) });

  const viajar = (x: number, tipo: keyof typeof VIAJE) => {
    centro.value = reducir ? x : withSpring(x, VIAJE[tipo].cabeza);
    cola.value = reducir ? x : withSpring(x, VIAJE[tipo].cola);
  };

  // Cambios de ruta (toque, atrás, links): la píldora viaja, sin burbuja.
  useEffect(() => {
    if (!toque.current.activo) viajar(centroActivo, 'toque');
  }, [activa, centroActivo]);

  const ultimoToque = useRef<{ id: TabId; momento: number } | null>(null);
  const seleccionar = (id: TabId) => {
    const ahora = Date.now();
    const previo = ultimoToque.current;
    if (activa === id && previo?.id === id && ahora - previo.momento <= 420) {
      onVolverArriba?.(id);
      ultimoToque.current = null;
    } else {
      ultimoToque.current = { id, momento: ahora };
    }
    onCambiar(id);
  };

  const ubicar = (pageX: number) => {
    const x = Math.max(
      PADDING + anchoColumna / 2,
      Math.min(anchoBarra - PADDING - anchoColumna / 2, pageX - barraX.current),
    );
    return { x, indice: Math.max(0, Math.min(3, Math.floor((x - PADDING) / anchoColumna))) };
  };

  // directo: arrastrando, la burbuja va pegada al dedo y solo la cola tiene resorte.
  const seguir = (pageX: number, directo = false) => {
    const { x, indice } = ubicar(pageX);
    if (directo && !reducir) {
      centro.value = x;
      cola.value = withSpring(x, VIAJE.dedo.cola);
    } else {
      viajar(x, 'dedo');
    }
    setBajoDedo(indice);
  };

  const mantener = () => {
    clearTimeout(espera.current);
    if (!toque.current.activo) return;
    toque.current.manteniendo = true;
    inflar.value = reducir ? 0 : withSpring(1, RESORTE_CRECER);
    seguir(toque.current.x);
  };

  const empezar = (pageX: number) => {
    toque.current = { activo: true, manteniendo: false, inicioX: pageX, x: pageX };
    barraRef.current?.measureInWindow(x => { barraX.current = x; });
    clearTimeout(espera.current);
    espera.current = setTimeout(() => manejadores.current.mantener(), ESPERA_MANTENER);
  };

  const mover = (pageX: number) => {
    toque.current.x = pageX;
    if (toque.current.manteniendo) seguir(pageX, true);
    else if (Math.abs(pageX - toque.current.inicioX) > UMBRAL_ARRASTRE) mantener();
  };

  const soltar = (pageX: number | null) => {
    if (!toque.current.activo) return;
    const { manteniendo } = toque.current;
    toque.current.activo = false;
    clearTimeout(espera.current);
    setBajoDedo(null);
    inflar.value = animar(0, 110);
    if (pageX === null) {
      viajar(centroActivo, 'toque');
      return;
    }
    const { indice } = ubicar(pageX);
    const destino = calcularGeometriaPildora(anchoBarra, indice).centro;
    // Toque: se desliza como píldora, sin inflarse. Mantenido: se acomoda mientras se desinfla.
    viajar(destino, manteniendo ? 'dedo' : 'toque');
    seleccionar(pestanas[indice].id);
  };

  // Los manejadores se renuevan en cada render; el PanResponder se crea una sola vez.
  const manejadores = useRef({ empezar, mover, soltar, mantener });
  manejadores.current = { empezar, mover, soltar, mantener };

  const responder = useRef<ReturnType<typeof PanResponder.create> | null>(null);
  if (!responder.current) {
    responder.current = PanResponder.create({
      onStartShouldSetPanResponderCapture: () => true,
      onPanResponderGrant: e => manejadores.current.empezar(e.nativeEvent.pageX),
      onPanResponderMove: e => manejadores.current.mover(e.nativeEvent.pageX),
      onPanResponderRelease: e => manejadores.current.soltar(e.nativeEvent.pageX),
      onPanResponderTerminate: () => manejadores.current.soltar(null),
      onPanResponderTerminationRequest: () => false,
    });
  }

  const layoutBarra = useRef<LayoutRectangle | null>(null);
  const layouts = useRef<Partial<Record<TabId, LayoutRectangle>>>({});
  const medirTour = useCallback((id: TabId) => {
    if (id !== pestanaObjetivoTour || !onMedirPestanaTour) return;
    const barra = layoutBarra.current;
    const p = layouts.current[id];
    if (!barra || !p) return;
    onMedirPestanaTour(id, { x: barra.x + p.x, y: barra.y + p.y, width: p.width, height: p.height });
  }, [onMedirPestanaTour, pestanaObjetivoTour]);

  useEffect(() => {
    if (!pestanaObjetivoTour) return;
    const frame = requestAnimationFrame(() => medirTour(pestanaObjetivoTour));
    return () => cancelAnimationFrame(frame);
  }, [pestanaObjetivoTour, width, height, medirTour]);

  // Misma geometría para la píldora y el vidrio: se funden sin saltos.
  const geometria = useAnimatedStyle(() => {
    const estiron = Math.min(Math.abs(centro.value - cola.value), anchoColumna);
    // Inflada casi no se estira, para coincidir con la lente.
    const ancho = anchoColumna * (1 + 0.22 * inflar.value) + estiron * Math.max(0, 1 - inflar.value);
    const alto = ALTO_PILDORA + 20 * inflar.value - estiron * 0.14 * Math.max(0, 1 - inflar.value);
    return {
      width: ancho,
      height: alto,
      top: (ALTO_BARRA - alto) / 2,
      borderRadius: alto / 2,
      transform: [{ translateX: (centro.value + cola.value) / 2 - ancho / 2 }],
    };
  });
  const anchoLente = Math.round(anchoColumna * 1.22);
  const altoLente = ALTO_PILDORA + 20;
  const refraccion = useRefraccion(anchoLente, altoLente);
  const posicionLente = useAnimatedStyle(() => ({
    opacity: Math.max(0, Math.min(1, inflar.value)),
    transform: [{ translateX: (centro.value + cola.value) / 2 - anchoLente / 2 }],
  }));
  // En el celular, mientras está inflada se ve la copia de Skia en lugar de estas pestañas.
  const opacidadContenido = useAnimatedStyle(() => ({
    opacity: Platform.OS !== 'web' && inflar.value > 0.02 ? 0 : 1,
  }));
  const opacidadPildora = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - inflar.value) }));
  const opacidadVidrio = useAnimatedStyle(() => ({ opacity: Math.max(0, Math.min(1, inflar.value)) }));

  return (
    <View
      ref={barraRef}
      {...responder.current.panHandlers}
      testID="barra-pestanas"
      onLayout={e => {
        layoutBarra.current = e.nativeEvent.layout;
        barraRef.current?.measureInWindow(x => { barraX.current = x; });
        if (pestanaObjetivoTour) medirTour(pestanaObjetivoTour);
      }}
      style={[styles.barra, gestosWeb, {
        width: anchoBarra,
        left: (width - anchoBarra) / 2,
        bottom: Math.max(insets.bottom - 14, 6),
      }]}
    >
      <Animated.View testID="barra-pestanas-fondo" pointerEvents="none" style={styles.fondo}>
        <View testID="barra-pestanas-recorte" style={styles.recorte}>
          {Platform.OS === 'web' ? (
            <View style={[styles.capa, desenfoqueWeb]} />
          ) : (
            <BlurView intensity={30} tint="light" blurTarget={blurTarget}
              blurMethod={Platform.OS === 'android' ? 'dimezisBlurView' : undefined}
              style={styles.capa} />
          )}
          <View testID="barra-pestanas-tinte" style={styles.tinte} />
        </View>
      </Animated.View>

      <Animated.View testID="indicador-pestana" pointerEvents="none"
        style={[styles.pildora, geometria, opacidadPildora]} />
      <Animated.View pointerEvents="none" style={[styles.vidrio, geometria, opacidadVidrio]} />

      <Animated.View testID="barra-pestanas-contenido" style={[StyleSheet.absoluteFill, styles.contenido, opacidadContenido]}>
        {pestanas.map((p, i) => {
          const seleccionada = activa === p.id;
          const marcada = bajoDedo === null ? seleccionada : bajoDedo === i;
          const cuenta = p.id === 'mensajes' ? chatsNoLeidos
            : p.id === 'reservas' || p.id === 'mis-viajes' ? reservasPendientes : 0;
          const etiqueta = cuenta <= 0 ? p.etiqueta
            : p.id === 'mensajes' ? t('nav.messagesUnread').replace('{count}', String(cuenta))
              : `${p.etiqueta}, ${t('nav.pendingCount').replace('{count}', String(cuenta))}`;

          return (
            <Pressable
              key={p.id}
              testID={`pestana-${p.id}`}
              accessibilityRole="tab"
              accessibilityLabel={etiqueta}
              accessibilityState={{ selected: seleccionada }}
              accessibilityHint={seleccionada ? t('nav.activeTabHint') : t('nav.changeTabHint')}
              onPress={() => seleccionar(p.id)}
              onLayout={e => { layouts.current[p.id] = e.nativeEvent.layout; medirTour(p.id); }}
              style={styles.pestana}
            >
              <Lupa
                x={calcularGeometriaPildora(anchoBarra, i).centro}
                ancho={anchoColumna}
                centro={centro}
                inflar={inflar}
              >
                <View testID={`burbuja-pestana-${p.id}`} style={styles.burbuja}>
                  <IconoPestana tipo={p.icono} activo={marcada} testID={`icono-pestana-${p.id}`} />
                  {cuenta > 0 ? (
                    <View style={styles.contador}>
                      <Text style={styles.contadorTexto}>{cuenta > 99 ? '99+' : cuenta}</Text>
                    </View>
                  ) : null}
                </View>
                <View testID={`etiqueta-pestana-${p.id}`} style={styles.contenedorEtiqueta}>
                  <Text testID={`texto-pestana-${p.id}`} numberOfLines={1} adjustsFontSizeToFit
                    minimumFontScale={0.82} style={[styles.texto, marcada && styles.textoActivo]}>
                    {p.etiqueta}
                  </Text>
                </View>
              </Lupa>
            </Pressable>
          );
        })}
      </Animated.View>

      <LenteSkia
        items={itemsLente}
        marcada={bajoDedo ?? indiceActivo}
        centro={centro} cola={cola} inflar={inflar}
        anchoBarra={anchoBarra} altoBarra={ALTO_BARRA} anchoColumna={anchoColumna} relleno={PADDING}
        anchoLente={anchoLente} altoLente={altoLente}
        colorActivo={COLOR_ACTIVO} colorInactivo={COLOR_INACTIVO}
      />

      {/* Lente: deforma los íconos y textos que cruzan su borde. */}
      {refraccion ? (
        <Animated.View pointerEvents="none" style={[styles.lente, {
          width: anchoLente, height: altoLente, borderRadius: altoLente / 2,
          top: (ALTO_BARRA - altoLente) / 2,
        }, { backdropFilter: refraccion } as object, posicionLente]} />
      ) : null}
      <Animated.View pointerEvents="none" style={[styles.aro, geometria, opacidadVidrio]} />
    </View>
  );
}


const desenfoqueWeb = {
  backdropFilter: 'blur(18px) saturate(180%)',
  WebkitBackdropFilter: 'blur(18px) saturate(180%)',
} as object;

// Evita que el navegador seleccione texto o scrollee al mantener apretado.
const gestosWeb = (Platform.OS === 'web'
  ? { touchAction: 'none', userSelect: 'none', WebkitTouchCallout: 'none' }
  : {}) as object;

const styles = StyleSheet.create({
  barra: { position: 'absolute', height: ALTO_BARRA, borderRadius: ALTO_BARRA / 2, zIndex: 30, elevation: 24 },
  fondo: {
    position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: 999,
    shadowColor: '#3C2819', shadowOpacity: 0.14, shadowRadius: 18, shadowOffset: { width: 0, height: 8 },
  },
  recorte: {
    ...LLENO,
    overflow: 'hidden',
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(80,55,35,0.055)',
  },
  capa: { ...LLENO, overflow: 'hidden', borderRadius: ALTO_BARRA },
  tinte: { ...LLENO, borderRadius: ALTO_BARRA, backgroundColor: 'rgba(251,249,247,0.65)' },
  pildora: {
    position: 'absolute',
    left: 0,
    borderRadius: 999,
    backgroundColor: 'rgba(243,224,208,0.60)',
    boxShadow:
      'inset 0px 3px 6px rgba(255,255,255,0.72), inset 0px -4px 8px rgba(166,90,36,0.18), ' +
      'inset 5px 0px 8px rgba(255,170,120,0.20), inset -5px 0px 8px rgba(140,180,255,0.18)',
  },
  vidrio: { position: 'absolute', left: 0, backgroundColor: 'rgba(255,255,255,0.06)' },
  // Filo casi invisible: brillo arriba y arcoíris suave abajo.
  aro: {
    position: 'absolute',
    left: 0,
    boxShadow:
      '0px 0px 0px 0.5px rgba(60,50,40,0.10), 0px 8px 18px rgba(40,30,20,0.10), ' +
      'inset 0px 2px 3px rgba(255,255,255,0.42), inset 0px -2px 2px rgba(255,205,80,0.24), ' +
      'inset 0px -4px 4px rgba(70,190,230,0.14), inset 0px 0px 14px rgba(255,255,255,0.18)',
  },
  lente: { position: 'absolute', left: 0 },
  contenido: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: PADDING },
  pestana: { flex: 1, minWidth: 0, height: ALTO_PILDORA, alignItems: 'center', justifyContent: 'center' },
  lupa: { width: `${AUMENTO * 100}%`, alignItems: 'center' },
  burbuja: { width: 46, height: 30, alignItems: 'center', justifyContent: 'center' },
  contador: {
    position: 'absolute', top: -3, right: 2, minWidth: 19, height: 19, paddingHorizontal: 2,
    borderRadius: 10, backgroundColor: COLOR_ACTIVO, borderWidth: 2, borderColor: '#1F2437',
    alignItems: 'center', justifyContent: 'center',
  },
  contadorTexto: { color: '#FFFFFF', fontSize: 11, lineHeight: 14, fontWeight: '800' },
  contenedorEtiqueta: { width: '100%', minHeight: 17, justifyContent: 'center', marginTop: -1 },
  texto: { fontSize: 12.5, lineHeight: 16, color: COLOR_INACTIVO, fontWeight: '500', textAlign: 'center' },
  textoActivo: { color: COLOR_ACTIVO, fontWeight: '700' },
});