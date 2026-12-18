// Archivo: mobile/src/presentation/components/transiciones/CortinaDeColor.tsx
// Para qué sirve: realiza la transición entre el ingreso y el Home.
// Qué hace: anima el pin, expande la cortina y descubre el contenido.

import React, { ReactNode, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';

import { TRANSICION_CORTINA as CONFIG } from
  '../../animations/transicionCortina.config';

// Deben coincidir con el `tamano` que se le pasa a LogoPin (48).
const ANCHO_MARCA = 48;
const ALTO_MARCA = Math.round(48 * 1.207);
// El centro de la "cabeza" del pin está al 41 % de su alto (50/121 en el SVG).
const CENTRO_CABEZA_MARCA = 0.41;

interface Props {
  visible: boolean;
  datosListos: boolean;
  /** Pin con el color de la cortina: al expandirse se funde y quedan los puntos. */
  marca: ReactNode;
  onIniciarEntradaHome: () => void;
  onFinalizar: () => void;
}

export function CortinaDeColor({
  visible,
  datosListos,
  marca,
  onIniciarEntradaHome,
  onFinalizar,
}: Props) {
  const { width, height } = useWindowDimensions();

  const [preferenciaLista, setPreferenciaLista] = useState(false);
  const [popCompleto, setPopCompleto] = useState(false);
  const [esperaAgotada, setEsperaAgotada] = useState(false);
  const [puedeContinuar, setPuedeContinuar] = useState(false);

  const reducirMovimiento = useRef(false);
  const transicionIniciada = useRef(false);
  const homeIniciadoRef = useRef(false);

  const iniciarHomeRef = useRef(onIniciarEntradaHome);
  const finalizarRef = useRef(onFinalizar);

  const escalaMarca = useRef(
    new Animated.Value(CONFIG.escalaInicialMarca),
  ).current;
  const opacidadMarca = useRef(new Animated.Value(0)).current;
  const escalaCirculo = useRef(new Animated.Value(0)).current;
  const opacidadCapa = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    iniciarHomeRef.current = onIniciarEntradaHome;
    finalizarRef.current = onFinalizar;
  }, [onIniciarEntradaHome, onFinalizar]);

  // Consulta y escucha la preferencia de movimiento reducido.
  useEffect(() => {
    let activo = true;

    const suscripcion = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (valor) => {
        reducirMovimiento.current = valor;
      },
    );

    AccessibilityInfo.isReduceMotionEnabled()
      .then((valor) => {
        if (!activo) return;
        reducirMovimiento.current = valor;
        setPreferenciaLista(true);
      })
      .catch(() => {
        if (!activo) return;
        reducirMovimiento.current = false;
        setPreferenciaLista(true);
      });

    return () => {
      activo = false;
      suscripcion.remove();
    };
  }, []);

  // Conserva habilitada la transición una vez que Home está listo.
  useEffect(() => {
    if (!visible) {
      setPuedeContinuar(false);
      return;
    }

    if (datosListos || esperaAgotada) {
      setPuedeContinuar(true);
    }
  }, [visible, datosListos, esperaAgotada]);

  // 1) Pop del pin, una sola vez.
  useEffect(() => {
    if (!visible) {
      transicionIniciada.current = false;
      homeIniciadoRef.current = false;
      setPopCompleto(false);
      setEsperaAgotada(false);
      return;
    }

    if (!preferenciaLista) return;

    transicionIniciada.current = false;
    setEsperaAgotada(false);

    opacidadCapa.setValue(1);
    escalaCirculo.setValue(0);

    if (reducirMovimiento.current) {
      escalaMarca.setValue(CONFIG.escalaFinalMarca);
      opacidadMarca.setValue(1);
      setPopCompleto(true);
      return;
    }

    setPopCompleto(false);
    escalaMarca.setValue(CONFIG.escalaInicialMarca);
    opacidadMarca.setValue(0);

    const animacionPop = Animated.parallel([
      Animated.sequence([
        Animated.timing(escalaMarca, {
          toValue: CONFIG.escalaMaximaMarca,
          duration: CONFIG.duracionPopInicial,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(escalaMarca, {
          toValue: CONFIG.escalaFinalMarca,
          duration: CONFIG.duracionPopFinal,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
      Animated.timing(opacidadMarca, {
        toValue: 1,
        duration: CONFIG.duracionPopInicial + CONFIG.duracionPopFinal,
        useNativeDriver: true,
      }),
    ]);

    animacionPop.start(({ finished }) => {
      if (finished) setPopCompleto(true);
    });

    return () => animacionPop.stop();
  }, [
    visible,
    preferenciaLista,
    escalaMarca,
    opacidadMarca,
    opacidadCapa,
    escalaCirculo,
  ]);

  // Continúa aunque Home no termine de preparar sus datos.
  useEffect(() => {
    if (!visible || !popCompleto || puedeContinuar) return;

    const temporizador = setTimeout(
      () => setEsperaAgotada(true),
      CONFIG.esperaMaximaDatos,
    );

    return () => clearTimeout(temporizador);
  }, [visible, popCompleto, puedeContinuar]);

  // Mientras espera a Home, el pin "respira".
  useEffect(() => {
    if (
      !visible ||
      !popCompleto ||
      puedeContinuar ||
      reducirMovimiento.current
    ) {
      return;
    }

    const respiracion = Animated.loop(
      Animated.sequence([
        Animated.timing(escalaMarca, {
          toValue: CONFIG.escalaRespiracion,
          duration: CONFIG.duracionRespiracion,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(escalaMarca, {
          toValue: CONFIG.escalaFinalMarca,
          duration: CONFIG.duracionRespiracion,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );

    respiracion.start();
    return () => respiracion.stop();
  }, [visible, popCompleto, puedeContinuar, escalaMarca]);
  // 2) Expansión de la cortina y 3) disolución sobre Home (solapadas).
  // Ejecuta la transición y garantiza su finalización aunque se interrumpa.
  useEffect(() => {
    if (
      !visible ||
      !preferenciaLista ||
      !puedeContinuar ||
      !popCompleto ||
      transicionIniciada.current
    ) {
      return;
    }

    transicionIniciada.current = true;
    
    let transicionFinalizada = false;

    const iniciarHomeUnaVez = () => {
      if (homeIniciadoRef.current) return;

      homeIniciadoRef.current = true;
      iniciarHomeRef.current();
    };

    const finalizarTransicion = () => {
      if (transicionFinalizada) return;

      transicionFinalizada = true;
      iniciarHomeUnaVez();
      finalizarRef.current();
    };

    // Evita dejar la cortina visible si una animación se interrumpe.
    const tiempoMaximoRespaldo =
      Math.max(
        CONFIG.duracionMovimientoReducido,
        CONFIG.duracionExpansion + CONFIG.duracionDesvanecimiento,
      ) + 1000;

    const temporizadorRespaldo = setTimeout(
      finalizarTransicion,
      tiempoMaximoRespaldo,
    );

    if (reducirMovimiento.current) {
      const fundido = Animated.timing(opacidadCapa, {
        toValue: 0,
        duration: CONFIG.duracionMovimientoReducido,
        useNativeDriver: true,
      });

      iniciarHomeUnaVez();

      fundido.start(({ finished }) => {
        if (!finished) return;

        clearTimeout(temporizadorRespaldo);
        finalizarTransicion();
      });

      return () => {
        clearTimeout(temporizadorRespaldo);
        fundido.stop();
        if (!transicionFinalizada) {
          transicionIniciada.current = false;
        }
      };
    }

    const inicioFundido = Math.max(
      0,
      CONFIG.duracionExpansion - CONFIG.solapamientoDesvanecimiento,
    );

    const animacion = Animated.parallel([
      Animated.timing(escalaCirculo, {
        toValue: 1,
        duration: CONFIG.duracionExpansion,
        easing: Easing.bezier(0.55, 0, 0.25, 1),
        useNativeDriver: true,
      }),
      Animated.timing(escalaMarca, {
        toValue: CONFIG.escalaSalidaMarca,
        duration: CONFIG.duracionExpansion,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(opacidadMarca, {
        toValue: 0,
        duration: CONFIG.duracionDesvanecimiento,
        delay: inicioFundido,
        useNativeDriver: true,
      }),
      Animated.timing(opacidadCapa, {
        toValue: 0,
        duration: CONFIG.duracionDesvanecimiento,
        delay: inicioFundido,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
    ]);

    const temporizadorHome = setTimeout(
      iniciarHomeUnaVez,
      inicioFundido,
    );

    animacion.start(({ finished }) => {
      if (!finished) return;

      clearTimeout(temporizadorRespaldo);
      finalizarTransicion();
    });

    return () => {
      clearTimeout(temporizadorHome);
      clearTimeout(temporizadorRespaldo);
      animacion.stop();
      if (!transicionFinalizada) {
        transicionIniciada.current = false;
      }
    };
  }, [
    visible,
    preferenciaLista,
    puedeContinuar,
    popCompleto,
    opacidadCapa,
    opacidadMarca,
    escalaCirculo,
    escalaMarca,
  ]);

  if (!visible) return null;

  const centroX = width / 2;
  const centroY = height * CONFIG.centroMarcaVertical;

  const radio = Math.max(
    Math.hypot(centroX, centroY),
    Math.hypot(width - centroX, centroY),
    Math.hypot(centroX, height - centroY),
    Math.hypot(width - centroX, height - centroY),
  );

  const diametro = radio * 2 + 2;

  return (
    <Animated.View
      pointerEvents="auto"
      style={[styles.capa, { width, height, opacity: opacidadCapa }]}
    >
      <Animated.View
        style={[
          styles.circulo,
          {
            width: diametro,
            height: diametro,
            borderRadius: radio + 1,
            left: centroX - radio,
            top: centroY - radio,
            transform: [{ scale: escalaCirculo }],
          },
        ]}
      />

      {/* El pin va encima del círculo: al ser del mismo naranja se funde
          con la cortina y solo quedan visibles los dos puntos. */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.marca,
          {
            left: centroX - ANCHO_MARCA / 2,
            top: centroY - ALTO_MARCA * CENTRO_CABEZA_MARCA,
            width: ANCHO_MARCA,
            height: ALTO_MARCA,
            opacity: opacidadMarca,
            transform: [{ scale: escalaMarca }],
          },
        ]}
      >
        {marca}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  capa: {
    position: 'absolute',
    top: 0,
    left: 0,
    backgroundColor: CONFIG.colorFondo,
    zIndex: 9999,
    elevation: 9999,
  },
  circulo: {
    position: 'absolute',
    backgroundColor: CONFIG.colorCortina,
    zIndex: 1,
    elevation: 1,
  },
  marca: {
    position: 'absolute',
    zIndex: 2,
    elevation: 2,
  },
});