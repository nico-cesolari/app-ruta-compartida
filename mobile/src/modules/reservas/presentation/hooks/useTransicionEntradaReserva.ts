// Archivo: mobile/src/modules/reservas/presentation/hooks/useTransicionEntradaReserva.ts
import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import {
  Animated, Easing, FlatList, useAnimatedValue, type ViewInstance,
} from 'react-native';
import { usePreferenciaMovimientoReducido } from '../../../../presentation/hooks/usePreferenciaMovimientoReducido';
import type { PuntoAnimacion } from '../../../../presentation/components/ComponentesReserva';

interface OpcionesTransicion<TItem> {
  reservaEntradaId?: string | null;
  origenTransicionReserva?: PuntoAnimacion | null;
  activaPantalla: boolean;
  dimensionesRaiz: { width: number; height: number };
  scrollReservasRef: MutableRefObject<FlatList<TItem> | null>;
  raizTransicionRef: MutableRefObject<ViewInstance | null>;
  onEntradaReservaFinalizada?: () => void;
}

/** Coordina el vuelo, morph y cascada de entrada de una reserva recién creada. */
export function useTransicionEntradaReserva<TItem>({
  reservaEntradaId,
  origenTransicionReserva,
  activaPantalla,
  dimensionesRaiz,
  scrollReservasRef,
  raizTransicionRef,
  onEntradaReservaFinalizada,
}: OpcionesTransicion<TItem>) {
  const reducirMovimiento = usePreferenciaMovimientoReducido();
  const [origenVuelo, setOrigenVuelo] = useState<PuntoAnimacion | null>(null);
  const [destinoVuelo, setDestinoVuelo] = useState<PuntoAnimacion | null>(null);
  const [vueloActivo, setVueloActivo] = useState(false);
  const [cascadaEntradaActiva, setCascadaEntradaActiva] = useState(false);
  const [idEntradaReservaPreparada, setIdEntradaReservaPreparada] = useState<string | null>(null);
  const tarjetaEntradaRef = useRef<ViewInstance>(null);
  const idTransicionIniciadaRef = useRef<string | null>(null);
  const temporizadorEntradaRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const montadoRef = useRef(true);
  const animacionMorphRef = useRef<Animated.CompositeAnimation | null>(null);
  const morphTarjeta = useAnimatedValue(0);

  const alLlegarTarjetaEntrada = useCallback(() => {
    if (!montadoRef.current) return;
    scrollReservasRef.current?.scrollToOffset({ offset: 0, animated: false });
    setVueloActivo(false);
    setOrigenVuelo(null);
    setDestinoVuelo(null);
    if (reducirMovimiento !== false) {
      morphTarjeta.setValue(1);
      setCascadaEntradaActiva(true);
      if (temporizadorEntradaRef.current) clearTimeout(temporizadorEntradaRef.current);
      temporizadorEntradaRef.current = setTimeout(() => {
        if (montadoRef.current) onEntradaReservaFinalizada?.();
        temporizadorEntradaRef.current = null;
      }, 1100);
      return;
    }
    const morph = Animated.timing(morphTarjeta, {
      toValue: 1,
      duration: 540,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animacionMorphRef.current = morph;
    morph.start(({ finished }) => {
      animacionMorphRef.current = null;
      if (!finished || !montadoRef.current) return;
      setCascadaEntradaActiva(true);
      if (temporizadorEntradaRef.current) clearTimeout(temporizadorEntradaRef.current);
      temporizadorEntradaRef.current = setTimeout(() => {
        if (montadoRef.current) onEntradaReservaFinalizada?.();
        temporizadorEntradaRef.current = null;
      }, 1950);
    });
  }, [morphTarjeta, onEntradaReservaFinalizada, reducirMovimiento, scrollReservasRef]);

  const medirTarjetaEntrada = useCallback(() => {
    const id = reservaEntradaId;
    if (!montadoRef.current || !activaPantalla || !id || reducirMovimiento === null || idTransicionIniciadaRef.current === id) return;
    const raiz = raizTransicionRef.current;
    const tarjeta = tarjetaEntradaRef.current;
    if (!raiz || !tarjeta) return;
    idTransicionIniciadaRef.current = id;
    morphTarjeta.setValue(0);
    setIdEntradaReservaPreparada(id);
    setCascadaEntradaActiva(false);
    setVueloActivo(false);
    setOrigenVuelo(null);
    setDestinoVuelo(null);
    scrollReservasRef.current?.scrollToOffset({ offset: 0, animated: false });
    requestAnimationFrame(() => {
      if (!montadoRef.current) return;
      raiz.measureInWindow((rx, ry) => {
        if (!montadoRef.current) return;
        tarjeta.measureInWindow((tx, ty, tw, th) => {
          if (!montadoRef.current) return;
          const origen = origenTransicionReserva
            ? { x: origenTransicionReserva.x - rx, y: origenTransicionReserva.y - ry }
            : { x: dimensionesRaiz.width / 2, y: Math.max(12, dimensionesRaiz.height - 32) };
          const destino = { x: tx - rx + tw / 2, y: ty - ry + th / 2 };
          if (reducirMovimiento === true) {
            morphTarjeta.setValue(1);
            alLlegarTarjetaEntrada();
            return;
          }
          setOrigenVuelo(origen);
          setDestinoVuelo(destino);
          setVueloActivo(true);
        });
      });
    });
  }, [
    reservaEntradaId, origenTransicionReserva, dimensionesRaiz, activaPantalla,
    reducirMovimiento, morphTarjeta, alLlegarTarjetaEntrada, raizTransicionRef, scrollReservasRef,
  ]);

  useEffect(() => {
    if (!reservaEntradaId) {
      idTransicionIniciadaRef.current = null;
      return;
    }
    if (!activaPantalla || reducirMovimiento === null) return;
    scrollReservasRef.current?.scrollToOffset({ offset: 0, animated: false });
    const frameMedicion = requestAnimationFrame(() => medirTarjetaEntrada());
    const salvavidas = setTimeout(() => {
      if (montadoRef.current && idTransicionIniciadaRef.current !== reservaEntradaId) {
        idTransicionIniciadaRef.current = reservaEntradaId;
        morphTarjeta.setValue(1);
        setIdEntradaReservaPreparada(reservaEntradaId);
        onEntradaReservaFinalizada?.();
      }
    }, 4500);
    return () => {
      cancelAnimationFrame(frameMedicion);
      clearTimeout(salvavidas);
    };
  }, [
    reservaEntradaId, activaPantalla, reducirMovimiento, medirTarjetaEntrada,
    morphTarjeta, onEntradaReservaFinalizada, scrollReservasRef,
  ]);

  useEffect(() => {
    montadoRef.current = true;
    return () => {
      montadoRef.current = false;
      if (temporizadorEntradaRef.current) clearTimeout(temporizadorEntradaRef.current);
      animacionMorphRef.current?.stop();
      animacionMorphRef.current = null;
    };
  }, []);

  return {
    reducirMovimiento,
    origenVuelo,
    destinoVuelo,
    vueloActivo,
    cascadaEntradaActiva,
    idEntradaReservaPreparada,
    tarjetaEntradaRef,
    morphTarjeta,
    alLlegarTarjetaEntrada,
    medirTarjetaEntrada,
  };
}
