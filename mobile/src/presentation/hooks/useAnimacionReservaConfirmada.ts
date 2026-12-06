// Archivo: mobile/src/presentation/hooks/useAnimacionReservaConfirmada.ts
// ¿Para qué sirve? Coordina la animación accesible de confirmación de una reserva.
// ¿Qué hace? Controla escena, ficha voladora, cascada de contenido, accesibilidad y limpieza de animaciones.

import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  useAnimatedValue,
  type PressableInstance,
  type ViewInstance,
} from 'react-native';
import type { PuntoAnimacion } from '../components/ComponentesReserva';

interface Opciones {
  ancho: number;
  escalaEscena: number;
  xFrenadoAuto: number;
}

/** Encapsula los estados y controladores de la secuencia visual de confirmación. */
export function useAnimacionReservaConfirmada({
  ancho,
  escalaEscena,
  xFrenadoAuto,
}: Opciones) {
  const [reducirMovimiento, setReducirMovimiento] = useState<boolean | null>(null);
  const [intro, setIntro] = useState(true);
  const [introSalteada, setIntroSalteada] = useState(false);
  const [mostrarIndicioSaltar, setMostrarIndicioSaltar] = useState(false);
  const [bloquearCTA, setBloquearCTA] = useState(false);
  const [tarjetaVisible, setTarjetaVisible] = useState(false);
  const [destellosActivos, setDestellosActivos] = useState(false);
  const [vueloActivo, setVueloActivo] = useState(false);
  const [pagoAnimado, setPagoAnimado] = useState(false);
  const [origenVuelo, setOrigenVuelo] = useState<PuntoAnimacion | null>(null);
  const [destinoVuelo, setDestinoVuelo] = useState<PuntoAnimacion | null>(null);

  const raizRef = useRef<ViewInstance>(null);
  const cocheRef = useRef<ViewInstance>(null);
  const tarjetaRef = useRef<ViewInstance>(null);
  const botonPrincipalRef = useRef<PressableInstance>(null);
  const temporizadores = useRef<ReturnType<typeof setTimeout>[]>([]);
  const animaciones = useRef<Animated.CompositeAnimation[]>([]);
  const bucleRuedas = useRef<Animated.CompositeAnimation | null>(null);

  const progresoAuto = useAnimatedValue(0);
  const posicionAuto = progresoAuto.interpolate({
    inputRange: [0, 0.4, 0.46, 0.5, 0.56, 1],
    outputRange: [
      -96 / escalaEscena,
      xFrenadoAuto - 42 / escalaEscena,
      xFrenadoAuto - 16 / escalaEscena,
      xFrenadoAuto - 4 / escalaEscena,
      xFrenadoAuto + 20 / escalaEscena,
      (ancho + 76) / escalaEscena,
    ],
    extrapolate: 'clamp',
  });
  const scrollPaisaje = useAnimatedValue(0);
  const morphTarjeta = useAnimatedValue(0);
  const progresoRuedas = useAnimatedValue(0);
  const opacidadTitulo = useAnimatedValue(0);
  const progresoAnillo = useAnimatedValue(0);
  const progresoRelleno = useAnimatedValue(0);
  const progresoCheck = useAnimatedValue(0);
  const opacidadConductor = useAnimatedValue(0);
  const opacidadPago = useAnimatedValue(0);
  const opacidadSeguimiento = useAnimatedValue(0);
  const opacidadBoton = useAnimatedValue(0);
  const brilloTarjeta = useAnimatedValue(0);

  useEffect(() => () => {
    temporizadores.current.forEach(clearTimeout);
    temporizadores.current = [];
    animaciones.current.forEach(animacion => animacion.stop());
    animaciones.current = [];
    bucleRuedas.current?.stop();
    bucleRuedas.current = null;
  }, []);

  useEffect(() => {
    let vigente = true;
    const clave = 'ruta-compartida:reserva:intro-saltar-visto';
    AsyncStorage.getItem(clave).then(visto => {
      if (!vigente || visto === '1') return;
      setMostrarIndicioSaltar(true);
      void AsyncStorage.setItem(clave, '1').catch(() => undefined);
    }).catch(() => {
      if (vigente) setMostrarIndicioSaltar(true);
    });
    return () => { vigente = false; };
  }, []);

  /** Detiene la intro y lleva toda la interfaz al estado final sin dejar animaciones activas. */
  const mostrarTodo = useCallback(() => {
    temporizadores.current.forEach(clearTimeout);
    temporizadores.current = [];
    animaciones.current.forEach(animacion => animacion.stop());
    animaciones.current = [];
    bucleRuedas.current?.stop();
    setIntro(false);
    setIntroSalteada(true);
    setBloquearCTA(true);
    temporizadores.current.push(setTimeout(() => setBloquearCTA(false), 450));
    setVueloActivo(false);
    setTarjetaVisible(true);
    setPagoAnimado(false);
    setOrigenVuelo(null);
    setDestinoVuelo(null);

    const valores = [
      progresoAuto,
      scrollPaisaje,
      morphTarjeta,
      progresoRuedas,
      opacidadTitulo,
      progresoAnillo,
      progresoRelleno,
      progresoCheck,
      opacidadConductor,
      opacidadPago,
      opacidadSeguimiento,
      opacidadBoton,
      brilloTarjeta,
    ];
    valores.forEach(valor => valor.stopAnimation());
    brilloTarjeta.setValue(1);
    progresoAuto.setValue(1);
    scrollPaisaje.setValue(1);
    morphTarjeta.setValue(1);
    progresoRuedas.setValue(0);
    opacidadTitulo.setValue(1);
    progresoAnillo.setValue(1);
    progresoRelleno.setValue(1);
    progresoCheck.setValue(1);
    opacidadConductor.setValue(1);
    opacidadPago.setValue(1);
    opacidadSeguimiento.setValue(1);
    opacidadBoton.setValue(1);
  }, [
    opacidadBoton, opacidadConductor, opacidadPago, opacidadSeguimiento,
    opacidadTitulo, progresoAnillo, progresoAuto, progresoCheck,
    progresoRelleno, progresoRuedas, brilloTarjeta,
    scrollPaisaje, morphTarjeta,
  ]);

  /** Mide los extremos de la ficha y activa su transición hacia el comprobante. */
  const lanzarToken = useCallback(() => {
    const raiz = raizRef.current;
    const coche = cocheRef.current;
    const tarjeta = tarjetaRef.current;
    if (reducirMovimiento) {
      mostrarTodo();
      return;
    }
    if (!raiz || !coche || !tarjeta) {
      mostrarTodo();
      return;
    }
    raiz.measureInWindow((rx, ry, rw) => {
      coche.measureInWindow((_cx, cy, _cw, ch) => {
        tarjeta.measureInWindow((tx, ty, tw, th) => {
          setOrigenVuelo({ x: rw / 2, y: cy - ry + ch * 0.48 });
          setDestinoVuelo({ x: tx - rx + tw / 2, y: ty - ry + th / 2 - 84 });
          setVueloActivo(true);
        });
      });
    });
  }, [mostrarTodo, reducirMovimiento]);

  /** Revela la tarjeta y ejecuta en cascada el contenido y el indicador de confirmación. */
  const alLlegarToken = useCallback(() => {
    setVueloActivo(false);
    setTarjetaVisible(true);
    setPagoAnimado(true);
    setOrigenVuelo(null);
    setDestinoVuelo(null);

    const morph = Animated.timing(morphTarjeta, {
      toValue: 1,
      duration: 850,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animaciones.current.push(morph);
    morph.start();

    const titulo = Animated.sequence([
      Animated.delay(170),
      Animated.timing(opacidadTitulo, {
        toValue: 1,
        duration: 360,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    const anillo = Animated.sequence([
      Animated.delay(50),
      Animated.timing(progresoAnillo, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.timing(progresoRelleno, {
        toValue: 1,
        duration: 110,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(progresoCheck, {
        toValue: 1,
        duration: 95,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
    ]);
    const cascada = Animated.stagger(105, [
      Animated.timing(opacidadConductor, { toValue: 1, duration: 330, useNativeDriver: true }),
      Animated.timing(opacidadPago, { toValue: 1, duration: 360, useNativeDriver: true }),
      Animated.timing(opacidadSeguimiento, { toValue: 1, duration: 360, useNativeDriver: true }),
      Animated.timing(opacidadBoton, { toValue: 1, duration: 360, useNativeDriver: true }),
    ]);
    const brilloUnicoTarjeta = Animated.sequence([
      Animated.delay(550),
      Animated.timing(brilloTarjeta, {
        toValue: 1,
        duration: 900,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }),
    ]);

    animaciones.current.push(titulo, anillo, cascada, brilloUnicoTarjeta);
    brilloUnicoTarjeta.start();
    anillo.start(({ finished }) => {
      if (finished && !reducirMovimiento) setDestellosActivos(true);
    });
    titulo.start();
    cascada.start();
    temporizadores.current.push(setTimeout(() => setIntro(false), 1950));
  }, [
    opacidadTitulo, progresoAnillo, progresoRelleno,
    progresoCheck, opacidadConductor, opacidadPago, opacidadSeguimiento, opacidadBoton,
    reducirMovimiento, brilloTarjeta, morphTarjeta,
  ]);

  useEffect(() => {
    let vigente = true;
    const suscripcion = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReducirMovimiento,
    );
    AccessibilityInfo.isReduceMotionEnabled()
      .then(valor => { if (vigente) setReducirMovimiento(valor); })
      .catch(() => { if (vigente) setReducirMovimiento(false); });
    return () => {
      vigente = false;
      suscripcion.remove();
    };
  }, []);

  useEffect(() => {
    if (reducirMovimiento === null) return;
    if (reducirMovimiento) {
      const frameReducido = requestAnimationFrame(mostrarTodo);
      return () => cancelAnimationFrame(frameReducido);
    }

    const frameInicioIntro = requestAnimationFrame(() => {
      setIntro(true);
      setIntroSalteada(false);
      setTarjetaVisible(false);
      setPagoAnimado(false);
      setDestellosActivos(false);
      setVueloActivo(false);
    });
    opacidadTitulo.setValue(0);
    progresoAnillo.setValue(0);
    progresoRelleno.setValue(0);
    progresoCheck.setValue(0);
    opacidadConductor.setValue(0);
    opacidadPago.setValue(0);
    opacidadSeguimiento.setValue(0);
    opacidadBoton.setValue(0);
    progresoAuto.setValue(0);
    scrollPaisaje.setValue(0);
    morphTarjeta.setValue(0);
    brilloTarjeta.setValue(0);
    progresoRuedas.setValue(0);

    const ruedas = Animated.sequence([
      Animated.timing(progresoRuedas, {
        toValue: 0.7,
        duration: 1550,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
      Animated.delay(420),
      Animated.timing(progresoRuedas, {
        toValue: 2,
        duration: 1650,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    ]);
    bucleRuedas.current = ruedas;
    ruedas.start();

    const llegadaAlFrenado = Animated.parallel([
      Animated.timing(progresoAuto, {
        toValue: 0.5,
        duration: 1550,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(scrollPaisaje, {
        toValue: 0.5,
        duration: 1550,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    const salidaAcelerando = Animated.parallel([
      Animated.timing(progresoAuto, {
        toValue: 1,
        duration: 1650,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(scrollPaisaje, {
        toValue: 1,
        duration: 1650,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    const coche = Animated.sequence([
      llegadaAlFrenado,
      Animated.delay(420),
      salidaAcelerando,
    ]);
    animaciones.current.push(coche);
    coche.start();

    const temporizadorToken = setTimeout(lanzarToken, 1580);
    temporizadores.current.push(temporizadorToken);

    return () => {
      cancelAnimationFrame(frameInicioIntro);
      ruedas.stop();
      coche.stop();
      temporizadores.current.forEach(clearTimeout);
      temporizadores.current = [];
      animaciones.current.forEach(animacion => animacion.stop());
      animaciones.current = [];
    };
  }, [
    reducirMovimiento, mostrarTodo, lanzarToken,
    opacidadTitulo, progresoAnillo, progresoRelleno, progresoCheck, opacidadConductor,
    opacidadPago, opacidadSeguimiento, opacidadBoton, progresoAuto, progresoRuedas, brilloTarjeta,
    scrollPaisaje, morphTarjeta, ancho, escalaEscena, xFrenadoAuto,
  ]);

  /** Permite saltar la secuencia completa tocando cualquier parte de la escena. */
  const tocarPantalla = useCallback(() => {
    if (intro) mostrarTodo();
  }, [intro, mostrarTodo]);

  return {
    reducirMovimiento,
    intro,
    introSalteada,
    mostrarIndicioSaltar,
    bloquearCTA,
    tarjetaVisible,
    destellosActivos,
    vueloActivo,
    pagoAnimado,
    origenVuelo,
    destinoVuelo,
    raizRef,
    cocheRef,
    tarjetaRef,
    botonPrincipalRef,
    progresoAuto,
    posicionAuto,
    scrollPaisaje,
    morphTarjeta,
    progresoRuedas,
    opacidadTitulo,
    progresoAnillo,
    progresoRelleno,
    progresoCheck,
    opacidadConductor,
    opacidadPago,
    opacidadSeguimiento,
    opacidadBoton,
    brilloTarjeta,
    alLlegarToken,
    tocarPantalla,
  };
}
