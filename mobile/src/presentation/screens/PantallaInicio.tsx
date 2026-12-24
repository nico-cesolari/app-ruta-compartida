// Archivo: mobile/src/presentation/screens/PantallaInicio.tsx
/** Coordina la búsqueda de viajes, resultados y accesos principales del pasajero. */
// El conteo se anuncia solo para los parámetros de la última búsqueda completada.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import ReanimatedAnimated, { FadeIn } from 'react-native-reanimated';
import {
  Animated,
  PanResponder,
  FlatList,
  Pressable,
  ActivityIndicator,
  Text,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import type { BorradorAlertaRuta } from '../navigation/TiposNavegacion';
import { colors, radius, spacing } from '../../core/theme/theme';
import { localidadVisible } from '../../core/utils/localidad';
import { combinarNombresEventosWhatsapp } from '../../core/utils/MensajeCompartirViajeWhatsapp';
import * as Haptics from 'expo-haptics';
import type { Ride, RolViajes } from '../../modules/viajes';
import { prepararSugerenciasLocalidadInicio, prepararViajesParaListado } from '../../modules/viajes';
import { useRides, TripCard, TripCardSkeleton } from '../../modules/viajes';
import type { SolicitudCreada, EstadoSolicitudReserva } from '../../modules/reservas';

import type { LocalidadArgentina } from '../../modules/localidades';
import { BotonAccion } from '../components/BotonAccion';
import { Icono } from '../components/Icono';
import { HojaInferior } from '../components/HojaInferior';
import { ScreenContainer } from '../components/ScreenContainer';
import { useDialogosAplicacion } from '../hooks/useDialogosAplicacion';
import { useAuth } from '../context/AuthContext';
import { useIdioma } from '../context/IdiomaContext';
import { useLocalidadesRecientes } from '../hooks/useLocalidadesRecientes';
import { useBusquedasRecientes } from '../hooks/useBusquedasRecientes';
import { useCalificacionesPendientes } from '../hooks/useCalificacionesPendientes';
import { useIndicadoresInicio } from '../hooks/useIndicadoresInicio';
import { useEstadoSolicitudesViajes } from '../hooks/useEstadoSolicitudesViajes';
import { useResumenConductorInicio } from '../hooks/useResumenConductorInicio';
import { useResultadosBusquedaInicio } from '../hooks/useResultadosBusquedaInicio';
import { useAnimacionesRutaInicio } from '../hooks/useAnimacionesRutaInicio';
import { useSecuenciaOrigenInicio } from '../hooks/useSecuenciaOrigenInicio';
import { useBuscarViajesInicio } from '../hooks/useBuscarViajesInicio';
import { useServiciosInicio } from '../hooks/useServiciosInicio';
import { useCompartirViajeWhatsapp } from '../hooks/useCompartirViajeWhatsapp';
import { useCompartirAlertaWhatsapp } from '../hooks/useCompartirAlertaWhatsapp';
import { useCicloVidaPantallaInicio } from '../hooks/useCicloVidaPantallaInicio';
import { usePreferenciaMovimientoReducido } from '../hooks/usePreferenciaMovimientoReducido';
import { useEstadoReservaInicio } from '../hooks/useEstadoReservaInicio';
import { useFlujoReservaInicio } from '../hooks/useFlujoReservaInicio';
import { useRechazoRutaInicio } from '../hooks/useRechazoRutaInicio';
import { useSeleccionLocalidadInicio } from '../hooks/useSeleccionLocalidadInicio';
import { resolverFechaSalidaAlerta } from '../../modules/viajes/application/ResolverFechaSalidaAlerta';
import { useIntercambiarRutaInicio } from '../hooks/useIntercambiarRutaInicio';
import { limpiarFiltrosInicio } from '../utils/LimpiarFiltrosInicio';
import { useRepetirBusquedaRecienteInicio } from '../hooks/useRepetirBusquedaRecienteInicio';
import { useFormularioBusquedaInicio } from '../hooks/useFormularioBusquedaInicio';
import { ContenidoPrincipalInicio } from '../components/inicio/ContenidoPrincipalInicio';
import { RutasMasSolicitadasConductor } from '../components/inicio/RutasMasSolicitadasConductor';
import { BloqueEntradaHome } from '../components/transiciones/BloqueEntradaHome';
import { ModalesInicio } from '../components/inicio/ModalesInicio';
import { AtajosSection, type DisponibilidadAtajos } from '../components/atajos/AtajosSection';
import type { IdAtajo } from '../components/atajos/configuracionAtajos';

import { EstadoListaViajesInicio } from '../components/inicio/EstadoListaViajesInicio';
import { styles } from '../styles/PantallaInicio.styles';
import { obtenerElementosDePagina } from '../utils/Paginacion';

const COLORES_FLUJO_RUTA = {
  naranja: colors.primaryAction,
  naranjaSuave: colors.primarySoft,
  azul: colors.ink,
  borde: colors.border,
  atenuacionOrigen: colors.overlayLight,
  atenuacionDestino: colors.overlay,
} as const;
interface Props {
  onSolicitarPaquete: (viaje: Ride) => void;
  onAbrirNotificaciones: () => void;
  onVerTodosEventos: () => void;
  onAbrirPerfilPublico: (usuarioId: string) => void;
  onReservaConfirmada: (viaje: Ride, asientos: number, estadoSolicitud: EstadoSolicitudReserva, solicitud: SolicitudCreada) => void;
  onSeguirViaje: (viajeId: string) => void;
  onPublicarViaje: () => void;
  onVerMisReservas: () => void;
  onAbrirSolicitudesViaje: (borrador?: BorradorAlertaRuta) => void;
  onVerMisViajes?: () => void;
  onAdministrarAsientosProximoViaje?: () => void;
  onCobrarQrViaje?: (viajeId: string) => void;
  onAbrirMisPaquetes?: () => void;
  onAbrirVehiculos?: () => void;
  onAbrirMetodosCobro?: () => void;
  onAbrirMetodosPago?: () => void;
  onAbrirActividades?: () => void;
  onAbrirHabilitacionConductor?: () => void;
  roles: RolViajes[];
  rolesHabilitados: RolViajes[];
  modoActivo: 'pasajero' | 'conductor';
  onCambiarModo: (rol: 'pasajero' | 'conductor') => void;
  rolesCargando: boolean;
  rolesError: string | null;
  onReintentarRoles: () => Promise<void>;
  activaPantalla?: boolean;
  solicitudVolverArriba?: number;
  inicioEntradaHome: number | null;
  onDatosInicialesListos: () => void;
}

const ELEMENTOS_POR_PAGINA_RESULTADOS = 10;



export function HomeScreen({
  onSolicitarPaquete,
  onAbrirNotificaciones,
  onVerTodosEventos,
  onAbrirPerfilPublico,
  onReservaConfirmada,
  onSeguirViaje,
  onPublicarViaje,
  onVerMisReservas,
  onAbrirSolicitudesViaje,
  onVerMisViajes,
  onAdministrarAsientosProximoViaje,
  onCobrarQrViaje,
  onAbrirMisPaquetes,
  onAbrirVehiculos,
  onAbrirMetodosCobro,
  onAbrirMetodosPago,
  onAbrirActividades,
  onAbrirHabilitacionConductor,
  roles,
  rolesHabilitados,
  modoActivo,
  onCambiarModo,
  rolesCargando,
  rolesError,
  onReintentarRoles,
  activaPantalla = true,
  solicitudVolverArriba = 0,
  inicioEntradaHome,
  onDatosInicialesListos,
}: Props) {
  const { alertar, renderDialogo, renderToast } = useDialogosAplicacion();
  const { t } = useIdioma();
  const [generandoAlerta, setGenerandoAlerta] = useState(false);
  const [alertaGenerada, setAlertaGenerada] = useState<{
    origen: string;
    destino: string;
    fecha: string;
    eventoNombre: string | null;
    conductoresNotificados: number;
  } | null>(null);
  const generandoAlertaRef = useRef(false);
  const [cicloAnimacionBusqueda, setCicloAnimacionBusqueda] = useState(0);
  const idsTarjetasAnimadasRef = useRef(new Set<string>());
  const animarTarjetasEnBusquedaRef = useRef(false);
  const { usuario } = useAuth();
  const servicios = useServiciosInicio();
  const crearSolicitudViaje = servicios.crearSolicitudViaje;
  const dominioEnlacesWhatsapp = (
    Constants.expoConfig?.extra?.appLinks as { domain?: string } | undefined
  )?.domain?.trim() ?? '';
  const { compartiendoViajeId, compartirViaje } = useCompartirViajeWhatsapp({
    dominio: dominioEnlacesWhatsapp,
    crearEnlace: servicios.crearEnlaceCompartirViaje,
    mostrarError: alertar,
  });
  const {
    compartiendoWhatsapp: compartiendoAlertaWhatsapp,
    compartirAlertaWhatsapp,
  } = useCompartirAlertaWhatsapp({
    dominio: dominioEnlacesWhatsapp,
    mostrarError: alertar,
  });


  const {
    viajes,
    cargando,
    refrescando,
    error,
    recargar,
    cargarMas,
    cargandoMas,
    errorCargaMas,
    hayMas,
  } = useRides(servicios.serviciosCargaViajes, {
    // El efecto de foco de esta pantalla es el único responsable de la primera consulta.
    cargarAlMontar: false,
  });

  const datosInicialesNotificadosRef = useRef(false);

  // Espera a que terminen las consultas esenciales antes de descubrir Home.
  useEffect(() => {
    if (
      !activaPantalla ||
      cargando ||
      rolesCargando ||
      datosInicialesNotificadosRef.current
    ) {
      return;
    }

    datosInicialesNotificadosRef.current = true;
    onDatosInicialesListos();
  }, [
    activaPantalla,
    cargando,
    rolesCargando,
    onDatosInicialesListos,
  ]);

  const obtenerSolicitudesUsuario = servicios.obtenerSolicitudesUsuario;
  const {
    reservasAceptadas,
    reservasProximas,
    solicitudesEnviadas,
    viajeEnCursoId,
    cargando: cargandoSolicitudesUsuario,
  } = useEstadoSolicitudesViajes({
    activa: activaPantalla,
    usuarioId: usuario?.googleId,
    obtenerSolicitudes: obtenerSolicitudesUsuario,
    obtenerEstadoSeguimiento: servicios.obtenerEstadoSeguimiento,
  });
  const insets = useSafeAreaInsets();
  const { height: alturaVentana } = useWindowDimensions();
  const [alturaTecladoSelector, setAlturaTecladoSelector] = useState(0);
  const [selectorModalListo, setSelectorModalListo] = useState(false);
  // El panel mantiene la misma altura durante toda su vida; el teclado solo añade scroll al contenido.
  const alturaMaximaSelector = Math.round(alturaVentana * 0.9);
  const listaInicioRef = useRef<FlatList<Ride> | null>(null);
  const [paginaViajesActual, setPaginaViajesActual] = useState(1);
  const desplazamientoResultadosRef = useRef(0);
  const desplazamientoContenedorResultadosRef = useRef(0);
  // Evita reiniciar la animación de la ruta mientras se precargan los campos de una búsqueda reciente.
  const precargandoBusquedaRecienteRef = useRef(false);
  // Mantiene una sola transición activa aunque se repita el toque sobre una búsqueda reciente.
  const procesandoBusquedaRecienteRef = useRef(false);
  const { localidades: localidadesPersistidas, registrar: registrarLocalidad } = useLocalidadesRecientes();

  const {
    evento,
    setEvento,
    eventoElegido,
    setEventoElegido,
    fecha,
    setFecha,
    desde,
    setDesde,
    hasta,
    setHasta,
    fechaManual,
    setFechaManual,
    origenSeleccionado,
    setOrigenSeleccionado,
    destinoSeleccionado,
    setDestinoSeleccionado,
    asientosMinimos,
    setAsientosMinimos,
    precioMaximo,
    setPrecioMaximo,
    franjaHorario,
    setFranjaHorario,
    tipoVehiculo,
    setTipoVehiculo,
    aceptaMascotas,
    setAceptaMascotas,
    soloVerificados,
    setSoloVerificados,
    aceptaPaquetes,
    setAceptaPaquetes,
    masFiltros,
    setMasFiltros,
    destinosIguales,
    puedeBuscar,
    claveBusquedaActual,
    cantidadFiltrosSecundariosActivos,
    hayFiltrosParaBorrar,
  } = useFormularioBusquedaInicio();
  const [solicitudAbrirCalendario, setSolicitudAbrirCalendario] = useState(0);

  const [viajeDetalle, setViajeDetalle] = useState<Ride | null>(null);
  // El formulario de búsqueda se abre bajo demanda desde el acceso principal del pasajero.
  const [busquedaAbierta, setBusquedaAbierta] = useState(false);


  const {
    calificacionActual,
    enviandoCalificacion,
    enviarCalificacion,
    omitirCalificacionActual,
    claveCalificacion,
  } = useCalificacionesPendientes({
    usuarioId: usuario?.googleId,
    obtenerPendientes: servicios.obtenerCalificacionesPendientes,
    calificar: servicios.calificarViaje,
    alertar,
  });

  const {
    notificacionesNuevas, eventosCercanos,
  } = useIndicadoresInicio({
    activaPantalla,
    mostrarDatosDemo: process.env.EXPO_PUBLIC_SEED_MODE === '1',
    obtenerNotificaciones: servicios.obtenerNotificaciones,
    listarEventos: servicios.listarEventosInicio,
  });
  const [ubicacionUsuario, setUbicacionUsuario] = useState<{ latitud: number; longitud: number } | null>(null);
  const [usandoUbicacion, setUsandoUbicacion] = useState(false);
  const [errorUbicacion, setErrorUbicacion] = useState<string | null>(null);
  const [mostrarPanelPermisoUbicacion, setMostrarPanelPermisoUbicacion] = useState(false);
  const { busquedasRecientesVisibles, registrarBusquedaReciente, limpiarBusquedasRecientes } = useBusquedasRecientes(usuario?.googleId);
  const [localidadEditando, setLocalidadEditando] = useState<'origen' | 'destino' | null>(null);
  const [selectorResetKey, setSelectorResetKey] = useState(0);
  const [sugerenciasOcultasTrasBorrar, setSugerenciasOcultasTrasBorrar] = useState(false);
  const [origenConfirmadoAnimado, setOrigenConfirmadoAnimado] = useState(false);
  const [destinoConfirmadoAnimado, setDestinoConfirmadoAnimado] = useState(false);
  const [calendarResetKey, setCalendarResetKey] = useState(0);
  const reducirMovimiento = usePreferenciaMovimientoReducido();
  const rechazoRuta = useRechazoRutaInicio(reducirMovimiento);
  const {
    rutaRechazada,
    desplazamientoRechazoRuta,
    rechazarRutaDuplicada: rechazarRutaDuplicadaInterno,
    limpiarRechazoRuta,
  } = rechazoRuta;
  const rechazarRutaDuplicada = useCallback(() => {
    setSelectorResetKey(actual => actual + 1);
    rechazarRutaDuplicadaInterno();
  }, [rechazarRutaDuplicadaInterno]);

  const reserva = useEstadoReservaInicio({ usuario });
  const recargarReserva = useCallback(() => recargar(), [recargar]);
  const flujoReserva = useFlujoReservaInicio({
    reserva,
    usuario,
    reducirMovimiento,
    servicios,
    recargar: recargarReserva,
    alConfirmar: onReservaConfirmada,
  });

  const { viajeReserva } = reserva;
  const { abrirSolicitudReserva, cerrarSolicitudReserva } = flujoReserva;
  const reservarViajeComoPasajero = useCallback((viaje: Ride) => {
    if (modoActivo !== 'pasajero' || rolesCargando || Boolean(rolesError) || !roles.includes('pasajero')) {
      alertar(
        'Reserva no disponible',
        'La selección de asientos y las reservas solo están disponibles en modo pasajero y cuando los permisos están verificados.',
      );
      return;
    }
    if (usuario?.googleId && viaje.conductorId === usuario.googleId) {
      alertar(
        'Este es tu viaje',
        'No podés reservar un viaje que publicaste desde esta cuenta. Gestioná las solicitudes desde Mis viajes.',
      );
      return;
    }
    abrirSolicitudReserva(viaje);
  }, [abrirSolicitudReserva, alertar, modoActivo, rolesCargando, rolesError, roles, usuario?.googleId]);



  const [shakeOrigen] = useState(() => new Animated.Value(0));
  const [shakeDestino] = useState(() => new Animated.Value(0));
  const intercambioRotado = useRef(false);


  const {
    animacionIntercambio,
    animacionOrigenRuta,
    animacionDestinoRuta,
    progresoConfirmacionOrigen,
    progresoConfirmacionDestino,
    progresoDestinoActivado,
    progresoRellenoOrigen,
    progresoRellenoDestino,
    progresoContornoOrigen,
    progresoContornoDestino,
    progresoFlujoRuta,
    progresoAlturaRuta,
    alturaFlujoRuta,
    setAlturaFlujoRuta,
    completarRellenoOrigen,
    animarConfirmacionOrigen,
    animarConfirmacionDestino,
  } = useAnimacionesRutaInicio({
    origenSeleccionado,
    destinoSeleccionado,
    rutaRechazada,
    reducirMovimiento,
    precargandoBusquedaReciente: precargandoBusquedaRecienteRef.current,
    setOrigenConfirmadoAnimado,
    setDestinoConfirmadoAnimado,
  });
  const {
    secuenciaOrigenRef,
    secuenciaOrigenActiva,
    setSecuenciaOrigenActiva,
    limpiarTemporizadoresOrigen,
    saltarSecuenciaOrigen,
    iniciarFlujoOrigen,
  } = useSecuenciaOrigenInicio({
    reducirMovimiento,
    progresoConfirmacionOrigen,
    progresoDestinoActivado,
    animarConfirmacionOrigen,
    setOrigenConfirmadoAnimado,
    setErrorUbicacion,
    setLocalidadEditando,
  });


  useCicloVidaPantallaInicio({
    activa: activaPantalla,
    solicitudVolverArriba,
    listaRef: listaInicioRef,
    recargar,
    reintentarRoles: onReintentarRoles,
    setAlturaTecladoSelector,
    limpiarTemporizadoresOrigen,
  });

  const seleccionLocalidades = useSeleccionLocalidadInicio({
    activaPantalla,
    origenSeleccionado,
    destinoSeleccionado,
    setOrigenSeleccionado,
    setDestinoSeleccionado,
    setLocalidadEditando,
    setErrorUbicacion,
    setUbicacionUsuario,
    setUsandoUbicacion,
    setMostrarPanelPermisoUbicacion,
    setSugerenciasOcultasTrasBorrar,
    setOrigenConfirmadoAnimado,
    setDestinoConfirmadoAnimado,
    setSecuenciaOrigenActiva,
    registrarLocalidad,
    servicios,
    animaciones: {
      progresoRellenoOrigen,
      progresoRellenoDestino,
      progresoConfirmacionOrigen,
      progresoConfirmacionDestino,
      progresoDestinoActivado,
    },
    secuencia: {
      secuenciaOrigenRef,
      iniciarFlujoOrigen,
      limpiarTemporizadoresOrigen,
      completarRellenoOrigen,
      animarConfirmacionDestino,
    },
    rechazarRutaDuplicada,
    limpiarRechazoRuta,
  });
  const {
    origenSeleccionadoRef,
    destinoSeleccionadoRef,
    revisionOrigenRef,
    origenFueUbicacionActual,
    origenLimpiadoManualmente,
    seleccionarLocalidad,
    usarUbicacionActual,
  } = seleccionLocalidades;

  const seleccionarRutaFrecuente = useCallback((
    origen: LocalidadArgentina,
    destino: LocalidadArgentina,
  ) => {
    limpiarTemporizadoresOrigen();
    secuenciaOrigenRef.current = false;
    revisionOrigenRef.current += 1;
    origenFueUbicacionActual.current = false;
    origenLimpiadoManualmente.current = false;
    origenSeleccionadoRef.current = origen;
    destinoSeleccionadoRef.current = destino;
    setSecuenciaOrigenActiva(false);
    setUsandoUbicacion(false);
    setSugerenciasOcultasTrasBorrar(false);
    setErrorUbicacion(null);
    setLocalidadEditando(null);
    limpiarRechazoRuta();
    setOrigenSeleccionado(origen);
    setDestinoSeleccionado(destino);
    animarConfirmacionOrigen();
    animarConfirmacionDestino(120);
    void registrarLocalidad(origen).catch(() => undefined);
    void registrarLocalidad(destino).catch(() => undefined);
    void Haptics.selectionAsync().catch(() => undefined);
  }, [
    limpiarTemporizadoresOrigen,
    limpiarRechazoRuta,
    secuenciaOrigenRef,
    revisionOrigenRef,
    origenFueUbicacionActual,
    origenLimpiadoManualmente,
    origenSeleccionadoRef,
    destinoSeleccionadoRef,
    setSecuenciaOrigenActiva,
    setUsandoUbicacion,
    setSugerenciasOcultasTrasBorrar,
    setErrorUbicacion,
    setLocalidadEditando,
    setOrigenSeleccionado,
    setDestinoSeleccionado,
    animarConfirmacionOrigen,
    animarConfirmacionDestino,
    registrarLocalidad,
  ]);


  const [selectorPanResponder] = useState(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_evento, gesto) => gesto.dy > 8 && Math.abs(gesto.dy) > Math.abs(gesto.dx),
    onPanResponderRelease: (_evento, gesto) => {
      if (gesto.dy > 80) { setLocalidadEditando(null); setErrorUbicacion(null); }
    },
  }));

  useEffect(() => {
    if (localidadEditando === null) {
      // Reinicia el estado interno al cerrar el selector.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectorModalListo(false);
    }
  }, [localidadEditando]);


  const primerNombre = usuario?.nombre.split(' ')[0] ?? '';
  const esConductor = roles.includes('conductor');
  const esPasajero = roles.includes('pasajero');
  const soloConsultaViajes = modoActivo !== 'pasajero' || rolesCargando || Boolean(rolesError) || !esPasajero;

  useEffect(() => {
    if (!soloConsultaViajes || !viajeReserva || reserva.enviandoReserva) return;
    void cerrarSolicitudReserva();
  }, [soloConsultaViajes, viajeReserva, reserva.enviandoReserva, cerrarSolicitudReserva]);
  const {
    resumenConductor, errorResumenConductor, cargandoResumenConductor, reintentarResumen,
  } = useResumenConductorInicio({
    esConductor,
    activaPantalla,
    obtenerResumen: servicios.obtenerResumenConductor,
  });

  const sacudir = useCallback((valor: Animated.Value) => {
    valor.setValue(0);
    Animated.sequence([
      Animated.timing(valor, { toValue: -7, duration: 38, useNativeDriver: true }),
      Animated.timing(valor, { toValue: 7, duration: 38, useNativeDriver: true }),
      Animated.timing(valor, { toValue: -5, duration: 35, useNativeDriver: true }),
      Animated.timing(valor, { toValue: 5, duration: 35, useNativeDriver: true }),
      Animated.timing(valor, { toValue: 0, duration: 35, useNativeDriver: true }),
    ]).start();
  }, []);

  const desplazarAResultados = useCallback(() => {
    requestAnimationFrame(() => {
      listaInicioRef.current?.scrollToOffset({
        offset: Math.max(0, desplazamientoResultadosRef.current - spacing.md),
        animated: true,
      });
    });
  }, []);

  const sacudirOrigen = useCallback(() => sacudir(shakeOrigen), [sacudir, shakeOrigen]);
  const sacudirDestino = useCallback(() => sacudir(shakeDestino), [sacudir, shakeDestino]);
  const {
    busquedaEnCurso,
    establecerBusquedaEnCurso,
    claveUltimaBusqueda,
    setClaveUltimaBusqueda,
    buscar: ejecutarBusqueda,
  } = useBuscarViajesInicio({
    recargar,
    origen: origenSeleccionado,
    destino: destinoSeleccionado,
    evento,
    eventoElegido,
    fecha,
    desde,
    hasta,
    fechaManual,
    asientosMinimos,
    precioMaximo,
    franjaHorario,
    tipoVehiculo,
    aceptaMascotas,
    aceptaPaquetes,
    soloVerificados,
    registrarBusquedaReciente,
    desplazarAResultados,
    sacudirOrigen,
    sacudirDestino,
  });

  const {
    vistaResultados,
    setVistaResultados,
    criterioOrdenamientoInicio,
    direccionesOrdenamientoInicio,
    alternarOrdenamientoInicio,
    viajesFiltrados,
    viajesVirtualizados,
    alternativaPasajeros,
    resultadosCorrespondenALaBusqueda,
    etiquetaBotonBusqueda,
    hayBusquedaSinResultados,
  } = useResultadosBusquedaInicio({
    viajes,
    usuarioId: usuario?.googleId ?? null,
    asientosMinimos,
    precioMaximo,
    franjaHorario,
    tipoVehiculo,
    aceptaMascotas,
    aceptaPaquetes,
    soloVerificados,
    claveBusquedaActual,
    claveUltimaBusqueda,
    cargando,
    error,
    busquedaEnCurso,
  });

  // En búsquedas de grupos, continúa consultando páginas cuando aún no hay
  // un auto suficiente ni una combinación compatible en los candidatos cargados.
  // Se detiene al encontrar una alternativa, al agotar el cursor o ante un error.
  const cantidadPasajerosSolicitada = Math.max(1, Math.floor(Number(asientosMinimos) || 1));
  useEffect(() => {
    if (
      !activaPantalla
      || !busquedaAbierta
      || vistaResultados !== 'lista'
      || !esPasajero
      || !resultadosCorrespondenALaBusqueda
      || cantidadPasajerosSolicitada <= 1
      || viajesFiltrados.length > 0
      || !hayMas
      || cargandoMas
      || errorCargaMas
    ) return;

    void cargarMas();
  }, [
    activaPantalla,
    busquedaAbierta,
    vistaResultados,
    esPasajero,
    resultadosCorrespondenALaBusqueda,
    cantidadPasajerosSolicitada,
    viajesFiltrados.length,
    hayMas,
    cargandoMas,
    errorCargaMas,
    cargarMas,
  ]);

  const viajeRecomendadoId = useMemo(() => (
    viajesFiltrados.length > 1
      ? prepararViajesParaListado(viajesFiltrados, 'recomendado')[0]?.id ?? null
      : null
  ), [viajesFiltrados]);

  const prepararAnimacionNuevaBusqueda = useCallback(() => {
    setCicloAnimacionBusqueda(actual => actual + 1);
    idsTarjetasAnimadasRef.current = new Set();
    // La entrada de tarjetas se reserva para resultados nuevos, nunca para cambiar de vista.
    animarTarjetasEnBusquedaRef.current = vistaResultados === 'lista' && reducirMovimiento === false;
  }, [vistaResultados, reducirMovimiento]);

  const buscar = useCallback(async () => {
    setPaginaViajesActual(1);
    await ejecutarBusqueda(resultadosCorrespondenALaBusqueda);
    if (!resultadosCorrespondenALaBusqueda) prepararAnimacionNuevaBusqueda();
  }, [ejecutarBusqueda, prepararAnimacionNuevaBusqueda, resultadosCorrespondenALaBusqueda]);

  const cambiarVistaResultados = useCallback((vista: 'lista' | 'mapa') => {
    if (vista === 'mapa') animarTarjetasEnBusquedaRef.current = false;
    setVistaResultados(vista);
  }, [setVistaResultados]);

  const generarAlertaBusqueda = useCallback(async () => {
    // Evita crear dos alertas por toques repetidos.
    if (generandoAlertaRef.current) return;

    setMasFiltros(false);

    // Una fecha puntual permite crear directamente.
    // Si se eligió un rango, usamos el primer día como sugerencia,
    // pero dejamos que la persona confirme la fecha en Alertas de ruta.
    const fechaParaBorrador = fechaManual ? (fecha || desde) : '';

    const salida = (
      origenSeleccionado
      && destinoSeleccionado
      && !destinosIguales
      && fechaManual
      && fecha
    )
      ? resolverFechaSalidaAlerta(fecha, franjaHorario)
      : null;

    // Solo creamos directamente cuando están completos los datos
    // obligatorios y la fecha puntual se puede resolver.
    if (
      !origenSeleccionado
      || !destinoSeleccionado
      || destinosIguales
      || !fechaManual
      || !fecha
      || !salida
    ) {
      const horaBorrador = (
        franjaHorario === 'manana' ? '09:00'
        : franjaHorario === 'tarde' ? '15:00'
        : franjaHorario === 'noche' ? '20:00'
        : ''
      );

      onAbrirSolicitudesViaje({
        origen: origenSeleccionado,
        destino: destinoSeleccionado,
        fecha: fechaParaBorrador,
        hora: horaBorrador,
        pasajeros: asientosMinimos || '1',
        evento: eventoElegido ?? null,
      });

      return;
    }

    // Los datos obligatorios están completos: creamos la alerta
    // sin abrir una segunda pantalla.
    generandoAlertaRef.current = true;
    setGenerandoAlerta(true);

    try {
      const respuestaAlerta = await crearSolicitudViaje({
        origen: origenSeleccionado.etiqueta,
        destino: destinoSeleccionado.etiqueta,
        fecha_salida: salida.toISOString(),
        origen_latitud: origenSeleccionado.latitud ?? null,
        origen_longitud: origenSeleccionado.longitud ?? null,
        destino_latitud: destinoSeleccionado.latitud ?? null,
        destino_longitud: destinoSeleccionado.longitud ?? null,
        evento_id: eventoElegido?.id ?? null,
      });

      const salidaLegible = salida.toLocaleString('es-AR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });

      setAlertaGenerada({
        origen: origenSeleccionado.etiqueta,
        destino: destinoSeleccionado.etiqueta,
        fecha: salidaLegible,
        eventoNombre: eventoElegido?.nombre ?? null,
        conductoresNotificados: respuestaAlerta.conductores_notificados ?? 0,
      });

      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Success,
      ).catch(() => undefined);
    } catch (e) {
      void Haptics.notificationAsync(
        Haptics.NotificationFeedbackType.Error,
      ).catch(() => undefined);

      alertar(
        'No se pudo crear la alerta',
        e instanceof Error ? e.message : 'Intentá nuevamente.',
      );
    } finally {
      generandoAlertaRef.current = false;
      setGenerandoAlerta(false);
    }
  }, [
    alertar,
    origenSeleccionado,
    destinoSeleccionado,
    destinosIguales,
    fecha,
    fechaManual,
    desde,
    franjaHorario,
    asientosMinimos,
    eventoElegido,
    crearSolicitudViaje,
    onAbrirSolicitudesViaje,
    setMasFiltros,
  ]);

  const disponibilidadAtajos = useMemo<DisponibilidadAtajos>(() => {
    const viajeConCobroDisponible = Boolean(
      resumenConductor?.proximoViaje?.id
      && (resumenConductor.proximoViaje.enCurso
        || (Number.isFinite(Date.parse(resumenConductor.proximoViaje.fechaSalida))
          && Date.parse(resumenConductor.proximoViaje.fechaSalida) >= Date.now()))
    );
    return ({
    'cobrar-qr': {
      habilitado: viajeConCobroDisponible,
      motivo: errorResumenConductor
        ? 'No pudimos comprobar si tenés un viaje próximo. Volvé a consultar tu resumen.'
        : 'Necesitás tener un viaje próximo publicado para habilitar el cobro.',
    },
    seguimiento: {
      habilitado: resumenConductor?.proximoViaje?.enCurso === true,
      motivo: 'El seguimiento estará disponible cuando el servidor confirme que uno de tus viajes está en curso.',
    },
    'cobros-ganancias': {
      habilitado: viajeConCobroDisponible,
      motivo: 'Necesitás tener un viaje próximo o en curso para consultar su conciliación de cobros.',
    },
    'repetir-ultimo-viaje': {
      habilitado: false,
      requiereBackend: true,
      motivo: 'La aplicación todavía no expone una acción para duplicar automáticamente tu último recorrido.',
    },
    'viajes-recurrentes': {
      habilitado: false,
      requiereBackend: true,
      motivo: 'La gestión de viajes recurrentes requiere soporte adicional del backend.',
    },
    'contactos-confianza': {
      habilitado: false,
      requiereBackend: true,
      motivo: 'La función de contactos de confianza todavía no está disponible.',
    },
    'compartir-viaje': {
      habilitado: false,
      requiereBackend: true,
      motivo: 'Compartir el seguimiento en vivo requiere detectar y consultar un viaje en curso.',
    },
    });
  }, [reservasProximas.length, resumenConductor?.proximoViaje, errorResumenConductor]);

  const abrirAtajo = useCallback((id: IdAtajo) => {
    switch (id) {
      case 'alertas-ruta':
        onAbrirSolicitudesViaje();
        break;
      case 'mis-paquetes':
        onAbrirMisPaquetes?.();
        break;
      case 'conductor':
        onAbrirHabilitacionConductor?.();
        break;
      case 'mis-vehiculos':
        onAbrirVehiculos?.();
        break;
      case 'metodos-cobro':
        onAbrirMetodosCobro?.();
        break;
      case 'metodos-pago':
        onAbrirMetodosPago?.();
        break;
      case 'historial':
        onAbrirActividades?.();
        break;
      case 'publicar-viaje':
        onPublicarViaje();
        break;
      case 'asientos':
        onAdministrarAsientosProximoViaje?.();
        break;
      case 'solicitudes':
        onVerMisReservas();
        break;
      case 'cobrar-qr': {
        const viajeId = resumenConductor?.proximoViaje?.id;
        if (viajeId) onCobrarQrViaje?.(viajeId);
        break;
      }
      case 'seguimiento': {
        const viaje = resumenConductor?.proximoViaje;
        if (viaje?.id && viaje.enCurso) onSeguirViaje(viaje.id);
        break;
      }
      default:
        break;
    }
  }, [
    resumenConductor?.proximoViaje,
    onSeguirViaje,
    onAdministrarAsientosProximoViaje,
    onCobrarQrViaje,
    onAbrirMisPaquetes,
    onAbrirVehiculos,
    onAbrirMetodosCobro,
    onAbrirMetodosPago,
    onAbrirActividades,
    onAbrirHabilitacionConductor,
    onPublicarViaje,
    onVerMisReservas,
    onAbrirSolicitudesViaje,
  ]);

  const limpiarTodosLosFiltros = () => limpiarFiltrosInicio({
    referencias: {
      revisionOrigen: revisionOrigenRef,
      secuenciaOrigen: secuenciaOrigenRef,
      intercambioRotado,
      origenLimpiadoManualmente,
      origenFueUbicacionActual,
      origenSeleccionado: origenSeleccionadoRef,
      destinoSeleccionado: destinoSeleccionadoRef,
    },
    acciones: {
      setUsandoUbicacion,
      setSecuenciaOrigenActiva,
      setOrigenConfirmadoAnimado,
      setDestinoConfirmadoAnimado,
      setErrorUbicacion,
      setLocalidadEditando,
      setMasFiltros,
      setSelectorResetKey,
      setSugerenciasOcultasTrasBorrar,
      setCalendarResetKey,
      setSolicitudAbrirCalendario,
      setOrigenSeleccionado,
      setDestinoSeleccionado,
      setEvento,
      setEventoElegido,
      setFecha,
      setDesde,
      setHasta,
      setFechaManual,
      setAsientosMinimos,
      setPrecioMaximo,
      setFranjaHorario,
      setTipoVehiculo,
      setAceptaMascotas,
      setSoloVerificados,
      setAceptaPaquetes,
      setClaveUltimaBusqueda,
    },
    animaciones: [
      progresoConfirmacionOrigen,
      progresoConfirmacionDestino,
      progresoDestinoActivado,
      progresoRellenoOrigen,
      progresoRellenoDestino,
      progresoContornoOrigen,
      progresoContornoDestino,
      progresoFlujoRuta,
      progresoAlturaRuta,
      animacionIntercambio,
      animacionOrigenRuta,
      animacionDestinoRuta,
      shakeOrigen,
      shakeDestino,
    ],
    limpiarTemporizadoresOrigen,
    limpiarRechazoRuta,
    recargar,
  });

  const cantidadPaginasViajes = Math.max(
    1,
    Math.ceil(viajesVirtualizados.length / ELEMENTOS_POR_PAGINA_RESULTADOS),
  );
  const paginaViajesSegura = Math.min(paginaViajesActual, cantidadPaginasViajes);
  const viajesPaginaActual = useMemo(
    () => obtenerElementosDePagina(
      viajesVirtualizados,
      paginaViajesSegura,
      ELEMENTOS_POR_PAGINA_RESULTADOS,
    ),
    [paginaViajesSegura, viajesVirtualizados],
  );
  const primerViajeVisible = viajesVirtualizados.length === 0
    ? 0
    : (paginaViajesSegura - 1) * ELEMENTOS_POR_PAGINA_RESULTADOS + 1;
  const ultimoViajeVisible = Math.min(
    paginaViajesSegura * ELEMENTOS_POR_PAGINA_RESULTADOS,
    viajesVirtualizados.length,
  );
  const paginasViajesVisibles = useMemo(() => {
    const maximo = 5;
    const mitad = Math.floor(maximo / 2);
    let inicio = Math.max(1, paginaViajesSegura - mitad);
    const fin = Math.min(cantidadPaginasViajes, inicio + maximo - 1);
    inicio = Math.max(1, fin - maximo + 1);
    return Array.from({ length: fin - inicio + 1 }, (_, indice) => inicio + indice);
  }, [cantidadPaginasViajes, paginaViajesSegura]);

  const navegarPaginaViajes = useCallback(async (pagina: number) => {
    const destino = Math.max(1, pagina);
    if (destino <= cantidadPaginasViajes) {
      setPaginaViajesActual(destino);
      desplazarAResultados();
      return;
    }
    if (
      destino !== cantidadPaginasViajes + 1
      || !hayMas
      || cargandoMas
    ) return;

    const seCargoSiguienteBloque = await cargarMas();
    if (seCargoSiguienteBloque) {
      setPaginaViajesActual(destino);
      desplazarAResultados();
    }
  }, [
    cantidadPaginasViajes,
    hayMas,
    cargandoMas,
    cargarMas,
    desplazarAResultados,
  ]);

  const reservasAceptadasSet = useMemo(() => new Set(reservasAceptadas), [reservasAceptadas]);
  const solicitudesEnviadasSet = useMemo(() => new Set(solicitudesEnviadas), [solicitudesEnviadas]);
  const haySolicitudPendienteEnResultados = busquedaAbierta
    && vistaResultados === 'lista'
    && resultadosCorrespondenALaBusqueda
    && viajesVirtualizados.some(viaje => solicitudesEnviadasSet.has(viaje.id));
  const renderViaje = useCallback(({ item: viaje, index }: { item: Ride, index: number }) => {
    const claveAnimacion = `${cicloAnimacionBusqueda}:${viaje.id}`;
    const yaFueAnimada = idsTarjetasAnimadasRef.current.has(claveAnimacion);
    const animarTarjeta = animarTarjetasEnBusquedaRef.current
      && paginaViajesSegura === 1
      && !yaFueAnimada;
    idsTarjetasAnimadasRef.current.add(claveAnimacion);

    return (
    <ReanimatedAnimated.View
      entering={animarTarjeta ? FadeIn.duration(160) : undefined}
    >
      <BloqueEntradaHome
        inicioEntrada={inicioEntradaHome}
        orden={index + 2}
      >
      <TripCard
        viaje={viaje}
        compacta
        esRecomendado={esPasajero && viaje.id === viajeRecomendadoId}
        onPress={setViajeDetalle}
        onSolicitarPaquete={soloConsultaViajes ? undefined : onSolicitarPaquete}
        onCompartir={viaje => {
          void compartirViaje({
            id: viaje.id,
            rol: modoActivo,
            origen: localidadVisible(viaje.origenTipo === 'evento' && viaje.origenEventoUbicacion
              ? viaje.origenEventoUbicacion : viaje.origen),
            destino: localidadVisible(viaje.destinoTipo === 'evento' && viaje.destinoEventoUbicacion
              ? viaje.destinoEventoUbicacion : viaje.destino),
            fechaSalida: viaje.fechaSalidaISO ?? '',
            eventoNombre: combinarNombresEventosWhatsapp(
              viaje.origenTipo === 'evento' ? viaje.origenEventoNombre ?? viaje.origen : null,
              viaje.destinoTipo === 'evento' ? viaje.destinoEventoNombre ?? viaje.destino : null,
            ),
            lugaresDisponibles: viaje.asientosLibres,
            precioPorLugar: viaje.precio,
            monedaCodigo: viaje.monedaCodigo,
            monedaDecimales: viaje.monedaDecimales,
          });
        }}
        compartiendo={compartiendoViajeId === viaje.id}
        onAbrirPerfilConductor={onAbrirPerfilPublico}
        onSolicitarReserva={soloConsultaViajes ? undefined : reservarViajeComoPasajero}
        soloConsulta={soloConsultaViajes}
        usuarioId={usuario?.googleId}
        reservaAceptada={reservasAceptadasSet.has(viaje.id)}
        solicitudEnviada={solicitudesEnviadasSet.has(viaje.id)}
        onVerSolicitudEnviada={onVerMisReservas}
        onSeguirViaje={onSeguirViaje}
        origenBuscado={origenSeleccionado?.etiqueta}
        destinoBuscado={destinoSeleccionado?.etiqueta}
        activaPantalla={activaPantalla}
      />
      </BloqueEntradaHome>
    </ReanimatedAnimated.View>
    );
  }, [onSolicitarPaquete, onAbrirPerfilPublico, reservarViajeComoPasajero, soloConsultaViajes, esPasajero, viajeRecomendadoId, usuario?.googleId, reservasAceptadasSet, solicitudesEnviadasSet, onVerMisReservas, onSeguirViaje, origenSeleccionado?.etiqueta, destinoSeleccionado?.etiqueta, activaPantalla, reducirMovimiento, paginaViajesSegura, cicloAnimacionBusqueda, compartirViaje, compartiendoViajeId, modoActivo, inicioEntradaHome]);

  const refrescarListasInicio = useCallback(() => {
    setPaginaViajesActual(1);
    void recargar(undefined, true);
  }, [recargar]);

  const mostrarBotonPublicarConductor = modoActivo === 'conductor' && esConductor && !busquedaAbierta;
  const contenidoListaInicio = useMemo(() => [
    styles.lista,
    { paddingBottom: spacing.xl + 104 + insets.bottom + (mostrarBotonPublicarConductor ? 76 : 0) },
  ], [insets.bottom, mostrarBotonPublicarConductor]);



  const {
    localidadesRecientesModal,
    sugerenciasConViajes,
    ciudadesFrecuentesModal,
    sugerenciasRapidasModal,
  } = useMemo(() => prepararSugerenciasLocalidadInicio({
    campo: localidadEditando,
    origenSeleccionado,
    localidadesPersistidas,
    viajes,
    ocultarSugerencias: sugerenciasOcultasTrasBorrar,
  }), [
    localidadEditando, origenSeleccionado, localidadesPersistidas,
    viajes, sugerenciasOcultasTrasBorrar,
  ]);

  const intercambiarOrigenDestino = useIntercambiarRutaInicio({
    origen: origenSeleccionado,
    destino: destinoSeleccionado,
    reducirMovimiento,
    referencias: {
      revisionOrigen: revisionOrigenRef,
      intercambioRotado,
      origenSeleccionado: origenSeleccionadoRef,
      destinoSeleccionado: destinoSeleccionadoRef,
      origenFueUbicacionActual,
      origenLimpiadoManualmente,
      secuenciaOrigen: secuenciaOrigenRef,
    },
    animaciones: {
      intercambio: animacionIntercambio,
      origenRuta: animacionOrigenRuta,
      destinoRuta: animacionDestinoRuta,
      rellenoOrigen: progresoRellenoOrigen,
      rellenoDestino: progresoRellenoDestino,
      confirmacionOrigen: progresoConfirmacionOrigen,
      destinoActivado: progresoDestinoActivado,
    },
    acciones: {
      setOrigen: setOrigenSeleccionado,
      setDestino: setDestinoSeleccionado,
      setOrigenConfirmado: setOrigenConfirmadoAnimado,
      setSecuenciaOrigenActiva,
      setErrorUbicacion,
    },
    limpiarTemporizadoresOrigen,
  });

  const repetirBusquedaInicio = useRepetirBusquedaRecienteInicio({
    busquedaEnCurso,
    referencias: {
      origen: origenSeleccionadoRef,
      destino: destinoSeleccionadoRef,
      revisionOrigen: revisionOrigenRef,
      origenLimpiadoManualmente,
      origenFueUbicacionActual,
      secuenciaOrigen: secuenciaOrigenRef,
      precargando: precargandoBusquedaRecienteRef,
      procesando: procesandoBusquedaRecienteRef,
    },
    animaciones: {
      progresoFlujo: progresoFlujoRuta,
      progresoAltura: progresoAlturaRuta,
      progresoRellenoOrigen,
      progresoRellenoDestino,
      progresoConfirmacionOrigen,
      progresoConfirmacionDestino,
      progresoDestinoActivado,
      limpiarTemporizadoresOrigen,
      establecerSecuenciaOrigen: setSecuenciaOrigenActiva,
      confirmarOrigen: animarConfirmacionOrigen,
      confirmarDestino: animarConfirmacionDestino,
    },
    formulario: {
      setOrigen: setOrigenSeleccionado,
      setDestino: setDestinoSeleccionado,
      setFecha,
      setDesde,
      setHasta,
      setFechaManual,
      setEvento,
      setEventoElegido,
      setAsientosMinimos,
      setPrecioMaximo,
      setFranjaHorario,
      setTipoVehiculo,
      setAceptaMascotas,
      setAceptaPaquetes,
      setMasFiltros,
      setSugerenciasOcultas: setSugerenciasOcultasTrasBorrar,
      setClaveUltimaBusqueda,
    },
    desplazamiento: {
      scrollToOffset: offset => listaInicioRef.current?.scrollToOffset({ offset, animated: true }),
      desplazamiento: desplazamientoResultadosRef,
      margenSuperior: spacing.md,
      programarFrame: callback => { requestAnimationFrame(callback); },
    },
    establecerBusquedaEnCurso,
    rechazarRutaDuplicada,
    registrarBusquedaReciente,
    recargar,
    alCompletarBusqueda: prepararAnimacionNuevaBusqueda,
  });

  return (
    <ScreenContainer sinPaddingInferior>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 6 : 0}
        // El teclado del modal de localidad/reserva no debe redimensionar también la lista
        // que queda detrás: ese doble ajuste en iOS puede desenfocar el TextInput.
        enabled={localidadEditando === null && viajeReserva === null && viajeDetalle === null}
      >
      <FlatList
        ref={listaInicioRef}
        style={styles.flex}
        data={vistaResultados === 'lista'
          && busquedaAbierta
          && resultadosCorrespondenALaBusqueda
          ? viajesPaginaActual
          : []}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={7}
        updateCellsBatchingPeriod={40}
        scrollEnabled={true}
        nestedScrollEnabled
        alwaysBounceVertical={Platform.OS === 'ios'}
        directionalLockEnabled
        removeClippedSubviews={false}
        scrollEventThrottle={16}
        keyExtractor={viaje => `${cicloAnimacionBusqueda}:${viaje.id}`}
        extraData={cicloAnimacionBusqueda}
        renderItem={renderViaje}
        ListEmptyComponent={
          !busquedaAbierta ? undefined : esPasajero ? (
            cargando ? (
              <View style={{ paddingHorizontal: spacing.md, paddingTop: spacing.md, gap: spacing.md }}>
                {Array.from({ length: 3 }, (_, indice) => <TripCardSkeleton key={indice} />)}
              </View>
            ) : undefined
          ) : (
            <EstadoListaViajesInicio
              cargando={cargando}
              esPasajero={esPasajero}
              hayBusquedaSinResultados={hayBusquedaSinResultados}
              error={error}
              cantidadViajes={viajes.length}
              onExplorarEventos={onVerTodosEventos}
              onElegirRuta={seleccionarRutaFrecuente}
            />
          )
        }
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="always"
        keyboardDismissMode="on-drag"
        contentContainerStyle={contenidoListaInicio}
        refreshControl={
          <RefreshControl refreshing={refrescando} onRefresh={refrescarListasInicio} tintColor={colors.primary} />
        }
        ListHeaderComponent={
          <View>
            <BloqueEntradaHome
              inicioEntrada={inicioEntradaHome}
              orden={0}
            >
            <ContenidoPrincipalInicio
              esPasajero={esPasajero}
              atajos={
                <>
                  {modoActivo === 'conductor' ? (
                    <BloqueEntradaHome inicioEntrada={inicioEntradaHome} orden={1}>
                      <RutasMasSolicitadasConductor
                        visible={activaPantalla && esConductor && !busquedaAbierta}
                        onAbrirSolicitudes={onAbrirSolicitudesViaje}
                      />
                    </BloqueEntradaHome>
                  ) : null}
                  <BloqueEntradaHome
                    inicioEntrada={inicioEntradaHome}
                    orden={modoActivo === 'conductor' ? 2 : 1}
                  >
                    <AtajosSection
                      key={modoActivo}
                      modo={modoActivo}
                      usuarioId={usuario?.googleId ?? 'local'}
                      disponibilidad={disponibilidadAtajos}
                      destacarAtajo={
                        modoActivo === 'conductor' && resumenConductor?.proximoViaje?.enCurso
                          ? 'seguimiento'
                          : undefined
                      }
                      atajoEnCurso={
                        modoActivo === 'pasajero' && viajeEnCursoId
                          ? 'mi-viaje'
                          : undefined
                      }
                      onAbrirAtajo={abrirAtajo}
                    />
                  </BloqueEntradaHome>
                </>
              }
              cabecera={{
                rolesHabilitados,
                modoActivo,
                rolesCargando,
                onCambiarModo: rol => {
                  if (rol !== modoActivo) setBusquedaAbierta(false);
                  onCambiarModo(rol);
                },
                primerNombre,
                esPasajero,
                notificacionesNuevas,
                onAbrirNotificaciones,
              }}
              pasajero={{
                busquedaAbierta,
                onAbrirBusqueda: () => {
                  setClaveUltimaBusqueda(null);
                  setBusquedaAbierta(true);
                },
                onCerrarBusqueda: () => setBusquedaAbierta(false),
                onVerTodosEventos,
                filtros: {
                  masFiltros,
                  cantidadActivos: cantidadFiltrosSecundariosActivos,
                  hayFiltrosParaBorrar,
                  onAlternar: () => setMasFiltros(valor => !valor),
                  onLimpiar: limpiarTodosLosFiltros,
                },
                formulario: {
                  ruta: {
                    origenSeleccionado,
                    destinoSeleccionado,
                    rutaRechazada,
                    origenConfirmadoAnimado,
                    destinoConfirmadoAnimado,
                    desplazamientoRechazoRuta,
                    animacionOrigenRuta,
                    animacionDestinoRuta,
                  },
                  animacion: {
                    progresoContornoOrigen,
                    progresoRellenoOrigen,
                    progresoFlujoRuta,
                    progresoContornoDestino,
                    progresoRellenoDestino,
                    progresoAlturaRuta,
                    alturaFlujoRuta,
                    setAlturaFlujoRuta,
                    progresoDestinoActivado,
                    progresoConfirmacionOrigen,
                    progresoConfirmacionDestino,
                    intercambio: animacionIntercambio,
                  },
                  fecha: {
                    fecha,
                    fechaManual,
                    desde,
                    hasta,
                    calendarResetKey,
                    solicitudAbrirCalendario,
                    onChange: seleccion => {
                      setFecha(seleccion.fecha);
                      setDesde(seleccion.desde);
                      setHasta(seleccion.hasta);
                      setFechaManual(Boolean(seleccion.fecha || seleccion.desde || seleccion.hasta));
                    },
                  },
                  pasajeros: {
                    cantidad: asientosMinimos,
                    onChange: setAsientosMinimos,
                  },
                  filtros: {
                    masFiltros,
                    reducirMovimiento,
                    eventos: eventosCercanos,
                    evento,
                    setEvento,
                    eventoElegido,
                    setEventoElegido,
                    precioMaximo,
                    setPrecioMaximo,
                    franjaHorario,
                    setFranjaHorario,
                    tipoVehiculo,
                    setTipoVehiculo,
                    aceptaMascotas,
                    setAceptaMascotas,
                    soloVerificados,
                    setSoloVerificados,
                    aceptaPaquetes,
                    setAceptaPaquetes,
                    onCerrarFiltros: () => setMasFiltros(false),
                  },
                  usandoUbicacion,
                  onUsarUbicacionActual: () => { void usarUbicacionActual(); },
                  onEditarOrigen: () => {
                    limpiarTemporizadoresOrigen();
                    secuenciaOrigenRef.current = false;
                    setSecuenciaOrigenActiva(false);
                    setOrigenConfirmadoAnimado(false);
                    progresoConfirmacionOrigen.setValue(0);
                    setLocalidadEditando('origen');
                  },
                  onEditarDestino: () => {
                    setDestinoConfirmadoAnimado(false);
                    progresoConfirmacionDestino.stopAnimation();
                    progresoConfirmacionDestino.setValue(0);
                    setLocalidadEditando('destino');
                  },
                  onIntercambiar: intercambiarOrigenDestino,
                },
                ruta: { rechazada: rutaRechazada, destinosIguales },
                busquedas: {
                  busquedas: busquedasRecientesVisibles,
                  busquedaEnCurso,
                  onLimpiar: limpiarBusquedasRecientes,
                  onRepetir: busqueda => {
                    setPaginaViajesActual(1);
                    setClaveUltimaBusqueda(null);
                    setBusquedaAbierta(true);
                    repetirBusquedaInicio(busqueda);
                  },
                },
                accionBusqueda: {
                  visible: !haySolicitudPendienteEnResultados,
                  etiqueta: esPasajero ? etiquetaBotonBusqueda : (busquedaEnCurso ? 'Consultando…' : resultadosCorrespondenALaBusqueda ? 'Ver resultados' : 'Consultar viajes'),
                  cargando: busquedaEnCurso,
                  deshabilitado: !puedeBuscar || destinosIguales || busquedaEnCurso,
                  reducirMovimiento,
                  onBuscar: () => { void buscar(); },
                },
                resultados: {
                  error,
                  resultadosCorrespondenALaBusqueda,
                  onReintentar: () => { void recargar(); },
                  hayBusquedaSinResultados,
                  onCambiarFecha: () => {
                    setSolicitudAbrirCalendario(actual => actual + 1);
                    listaInicioRef.current?.scrollToOffset({ offset: 0, animated: true });
                  },
                  onGenerarAlerta: () => { void generarAlertaBusqueda(); },
                  generandoAlerta,
                  puedeGenerarAlerta: !soloConsultaViajes,
                  cargando,
                  vista: vistaResultados,
                  onCambiarVista: cambiarVistaResultados,
                  criterioOrdenamiento: criterioOrdenamientoInicio,
                  direccionesOrdenamiento: direccionesOrdenamientoInicio,
                  onCambiarOrdenamiento: alternarOrdenamientoInicio,
                  viajes: viajesFiltrados,
                  alternativaPasajeros,
                  onLayoutContenedor: eventoLayout => {
                    desplazamientoContenedorResultadosRef.current = eventoLayout.nativeEvent.layout.y;
                  },
                  onLayoutResultados: eventoLayout => {
                    desplazamientoResultadosRef.current =
                      desplazamientoContenedorResultadosRef.current + eventoLayout.nativeEvent.layout.y;
                  },
                  onReintentarMapa: () => { void recargar(undefined, true); },
                  onAbrirDetalle: setViajeDetalle,
                  onSolicitarReserva: soloConsultaViajes ? undefined : reservarViajeComoPasajero,
                },
              }}
              conductor={{
                rolesCargando,
                rolesError,
                tieneRoles: roles.length > 0,
                esConductor,
                cargandoResumen: cargandoResumenConductor,
                errorResumen: errorResumenConductor,
                resumen: resumenConductor,
                onReintentarRoles: () => { void onReintentarRoles(); },
                onReintentarResumen: reintentarResumen,
                onVerSolicitudes: onVerMisReservas,
                onVerMisViajes: onVerMisViajes ?? (() => undefined),
                onPublicarViaje,
              }}
            />
            </BloqueEntradaHome>
          </View>
        }
        ListFooterComponent={
          <View>
            {busquedaAbierta && vistaResultados === 'lista' && resultadosCorrespondenALaBusqueda && cargandoMas ? (
              <View style={{
                paddingVertical: spacing.md,
                flexDirection: 'row',
                justifyContent: 'center',
                alignItems: 'center',
                gap: spacing.sm,
              }}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={{ color: colors.textMuted, fontSize: 13 }}>
                  Cargando más viajes…
                </Text>
              </View>
            ) : null}
            {busquedaAbierta && vistaResultados === 'lista' && resultadosCorrespondenALaBusqueda && errorCargaMas ? (
              <View style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.sm }}>
                <BotonAccion
                  label="No pudimos cargar más viajes. Reintentar"
                  onPress={() => { void cargarMas(); }}
                  variante="secundario"
                  anchoCompleto
                />
              </View>
            ) : null}
            {busquedaAbierta
              && vistaResultados === 'lista'
              && resultadosCorrespondenALaBusqueda
              && (cantidadPaginasViajes > 1 || hayMas) ? (
              <View style={{
                marginHorizontal: spacing.md,
                marginTop: spacing.sm,
                marginBottom: spacing.md,
                padding: spacing.sm,
                borderRadius: radius.lg,
                borderWidth: 1,
                borderColor: colors.border,
                backgroundColor: colors.surface,
                gap: spacing.sm,
              }}>
                <Text style={{
                  color: colors.textMuted,
                  fontSize: 11,
                  lineHeight: 16,
                  fontWeight: '600',
                  textAlign: 'center',
                }}>
                  Mostrando {primerViajeVisible}–{ultimoViajeVisible} de {viajesVirtualizados.length} viajes cargados
                </Text>
                <View style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: spacing.xs,
                  flexWrap: 'wrap',
                }}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Ir a la página anterior de viajes"
                    accessibilityState={{ disabled: paginaViajesSegura === 1 }}
                    disabled={paginaViajesSegura === 1 || cargandoMas}
                    onPress={() => { void navegarPaginaViajes(paginaViajesSegura - 1); }}
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: radius.md,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: paginaViajesSegura === 1 ? colors.background : colors.primarySoft,
                      opacity: paginaViajesSegura === 1 || cargandoMas ? 0.45 : 1,
                    }}
                  >
                    <Icono nombre="chevron-left" tamano={17} color={colors.primaryDark} />
                  </Pressable>
                  {paginasViajesVisibles.map(pagina => {
                    const seleccionada = pagina === paginaViajesSegura;
                    return (
                      <Pressable
                        key={pagina}
                        accessibilityRole="button"
                        accessibilityLabel={`Ir a la página ${pagina} de viajes`}
                        accessibilityState={{ selected: seleccionada }}
                        disabled={cargandoMas}
                        onPress={() => { void navegarPaginaViajes(pagina); }}
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: radius.md,
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: seleccionada ? colors.primaryAction : colors.background,
                          borderWidth: 1,
                          borderColor: seleccionada ? colors.primaryAction : colors.border,
                          opacity: cargandoMas ? 0.55 : 1,
                        }}
                      >
                        <Text style={{
                          color: seleccionada ? colors.onPrimary : colors.ink,
                          fontSize: 12,
                          fontWeight: '800',
                          fontVariant: ['tabular-nums'],
                        }}>
                          {pagina}
                        </Text>
                      </Pressable>
                    );
                  })}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Ir a la página siguiente de viajes"
                    accessibilityState={{
                      disabled: paginaViajesSegura === cantidadPaginasViajes && !hayMas,
                    }}
                    disabled={(paginaViajesSegura === cantidadPaginasViajes && !hayMas) || cargandoMas}
                    onPress={() => { void navegarPaginaViajes(paginaViajesSegura + 1); }}
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: radius.md,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: paginaViajesSegura === cantidadPaginasViajes && !hayMas
                        ? colors.background
                        : colors.primarySoft,
                      opacity: paginaViajesSegura === cantidadPaginasViajes && !hayMas ? 0.45 : 1,
                    }}
                  >
                    <Icono nombre="chevron-right" tamano={17} color={colors.primaryDark} />
                  </Pressable>
                </View>
                <Text style={{
                  color: colors.textMuted,
                  fontSize: 11,
                  lineHeight: 14,
                  textAlign: 'center',
                }}>
                  {hayMas ? `Página ${paginaViajesSegura} · hay más viajes` : `Página ${paginaViajesSegura} de ${cantidadPaginasViajes}`}
                </Text>
              </View>
            ) : null}
          </View>
        }
      />

      </KeyboardAvoidingView>
      {mostrarBotonPublicarConductor ? (
        <View
          pointerEvents="box-none"
          style={{
            position: 'absolute',
            left: spacing.md,
            right: spacing.md,
            bottom: Math.max(insets.bottom - 14, spacing.sm) + 76,
            zIndex: 35,
          }}
        >
          <Pressable
            testID="driver-home-publish-trip"
            accessibilityRole="button"
            accessibilityLabel={t('home.publishTripAction')}
            accessibilityHint="Abre el formulario para publicar un viaje."
            onPress={onPublicarViaje}
            style={({ pressed }) => ({
              minHeight: 54,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: spacing.sm,
              paddingHorizontal: spacing.md,
              borderRadius: radius.lg,
              backgroundColor: colors.primaryAction,
              opacity: pressed ? 0.86 : 1,
              shadowColor: colors.ink,
              shadowOffset: { width: 0, height: 3 },
              shadowOpacity: 0.12,
              shadowRadius: 8,
              elevation: 4,
            })}
          >
            <Icono nombre="plus" tamano={19} color={colors.onPrimary} />
            <Text style={{ flex: 1, color: colors.onPrimary, fontSize: 14, fontWeight: '800' }}>
              {t('home.publishTripAction')}
            </Text>
            <Icono nombre="arrow-right" tamano={18} color={colors.onPrimary} />
          </Pressable>
        </View>
      ) : null}
      <ModalesInicio
        secuenciaOrigenActiva={secuenciaOrigenActiva}
        selectorLocalidadAbierto={localidadEditando !== null}
        onOmitirSecuencia={saltarSecuenciaOrigen}
        detalle={{
          viaje: viajeDetalle,
          paddingSuperior: insets.top + spacing.md,
          onCerrar: () => setViajeDetalle(null),
          onAbrirPerfilPublico,
          usuarioId: usuario?.googleId ?? null,
          onAbrirReserva: reservarViajeComoPasajero,
          onSolicitarPaquete: soloConsultaViajes ? undefined : onSolicitarPaquete,
          soloConsulta: soloConsultaViajes,
        }}
        reserva={{
          reserva,
          flujo: flujoReserva,
          usuario,
          insets,
          alturaMaxima: alturaMaximaSelector,
          alturaTeclado: alturaTecladoSelector,
          reducirMovimiento,
        }}
        selector={{
          localidadEditando,
          setLocalidadEditando,
          setErrorUbicacion,
          selectorModalListo,
          setSelectorModalListo,
          colorFondo: localidadEditando === 'destino'
            ? COLORES_FLUJO_RUTA.atenuacionDestino
            : COLORES_FLUJO_RUTA.atenuacionOrigen,
          alturaMaximaSelector,
          insets,
          alturaTecladoSelector,
          reducirMovimiento,
          panHandlers: selectorPanResponder.panHandlers,
          rutaRechazada,
          origenSeleccionado,
          destinoSeleccionado,
          destinosIguales,
          selectorResetKey,
          desplazamientoRechazoRuta,
          usandoUbicacion,
          usarUbicacionActual,
          seleccionarLocalidad,
          sugerenciasRapidasModal,
          ubicacionUsuario,
          errorUbicacion,
          sugerenciasConViajes,
          ciudadesFrecuentesModal,
          secuenciaOrigenActiva,
          saltarSecuenciaOrigen,
        }}
        calificacion={calificacionActual ? {
          nombre: calificacionActual.nombre || 'Usuario',
          foto: calificacionActual.foto,
          rol: calificacionActual.rol,
          origen: calificacionActual.origen,
          destino: calificacionActual.destino,
          enviando: enviandoCalificacion,
          onEnviar: (puntaje, comentario) => { void enviarCalificacion(puntaje, comentario); },
          onOmitir: omitirCalificacionActual,
        } : null}
        calificacionKey={calificacionActual ? claveCalificacion(calificacionActual) : null}
        permiso={{
          visible: mostrarPanelPermisoUbicacion,
          cargando: usandoUbicacion,
          onActivar: () => {
            setMostrarPanelPermisoUbicacion(false);
            void usarUbicacionActual(true);
          },
          onOmitir: () => setMostrarPanelPermisoUbicacion(false),
        }}
        dialogo={renderDialogo}
        toast={renderToast}
        alerta={{
          visible: alertaGenerada !== null,
          origen: alertaGenerada?.origen ?? '',
          destino: alertaGenerada?.destino ?? '',
          fecha: alertaGenerada?.fecha ?? '',
          conductoresNotificados: alertaGenerada?.conductoresNotificados ?? 0,
          compartiendoWhatsapp: compartiendoAlertaWhatsapp,
          onCompartirWhatsapp: () => {
            if (alertaGenerada) void compartirAlertaWhatsapp(alertaGenerada);
          },
          onCerrar: () => setAlertaGenerada(null),
        }}
      />
    </ScreenContainer>
  );
}


