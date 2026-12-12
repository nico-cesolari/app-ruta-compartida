// Archivo: mobile/src/presentation/hooks/useUbicacionAdjuntosChat.ts
import { useCallback, useRef, useState } from 'react';
import { Linking } from 'react-native';
import * as Location from 'expo-location';
import type { AlertarAdjuntoChat } from '../utils/PoliticaAdjuntosChat';
import { geocodificarDireccionChat } from '../services/GeocodificarDireccionChat';

export type DuracionUbicacionChat = '15m' | '1h' | 'viaje';

interface PuntoUbicacionChat {
  lat: number;
  lng: number;
}

interface Props {
  habilitarUbicaciones: boolean;
  permitirUbicacionTiempoReal: boolean;
  onEnviarUbicacion?: (ubicacion: PuntoUbicacionChat & { address: string }) => Promise<void> | void;
  onIniciarUbicacionTiempoReal?: (
    duracion: DuracionUbicacionChat,
    ubicacion: PuntoUbicacionChat,
  ) => Promise<void> | void;
  alertar: AlertarAdjuntoChat;
  cerrarMenu: () => Promise<void> | void;
}

/** Maneja permisos, geocodificación y confirmación de ubicaciones del chat. */
export function useUbicacionAdjuntosChat({
  habilitarUbicaciones,
  permitirUbicacionTiempoReal,
  onEnviarUbicacion,
  onIniciarUbicacionTiempoReal,
  alertar,
  cerrarMenu,
}: Props) {
  const [ubicacionCargando, setUbicacionCargando] = useState(false);
  const [previewUbicacion, setPreviewUbicacion] = useState(false);
  const [previewTiempoReal, setPreviewTiempoReal] = useState(false);
  const [punto, setPunto] = useState<PuntoUbicacionChat | null>(null);
  const [direccion, setDireccion] = useState('Buscando dirección…');
  const [duracion, setDuracion] = useState<DuracionUbicacionChat>('viaje');
  const consultaDireccionRef = useRef(0);

  const resolverDireccion = useCallback(async (lat: number, lng: number) => {
    const consulta = ++consultaDireccionRef.current;
    setDireccion('Buscando dirección…');
    const direccionResuelta = await geocodificarDireccionChat(lat, lng);
    if (consulta === consultaDireccionRef.current) setDireccion(direccionResuelta);
  }, []);

  const actualizarPunto = useCallback((siguiente: PuntoUbicacionChat) => {
    setPunto(siguiente);
    void resolverDireccion(siguiente.lat, siguiente.lng);
  }, [resolverDireccion]);

  const pedirPermisoUbicacion = useCallback(async () => {
    const permiso = await Location.requestForegroundPermissionsAsync();
    return permiso.status === 'granted';
  }, []);

  const compartirUbicacion = useCallback(async (enVivo: boolean) => {
    await cerrarMenu();
    if (!habilitarUbicaciones) {
      alertar('Ubicación no disponible', 'Esta opción todavía no está habilitada.');
      return;
    }
    if (enVivo && (!permitirUbicacionTiempoReal || !onIniciarUbicacionTiempoReal)) {
      alertar(
        'Ubicación en tiempo real',
        'La ubicación en tiempo real está disponible cerca de la hora del viaje, con una reserva confirmada.',
      );
      return;
    }

    try {
      if (!(await pedirPermisoUbicacion())) {
        alertar(
          'Permiso necesario',
          'Para compartir tu ubicación, habilitá el permiso mientras usás la app.',
          [
            { text: 'Cancelar', style: 'cancel' },
            { text: 'Abrir ajustes', onPress: () => { void Linking.openSettings(); } },
          ],
        );
        return;
      }

      setUbicacionCargando(true);
      const posicion = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      actualizarPunto({
        lat: posicion.coords.latitude,
        lng: posicion.coords.longitude,
      });
      if (enVivo) {
        setDuracion('viaje');
        setPreviewTiempoReal(true);
      } else {
        setPreviewUbicacion(true);
      }
    } catch (error) {
      alertar(
        'No se pudo obtener la ubicación',
        error instanceof Error ? error.message : 'Intentá nuevamente.',
      );
    } finally {
      setUbicacionCargando(false);
    }
  }, [
    actualizarPunto,
    alertar,
    cerrarMenu,
    habilitarUbicaciones,
    onIniciarUbicacionTiempoReal,
    pedirPermisoUbicacion,
    permitirUbicacionTiempoReal,
  ]);

  const confirmarUbicacion = useCallback(async () => {
    if (!punto || !onEnviarUbicacion) return;
    setUbicacionCargando(true);
    try {
      await onEnviarUbicacion({
        ...punto,
        address: direccion === 'Buscando dirección…'
          ? 'Ubicación compartida'
          : direccion,
      });
      setPreviewUbicacion(false);
    } catch (error) {
      alertar(
        'No se pudo enviar la ubicación',
        error instanceof Error ? error.message : 'Intentá de nuevo.',
      );
    } finally {
      setUbicacionCargando(false);
    }
  }, [alertar, direccion, onEnviarUbicacion, punto]);

  const confirmarTiempoReal = useCallback(async () => {
    if (!punto || !onIniciarUbicacionTiempoReal) return;
    setUbicacionCargando(true);
    try {
      await onIniciarUbicacionTiempoReal(duracion, punto);
      setPreviewTiempoReal(false);
    } catch (error) {
      const mensaje = error instanceof Error ? error.message : 'Intentá nuevamente.';
      if (
        mensaje.includes('Ajustes')
        || mensaje.includes('Siempre')
        || mensaje.includes('segundo plano')
      ) {
        alertar('Permiso necesario', mensaje, [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Abrir ajustes', onPress: () => { void Linking.openSettings(); } },
        ]);
      } else {
        alertar('No se pudo compartir', mensaje);
      }
    } finally {
      setUbicacionCargando(false);
    }
  }, [alertar, duracion, onIniciarUbicacionTiempoReal, punto]);

  return {
    ubicacionCargando,
    previewUbicacion,
    setPreviewUbicacion,
    previewTiempoReal,
    setPreviewTiempoReal,
    punto,
    direccion,
    duracion,
    setDuracion,
    actualizarPunto,
    compartirUbicacion,
    confirmarUbicacion,
    confirmarTiempoReal,
  };
}
