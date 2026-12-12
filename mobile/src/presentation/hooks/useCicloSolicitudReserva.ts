// Archivo: mobile/src/presentation/hooks/useCicloSolicitudReserva.ts
import { useCallback, useEffect, useRef, useState, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import { Animated, Dimensions, Easing } from 'react-native';
import type { Ride } from '../../modules/viajes';
import type { AccionEstadoReservaViaje } from '../../modules/reservas';
import type { MotivoViajeReserva } from '../../modules/reservas/domain/SolicitudReserva';
import type { PasajeroGuardadoDto, ViajeDto } from '../../data/datasources/ViajesApi';
import type { AmigoReservaDto as AmigoDto } from '../../modules/amigos/domain/Amistad';
import type { PasajeroReservaBorrador } from '../../modules/reservas';

interface OpcionesCicloReserva {
  dispatch: Dispatch<AccionEstadoReservaViaje>;
  enviandoRef: MutableRefObject<boolean>;
  reducirMovimiento: boolean | null;
  setPasajeros: Dispatch<SetStateAction<PasajeroReservaBorrador[]>>;
  obtenerPasajerosGuardados: () => Promise<PasajeroGuardadoDto[]>;
  obtenerAmigos: () => Promise<AmigoDto[]>;
  obtenerViaje: (viajeId: string) => Promise<ViajeDto>;
}

/** Coordina apertura/cierre de la hoja y la carga aislada de acompañantes guardados. */
export function useCicloSolicitudReserva({
  dispatch,
  enviandoRef,
  reducirMovimiento,
  setPasajeros,
  obtenerPasajerosGuardados,
  obtenerAmigos,
  obtenerViaje,
}: OpcionesCicloReserva) {
  const [pasoReserva, setPasoReserva] = useState<1 | 2 | 3 | 4>(1);
  const [viajaConMascotaReserva, setViajaConMascotaReserva] = useState(false);
  const [detalleMascotasReserva, setDetalleMascotasReserva] = useState('');
  const [viajaConBebeReserva, setViajaConBebeReserva] = useState(false);
  const [detalleBebesReserva, setDetalleBebesReserva] = useState('');
  const [confirmoCondicionesBebeReserva, setConfirmoCondicionesBebeReserva] = useState(false);
  const [motivoViajeReserva, setMotivoViajeReserva] = useState<MotivoViajeReserva | null>(null);
  const [detalleMotivoViajeReserva, setDetalleMotivoViajeReserva] = useState('');
  const [pasajerosGuardadosReserva, setPasajerosGuardadosReserva] = useState<PasajeroGuardadoDto[]>([]);
  const [amigosReserva, setAmigosReserva] = useState<AmigoDto[]>([]);
  const [cargandoPasajerosReserva, setCargandoPasajerosReserva] = useState(false);
  const [cargandoPlanoAsientos, setCargandoPlanoAsientos] = useState(false);
  const [errorPlanoAsientos, setErrorPlanoAsientos] = useState<string | null>(null);
  const [desplazamientoCierreReserva] = useState(() => new Animated.Value(0));
  const [opacidadCierreReserva] = useState(() => new Animated.Value(1));
  const consultaPasajerosRef = useRef(0);
  const viajePlanoActualRef = useRef<Ride | null>(null);
  const montadoRef = useRef(true);

  useEffect(() => {
    montadoRef.current = true;
    return () => {
      montadoRef.current = false;
      consultaPasajerosRef.current += 1;
      desplazamientoCierreReserva.stopAnimation();
      opacidadCierreReserva.stopAnimation();
    };
  }, [desplazamientoCierreReserva, opacidadCierreReserva]);

  const animarCierre = useCallback((): Promise<void> => new Promise(resolve => {
    if (reducirMovimiento === true) {
      resolve();
      return;
    }
    Animated.parallel([
      Animated.timing(desplazamientoCierreReserva, {
        toValue: Dimensions.get('window').height,
        duration: 280,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(opacidadCierreReserva, {
        toValue: 0,
        duration: 190,
        easing: Easing.in(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start(() => resolve());
  }), [desplazamientoCierreReserva, opacidadCierreReserva, reducirMovimiento]);

  /** Recupera el plano autoritativo que también consume la pantalla de modificación. */
  const cargarPlanoAsientos = useCallback(async (viaje: Ride, consulta: number) => {
    setCargandoPlanoAsientos(true);
    setErrorPlanoAsientos(null);
    try {
      const detalle = await obtenerViaje(viaje.id);
      if (!montadoRef.current || consulta !== consultaPasajerosRef.current) return;

      // La búsqueda liviana omite layout_asientos; el detalle devuelve la distribución
      // guardada en el servidor y el estado de plazas calculado para el viaje actual.
      const viajeActualizado: Ride = {
        ...viaje,
        vehiculoMarcaModelo: detalle.vehiculo_marca_modelo ?? viaje.vehiculoMarcaModelo,
        tipoVehiculo: detalle.tipo_vehiculo ?? viaje.tipoVehiculo,
        asientosTotales: detalle.asientos_totales ?? viaje.asientosTotales,
        layoutAsientos: detalle.layout_asientos?.length ? detalle.layout_asientos : undefined,
        asientosLibres: detalle.asientos_disponibles ?? viaje.asientosLibres,
        asientosOcupados: detalle.asientos_ocupados ?? [],
        asientosOcupadosConductor: detalle.asientos_ocupados_conductor ?? [],
        asientosNoDisponibles: detalle.asientos_no_disponibles ?? [],
        asientosReservados: detalle.asientos_reservados ?? [],
        asientosReservadosPendientes: detalle.asientos_reservados_pendientes ?? [],
        asientosBloqueados: detalle.asientos_bloqueados ?? detalle.asientos_ocupados ?? [],
      };
      dispatch({ tipo: 'actualizar-viaje', viaje: viajeActualizado });
    } catch {
      if (montadoRef.current && consulta === consultaPasajerosRef.current) {
        setErrorPlanoAsientos('No pudimos cargar la distribución exacta de este vehículo. Revisá tu conexión e intentá de nuevo.');
      }
    } finally {
      if (montadoRef.current && consulta === consultaPasajerosRef.current) {
        setCargandoPlanoAsientos(false);
      }
    }
  }, [dispatch, obtenerViaje]);

  const abrirSolicitud = useCallback((viaje: Ride) => {
    if (enviandoRef.current) return;
    const consulta = ++consultaPasajerosRef.current;
    desplazamientoCierreReserva.stopAnimation();
    opacidadCierreReserva.stopAnimation();
    setPasoReserva(1);
    desplazamientoCierreReserva.setValue(0);
    opacidadCierreReserva.setValue(1);
    setPasajeros([]);
    setViajaConMascotaReserva(false);
    setDetalleMascotasReserva('');
    setViajaConBebeReserva(false);
    setDetalleBebesReserva('');
    setConfirmoCondicionesBebeReserva(false);
    setMotivoViajeReserva(null);
    setDetalleMotivoViajeReserva('');
    viajePlanoActualRef.current = viaje;
    dispatch({ tipo: 'abrir', viaje, metodoPago: null });
    setCargandoPasajerosReserva(true);
    setCargandoPlanoAsientos(true);
    setErrorPlanoAsientos(null);
    void cargarPlanoAsientos(viaje, consulta);

    void Promise.all([
      obtenerPasajerosGuardados().catch(() => []),
      obtenerAmigos().catch(() => []),
    ]).then(([guardados, amigos]) => {
      if (!montadoRef.current || consulta !== consultaPasajerosRef.current) return;
      setPasajerosGuardadosReserva(guardados);
      setAmigosReserva(amigos);
    }).finally(() => {
      if (montadoRef.current && consulta === consultaPasajerosRef.current) {
        setCargandoPasajerosReserva(false);
      }
    });
  }, [
    dispatch, enviandoRef, desplazamientoCierreReserva, opacidadCierreReserva,
    setPasajeros, obtenerPasajerosGuardados, obtenerAmigos, cargarPlanoAsientos,
  ]);

  /** Reintenta la lectura detallada sin cerrar ni reiniciar la solicitud. */
  const reintentarCargarPlanoAsientos = useCallback(() => {
    const viaje = viajePlanoActualRef.current;
    const consulta = consultaPasajerosRef.current;
    if (!viaje || !montadoRef.current || enviandoRef.current) return;
    void cargarPlanoAsientos(viaje, consulta);
  }, [cargarPlanoAsientos, enviandoRef]);

  const cerrarSolicitud = useCallback(async () => {
    if (enviandoRef.current) return;
    const consulta = ++consultaPasajerosRef.current;
    await animarCierre();
    if (!montadoRef.current || consulta !== consultaPasajerosRef.current) return;
    setCargandoPasajerosReserva(false);
    setCargandoPlanoAsientos(false);
    setErrorPlanoAsientos(null);
    viajePlanoActualRef.current = null;
    dispatch({ tipo: 'cerrar' });
  }, [animarCierre, dispatch, enviandoRef]);

  return {
    pasoReserva, setPasoReserva,
    viajaConMascotaReserva, setViajaConMascotaReserva,
    detalleMascotasReserva, setDetalleMascotasReserva,
    viajaConBebeReserva, setViajaConBebeReserva,
    detalleBebesReserva, setDetalleBebesReserva,
    confirmoCondicionesBebeReserva, setConfirmoCondicionesBebeReserva,
    motivoViajeReserva, setMotivoViajeReserva,
    detalleMotivoViajeReserva, setDetalleMotivoViajeReserva,
    pasajerosGuardadosReserva, amigosReserva, cargandoPasajerosReserva,
    cargandoPlanoAsientos, errorPlanoAsientos, reintentarCargarPlanoAsientos,
    desplazamientoCierreReserva, opacidadCierreReserva,
    animarCierrePanelReserva: animarCierre,
    abrirSolicitudReserva: abrirSolicitud,
    cerrarSolicitudReserva: cerrarSolicitud,
  };
}
