// Archivo: mobile/src/presentation/hooks/useNavegacionConversacionesChat.ts
// ¿Para qué sirve? Controla la navegación y el ciclo de vida de la conversación visible.
// ¿Qué hace? Centraliza selección, reseteos, invalidación de consultas y transición de vistas.

import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing } from 'react-native';
import type { TipoConversacionChat } from '../../modules/mensajeria';
import type { MensajeChatDto } from './useColaMensajesOffline';

interface OpcionesNavegacionChat {
  conversacionInicial?: string;
  conversacionAmigoInicial?: string;
  dentroTab: boolean;
  onAbrirChatExterno?: (id: string, tipo: TipoConversacionChat) => void;
  onVolverAListaExterno?: () => void;
}

/**
 * Mantiene las referencias que invalidan respuestas de una conversación anterior.
 * Cada cambio de destino invalida lecturas y paginaciones pendientes.
 */
export function useNavegacionConversacionesChat({
  conversacionInicial,
  conversacionAmigoInicial,
  dentroTab,
  onAbrirChatExterno,
  onVolverAListaExterno,
}: OpcionesNavegacionChat) {
  const [busquedaConversaciones, setBusquedaConversaciones] = useState('');
  const [activa, setActiva] = useState<string | null>(
    conversacionAmigoInicial ?? conversacionInicial ?? null,
  );
  const [tipoConversacion, setTipoConversacion] = useState<TipoConversacionChat>(
    conversacionAmigoInicial ? 'amigo' : 'viaje',
  );
  const [tipoLista, setTipoLista] = useState<TipoConversacionChat>(
    conversacionAmigoInicial ? 'amigo' : 'viaje',
  );
  const [mensajes, setMensajes] = useState<MensajeChatDto[]>([]);
  const [hayMasMensajes, setHayMasMensajes] = useState(true);
  const [cargandoMensajes, setCargandoMensajes] = useState(true);
  const [cargandoAnteriores, setCargandoAnteriores] = useState(false);
  const [opacidadVista] = useState(() => new Animated.Value(1));
  const [desplazamientoVista] = useState(() => new Animated.Value(0));

  const conversacionActivaRef = useRef({ id: activa, tipo: tipoConversacion });
  const montadaChatRef = useRef(true);
  const consultaMensajesRef = useRef(0);
  const generacionConversacionRef = useRef(0);
  const consultaAnterioresRef = useRef(0);
  const cargandoAnterioresRef = useRef(false);
  const direccionVista = useRef(1);

  useEffect(() => {
    montadaChatRef.current = true;
    return () => {
      montadaChatRef.current = false;
      consultaMensajesRef.current += 1;
      generacionConversacionRef.current += 1;
      consultaAnterioresRef.current += 1;
      cargandoAnterioresRef.current = false;
    };
  }, []);

  useEffect(() => {
    conversacionActivaRef.current = { id: activa, tipo: tipoConversacion };
    // Un nuevo ciclo invalida las cargas y paginaciones de la visita anterior.
    generacionConversacionRef.current += 1;
    consultaMensajesRef.current += 1;
    consultaAnterioresRef.current += 1;
    cargandoAnterioresRef.current = false;
  }, [activa, tipoConversacion]);

  useEffect(() => {
    opacidadVista.setValue(0);
    desplazamientoVista.setValue(direccionVista.current * 16);
    const animacion = Animated.parallel([
      Animated.timing(opacidadVista, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(desplazamientoVista, {
        toValue: 0,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    animacion.start();
    return () => animacion.stop();
  }, [activa, opacidadVista, desplazamientoVista]);

  /** Aplica la conversación inicial sin reiniciar un destino que ya está visible. */
  const aplicarEntradaInicial = useCallback((id: string, tipo: TipoConversacionChat) => {
    const cambiaConversacion = conversacionActivaRef.current.id !== id
      || conversacionActivaRef.current.tipo !== tipo;
    if (cambiaConversacion) {
      setHayMasMensajes(true);
      setCargandoAnteriores(false);
      consultaAnterioresRef.current += 1;
      cargandoAnterioresRef.current = false;
      setCargandoMensajes(true);
      setMensajes([]);
    }

    setActiva(id);
    setTipoConversacion(tipo);
    setTipoLista(tipo);
  }, []);

  /** Abre un chat externo o cambia el destino de la pantalla y limpia su contenido anterior. */
  const abrirConversacion = useCallback((id: string, tipo: TipoConversacionChat) => {
    if (dentroTab && onAbrirChatExterno) {
      onAbrirChatExterno(id, tipo);
      return;
    }
    direccionVista.current = 1;
    setHayMasMensajes(true);
    consultaAnterioresRef.current += 1;
    cargandoAnterioresRef.current = false;
    setCargandoAnteriores(false);
    setCargandoMensajes(true);
    setMensajes([]);
    setTipoConversacion(tipo);
    setActiva(id);
  }, [dentroTab, onAbrirChatExterno]);

  /** Vuelve a la lista o delega el cierre al navegador si el chat está presentado externamente. */
  const volverALista = useCallback(() => {
    if (onVolverAListaExterno) {
      onVolverAListaExterno();
      return;
    }
    direccionVista.current = -1;
    consultaAnterioresRef.current += 1;
    cargandoAnterioresRef.current = false;
    setCargandoAnteriores(false);
    setActiva(null);
    setMensajes([]);
    setCargandoMensajes(false);
  }, [onVolverAListaExterno]);

  return {
    busquedaConversaciones,
    setBusquedaConversaciones,
    activa,
    setActiva,
    tipoConversacion,
    setTipoConversacion,
    tipoLista,
    setTipoLista,
    mensajes,
    setMensajes,
    hayMasMensajes,
    setHayMasMensajes,
    cargandoMensajes,
    setCargandoMensajes,
    cargandoAnteriores,
    setCargandoAnteriores,
    conversacionActivaRef,
    montadaChatRef,
    consultaMensajesRef,
    generacionConversacionRef,
    consultaAnterioresRef,
    cargandoAnterioresRef,
    direccionVista,
    opacidadVista,
    desplazamientoVista,
    aplicarEntradaInicial,
    abrirConversacion,
    volverALista,
  };
}
