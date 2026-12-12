// Archivo: mobile/src/presentation/hooks/useEstadoTecladoChat.ts
import { useEffect, useState, type MutableRefObject } from 'react';
import { Dimensions, Keyboard, Platform, type FlatList } from 'react-native';

interface OpcionesEstadoTecladoChat<TItem> {
  fijarUltimoMensaje: () => void;
  estaEnUltimoMensajeRef: MutableRefObject<boolean>;
  listaMensajesRef: MutableRefObject<FlatList<TItem> | null>;
}

/** Coordina altura/visibilidad del teclado y mantiene el final del chat a la vista. */
export function useEstadoTecladoChat<TItem>({
  fijarUltimoMensaje,
  estaEnUltimoMensajeRef,
  listaMensajesRef,
}: OpcionesEstadoTecladoChat<TItem>) {
  const [inputEnfocado, setInputEnfocado] = useState(false);
  const [tecladoVisible, setTecladoVisible] = useState(false);
  const [alturaTeclado, setAlturaTeclado] = useState(0);

  useEffect(() => {
    const actualizarAltura = (evento: {
      endCoordinates: { screenY: number; height: number };
    }) => {
      const altura = Platform.OS === 'ios'
        ? Math.max(0, Dimensions.get('screen').height - evento.endCoordinates.screenY)
        : evento.endCoordinates.height;
      setAlturaTeclado(altura);
      setTecladoVisible(altura > 0);
      if (altura > 0 && estaEnUltimoMensajeRef.current) {
        fijarUltimoMensaje();
      }
    };

    const mostrar = Keyboard.addListener('keyboardDidShow', actualizarAltura);
    // iOS puede cambiar el marco del teclado al girar el equipo sin desmontar el chat.
    const cambiarMarco = Platform.OS === 'ios'
      ? Keyboard.addListener('keyboardDidChangeFrame', actualizarAltura)
      : undefined;

    const ocultar = Keyboard.addListener('keyboardDidHide', () => {
      setAlturaTeclado(0);
      setTecladoVisible(false);
      if (estaEnUltimoMensajeRef.current) {
        requestAnimationFrame(() => {
          if (estaEnUltimoMensajeRef.current) {
            listaMensajesRef.current?.scrollToOffset({ offset: 0, animated: false });
          }
        });
      }
    });

    return () => {
      mostrar.remove();
      cambiarMarco?.remove();
      ocultar.remove();
    };
  }, [estaEnUltimoMensajeRef, fijarUltimoMensaje, listaMensajesRef]);

  return {
    inputEnfocado,
    setInputEnfocado,
    tecladoVisible,
    alturaTeclado,
  };
}
