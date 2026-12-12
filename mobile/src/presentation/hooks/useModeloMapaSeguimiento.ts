// Archivo: mobile/src/presentation/hooks/useModeloMapaSeguimiento.ts
/**
 * Calcula el modelo visual del mapa y coordina la cámara y el marcador animado.
 * No conoce permisos, transporte ni acciones del viaje.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Easing } from 'react-native';
import MapView, { AnimatedRegion, type Region } from 'react-native-maps';
import type { SeguimientoViajeDto, ViajeDto } from '../../data/datasources/ViajesApi';
import {
  calcularRumbo,
  calcularRumboVehiculo,
  decodificarPolyline,
  rumboAngularCorto,
  prepararPuntosRuta,
  calcularRegionMapa,
  type CoordenadaMapa,
} from '../../modules/viajes';

const DURACION_ANIMACION_AUTO_MS = 1000;
const TIMEOUT_SIN_SENAL_MS = 30_000;

interface Props {
  viajeId: string;
  viaje: ViajeDto | null;
  seguimiento: SeguimientoViajeDto | null;
  activo: boolean;
  reducirMovimiento: boolean;
  sheetExpandido: boolean;
}

/** Mantiene los datos del mapa y evita mezclar su ciclo con los controles del viaje. */
export function useModeloMapaSeguimiento({
  viajeId,
  viaje,
  seguimiento,
  activo,
  reducirMovimiento,
  sheetExpandido,
}: Props) {
  const [ahora, setAhora] = useState(() => Date.now());
  const [mapaMovido, setMapaMovido] = useState(false);
  const [rumboMarcador, setRumboMarcador] = useState(0);
  const mapRef = useRef<MapView | null>(null);
  const marcadorInicializado = useRef(false);
  const marcadorGPSInicializado = useRef(false);
  const ultimaPosicionRef = useRef<(CoordenadaMapa & { rumbo: number }) | null>(null);
  const rumboActualRef = useRef(0);
  const ajusteInicialHecho = useRef(false);
  const [animatedCoordinate] = useState(() => new AnimatedRegion({
    latitude: -32.4075,
    longitude: -63.2402,
    latitudeDelta: 0,
    longitudeDelta: 0,
  }));

  useEffect(() => {
    if (!activo) return;
    const intervalo = setInterval(() => setAhora(Date.now()), 5000);
    return () => clearInterval(intervalo);
  }, [activo]);

  useEffect(() => {
    marcadorInicializado.current = false;
    marcadorGPSInicializado.current = false;
    ultimaPosicionRef.current = null;
    rumboActualRef.current = 0;
    ajusteInicialHecho.current = false;
    setMapaMovido(false);
    setRumboMarcador(0);
    animatedCoordinate.setValue({
      latitude: -32.4075,
      longitude: -63.2402,
      latitudeDelta: 0,
      longitudeDelta: 0,
    });
  }, [viajeId, animatedCoordinate]);

  const puntoConductor = viaje?.estado !== 'finalizado'
    && seguimiento?.latitud != null
    && seguimiento?.longitud != null
    ? { latitude: seguimiento.latitud, longitude: seguimiento.longitud }
    : null;
  const puntoOrigen = viaje?.origen_latitud != null && viaje?.origen_longitud != null
    ? { latitude: viaje.origen_latitud, longitude: viaje.origen_longitud }
    : null;
  const puntoDestino = viaje?.destino_latitud != null && viaje?.destino_longitud != null
    ? { latitude: viaje.destino_latitud, longitude: viaje.destino_longitud }
    : null;
  const puntoAuto = viaje?.estado !== 'finalizado'
    ? (puntoConductor ?? (!activo ? puntoOrigen : null))
    : null;
  const latitudAuto = puntoAuto?.latitude;
  const longitudAuto = puntoAuto?.longitude;
  const latitudConductor = puntoConductor?.latitude;
  const longitudConductor = puntoConductor?.longitude;
  const latitudDestino = puntoDestino?.latitude;
  const longitudDestino = puntoDestino?.longitude;
  const autoDisponible = latitudAuto != null && longitudAuto != null;
  const conductorDisponible = latitudConductor != null && longitudConductor != null;
  const destinoDisponible = latitudDestino != null && longitudDestino != null;
  const puntosRuta = useMemo(() => prepararPuntosRuta({
    polyline: seguimiento?.polyline,
    puntoAuto: latitudAuto != null && longitudAuto != null
      ? { latitude: latitudAuto, longitude: longitudAuto }
      : null,
    puntoOrigen: viaje?.origen_latitud != null && viaje?.origen_longitud != null
      ? { latitude: viaje.origen_latitud, longitude: viaje.origen_longitud }
      : null,
    puntoDestino: viaje?.destino_latitud != null && viaje?.destino_longitud != null
      ? { latitude: viaje.destino_latitud, longitude: viaje.destino_longitud }
      : null,
  }), [
    seguimiento?.polyline,
    latitudAuto,
    longitudAuto,
    viaje?.origen_latitud,
    viaje?.origen_longitud,
    viaje?.destino_latitud,
    viaje?.destino_longitud,
  ]);
  // Solo una polyline del proveedor vial describe las curvas reales de las calles.
  // La línea recta de respaldo se mantiene para contexto visual, pero no se usa como ruta real.
  const puntosRutaReal = useMemo(() => {
    if (!seguimiento?.polyline) return [];
    try {
      const puntos = decodificarPolyline(seguimiento.polyline);
      return puntos.length >= 2 ? puntos : [];
    } catch {
      return [];
    }
  }, [seguimiento?.polyline]);

  const region: Region = calcularRegionMapa({
    puntoAuto,
    puntoDestino,
    puntoOrigen,
  });

  // AnimatedRegion interpola coordenadas y rumbo para evitar saltos del vehículo.
  useEffect(() => {
    if (!autoDisponible) return;
    const coordenada = { latitude: latitudAuto!, longitude: longitudAuto! };
    const anterior = marcadorGPSInicializado.current ? ultimaPosicionRef.current : null;
    // La cámara no participa del rumbo. Priorizamos la polyline vial real;
    // sin ella, el GPS indica el sentido de marcha en vez de apuntar a una línea recta.
    const rumboRespaldo = puntosRuta.length >= 2
      ? calcularRumbo(puntosRuta[0], puntosRuta[puntosRuta.length - 1])
      : null;
    const rumboMedido = calcularRumboVehiculo(
      puntosRutaReal,
      coordenada,
      seguimiento?.rumbo,
      anterior,
      rumboActualRef.current,
      rumboRespaldo,
    );
    const rumboSuavizado = anterior
      ? rumboAngularCorto(rumboActualRef.current, rumboMedido)
      : rumboMedido;
    rumboActualRef.current = rumboSuavizado;
    setRumboMarcador(rumboSuavizado);

    if (
      !marcadorInicializado.current
      || reducirMovimiento
      || !conductorDisponible
      || !marcadorGPSInicializado.current
    ) {
      animatedCoordinate.setValue({ ...coordenada, latitudeDelta: 0, longitudeDelta: 0 });
    } else {
      animatedCoordinate.timing({
        ...coordenada,
        latitudeDelta: 0,
        longitudeDelta: 0,
        // RN 0.86 exige el valor actual en la configuración de AnimatedRegion.
        toValue: animatedCoordinate.latitude,
        duration: DURACION_ANIMACION_AUTO_MS,
        easing: Easing.linear,
        useNativeDriver: false,
      }).start();
    }

    ultimaPosicionRef.current = { ...coordenada, rumbo: rumboSuavizado };
    marcadorInicializado.current = true;
    if (conductorDisponible) marcadorGPSInicializado.current = true;
  }, [
    latitudAuto,
    longitudAuto,
    latitudConductor,
    longitudConductor,
    seguimiento?.rumbo,
    puntosRuta,
    puntosRutaReal,
    reducirMovimiento,
    animatedCoordinate,
    autoDisponible,
    conductorDisponible,
  ]);

  const recentrarMapa = useCallback(() => {
    const coordenadas: CoordenadaMapa[] = [];
    if (autoDisponible) coordenadas.push({ latitude: latitudAuto!, longitude: longitudAuto! });
    if (destinoDisponible) coordenadas.push({ latitude: latitudDestino!, longitude: longitudDestino! });
    if (!mapRef.current || !coordenadas.length) return;

    if (coordenadas.length > 1) {
      mapRef.current.fitToCoordinates(coordenadas, {
        edgePadding: { top: 110, right: 34, bottom: sheetExpandido ? 440 : 250, left: 34 },
        animated: !reducirMovimiento,
      });
    } else {
      mapRef.current.animateToRegion(region, reducirMovimiento ? 0 : 350);
    }
    setMapaMovido(false);
  }, [
    latitudAuto,
    longitudAuto,
    latitudDestino,
    longitudDestino,
    autoDisponible,
    destinoDisponible,
    region,
    sheetExpandido,
    reducirMovimiento,
  ]);

  useEffect(() => {
    if (
      ajusteInicialHecho.current
      || (!autoDisponible && !destinoDisponible)
      || (activo && !conductorDisponible && destinoDisponible)
    ) return;

    const temporizador = setTimeout(() => {
      ajusteInicialHecho.current = true;
      recentrarMapa();
    }, 450);
    return () => clearTimeout(temporizador);
  }, [
    latitudAuto,
    longitudAuto,
    latitudDestino,
    longitudDestino,
    latitudConductor,
    longitudConductor,
    autoDisponible,
    conductorDisponible,
    destinoDisponible,
    activo,
    recentrarMapa,
  ]);

  const haceMasDe30Segundos = Boolean(
    activo
    && seguimiento?.actualizado
    && Number.isFinite(new Date(seguimiento.actualizado).getTime())
    && ahora - new Date(seguimiento.actualizado).getTime() > TIMEOUT_SIN_SENAL_MS,
  );
  const fuenteRecta = seguimiento?.fuente_eta === 'estimacion_en_linea_recta';

  return {
    ahora,
    mapaMovido,
    setMapaMovido,
    rumboMarcador,
    mapRef,
    animatedCoordinate,
    puntoConductor,
    puntoOrigen,
    puntoDestino,
    puntoAuto,
    autoDisponible,
    conductorDisponible,
    destinoDisponible,
    puntosRuta,
    region,
    recentrarMapa,
    haceMasDe30Segundos,
    fuenteRecta,
  };
}
