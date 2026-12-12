// Archivo: mobile/src/presentation/hooks/useCicloVidaPantallaInicio.ts
import { useEffect, useRef, type Dispatch, type RefObject, type SetStateAction } from 'react';
import { Keyboard, type FlatList } from 'react-native';
import type { Ride } from '../../modules/viajes';
import type { useRides } from '../../modules/viajes';

/** Agrupa los efectos ligados al foco y a las capacidades del dispositivo en Inicio. */
interface OpcionesCicloVidaPantallaInicio {
  activa: boolean;
  solicitudVolverArriba: number;
  listaRef: RefObject<FlatList<Ride> | null>;
  recargar: ReturnType<typeof useRides>['recargar'];
  reintentarRoles: () => Promise<void>;
  setAlturaTecladoSelector: Dispatch<SetStateAction<number>>;
  limpiarTemporizadoresOrigen: () => void;
}

/**
 * Refresca Inicio una sola vez al recuperar el foco y administra las suscripciones
 * globales del teclado y la limpieza de la secuencia de origen.
 */
export function useCicloVidaPantallaInicio({
  activa,
  solicitudVolverArriba,
  listaRef,
  recargar,
  reintentarRoles,
  setAlturaTecladoSelector,
  limpiarTemporizadoresOrigen,
}: OpcionesCicloVidaPantallaInicio): void {
  const pantallaEstabaActiva = useRef(false);
  const ultimaSolicitudVolverArribaRef = useRef(solicitudVolverArriba);

  useEffect(() => {
    if (solicitudVolverArriba === ultimaSolicitudVolverArribaRef.current) return;
    ultimaSolicitudVolverArribaRef.current = solicitudVolverArriba;
    listaRef.current?.scrollToOffset({ offset: 0, animated: true });
  }, [solicitudVolverArriba, listaRef]);

  useEffect(() => {
    if (!activa) {
      pantallaEstabaActiva.current = false;
      return;
    }
    if (pantallaEstabaActiva.current) return;
    pantallaEstabaActiva.current = true;
    void recargar(undefined, true);
    void reintentarRoles();
  }, [activa, recargar, reintentarRoles]);

  useEffect(() => {
    const suscripcionMostrar = Keyboard.addListener('keyboardDidShow', evento => {
      setAlturaTecladoSelector(evento.endCoordinates.height);
    });
    const suscripcionOcultar = Keyboard.addListener('keyboardDidHide', () => {
      setAlturaTecladoSelector(0);
    });

    return () => {
      suscripcionMostrar.remove();
      suscripcionOcultar.remove();
    };
  }, [setAlturaTecladoSelector]);

  useEffect(() => () => {
    limpiarTemporizadoresOrigen();
  }, [limpiarTemporizadoresOrigen]);
}
