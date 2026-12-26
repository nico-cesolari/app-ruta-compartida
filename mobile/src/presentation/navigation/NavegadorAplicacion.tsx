// Archivo: mobile/src/presentation/navigation/NavegadorAplicacion.tsx
/** Coordina las vistas principales y las subpantallas autenticadas. */
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ReactElement,
  type ReactNode,
} from 'react';
import {
  BackHandler,
  Keyboard,
  Linking,
  Platform,
  StyleSheet,
  View,
  type LayoutRectangle,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { BlurTargetView, BlurView } from 'expo-blur';
import MaskedViewNativo from '@react-native-masked-view/masked-view';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing } from '../../core/theme/theme';
import { iniciarIntervaloEnPrimerPlano } from '../../core/lifecycle/iniciarIntervaloEnPrimerPlano';
import type { Ride } from '../../modules/viajes';
import type { RolViajes } from '../../data/datasources/ViajesApi';
import { container } from '../../di/container';
import { SplashView } from '../components/VistaInicio';
import { useAuth } from '../context/AuthContext';
import { useConexion } from '../hooks/useConexion';
import { useRoles } from '../hooks/useRoles';
import { useDialogosAplicacion } from '../hooks/useDialogosAplicacion';
import { useNavegacionDesdeNotificacionesPush } from '../hooks/useNavegacionDesdeNotificacionesPush';
import { useActualizacionAplicacion } from '../hooks/useActualizacionAplicacion';
import { CorreoScreen, type BorradorRegistroCorreo } from '../screens/PantallaCorreo';
import { CompletarDatosScreen, type DatosPersonalesFormulario } from '../screens/PantallaCompletarDatos';
import { HomeScreen } from '../screens/PantallaInicio';
import { LoginScreen } from '../screens/PantallaInicioSesion';
import { CortinaDeColor } from '../components/transiciones/CortinaDeColor';
import { LogoPin } from '../components/marca/LogoPin';
import { ToastRolConductorBloqueado } from '../components/ToastRolConductorBloqueado';
import { ProfileScreen } from '../screens/PantallaPerfil';
import { ReservasScreen } from '../../modules/reservas';
import { MensajesScreen } from '../screens/PantallaMensajes';
import { MisViajesScreen } from '../screens/PantallaMisViajes';
import { ViajesCompartidosScreen } from '../screens/PantallaViajesCompartidos';
import { SinConexion } from '../screens/PantallaSinConexion';
import { PantallaActualizacionDisponible } from '../screens/PantallaActualizacionDisponible';
import { RecuperarContrasenaScreen } from '../screens/PantallaRecuperarContrasena';
import { RestablecerContrasenaScreen } from '../screens/PantallaRestablecerContrasena';
import { TabBar, TabId } from './BarraPestanas';
import { decodificarSegmentoDeepLink } from '../../core/utils/deepLinks';
import { leerIdsDeepLinkViajesCompartidos } from '../../core/utils/enlacesViajesCompartidos';
import type { BorradorAlertaRuta, EntradaReserva, Subpantalla, VistaAuth } from './TiposNavegacion';
import { SubpantallaActiva } from './SubpantallaActiva';
import { TourInicialOverlay } from '../components/TourInicialOverlay';
import { crearPasosTourInicial, CLAVE_TOUR_INICIAL_COMPLETADO } from '../utils/tourInicial';

/** Tiempo mínimo que se ve el splash para que la animación se aprecie. */
const SPLASH_MINIMO_MS = 700;

const MaskedView = MaskedViewNativo as unknown as ComponentType<{
  style?: StyleProp<ViewStyle>;
  maskElement: ReactElement;
  children?: ReactNode;
  androidRenderingMode?: 'hardware' | 'software';
}>;
/** Mantiene el splash por encima de la aplicación hasta completar el fundido. */
//const MANTENER_SPLASH_VISIBLE = true; //PROBAR PANTALLA DE CARGA

export function AppNavigator() {
  const [splashSaliendo, setSplashSaliendo] = useState(false);
  const [splashVisible, setSplashVisible] = useState(true);

  const iniciarSalidaSplash = useCallback(() => {
    //if (MANTENER_SPLASH_VISIBLE) return; //PROBAR PANTALLA DE CARGA
    setSplashSaliendo(true);
  }, []);

  const finalizarSalidaSplash = useCallback(() => {
    setSplashVisible(false);
  }, []);

  return (
    <View style={styles.raiz}>
      <AppNavigatorContenido onPreparado={iniciarSalidaSplash} />
      {splashVisible ? (
        <View
          pointerEvents="auto"
          style={StyleSheet.absoluteFill}
        >
          <SplashView
            saliendo={splashSaliendo}
            onSalidaCompleta={finalizarSalidaSplash}
          />
        </View>
      ) : null}
    </View>
  );
}

/** Gestiona las vistas principales mientras el splash permanece superpuesto. */
function AppNavigatorContenido({
  onPreparado,
}: {
  onPreparado: () => void;
}) {
  const insets = useSafeAreaInsets();

  // El destino de desenfoque contiene únicamente las pantallas, nunca la navegación.
  const blurTargetRef = useRef<React.ComponentRef<typeof View> | null>(null);

  // Debe coincidir con el marginBottom aplicado por TabBar.
  const margenInferiorBarra = Math.max(insets.bottom - 14, spacing.sm);
  const alturaFranjaInferior = margenInferiorBarra + 20;

  // expo-blur tiene soporte nativo para iOS y Android en este SDK.
  const desenfoqueDisponible =
    Platform.OS === 'ios' || Platform.OS === 'android';

  const {
    usuario,
    restaurando,
    reintentarRestauracion,
    restauracionFallida,
    registrar,
    confirmarRegistro,
    reenviarCodigoRegistro,
    iniciarSesionConCorreo,
    iniciarSesionConGoogle,
    iniciarSesionConApple,
    cancelarInicioSocialPendiente,
    solicitarRecuperacionContrasena,
    restablecerContrasena,
    ingresando,
    actualizarUsuario,
    cerrarSesion,
  } = useAuth();

  const { conectado, verificando, falloReintento, reintentar } = useConexion();

  const reintentarSplash = useCallback(async () => {
    await reintentar();
    await reintentarRestauracion();
  }, [reintentar, reintentarRestauracion]);

  const { actualizacion } = useActualizacionAplicacion(conectado, restaurando);
  const { alertar: mostrarAlerta, renderDialogo, renderToast } = useDialogosAplicacion();
  const [avisoRolConductorVisible, setAvisoRolConductorVisible] = useState(false);
  const ocultarAvisoRolConductor = useCallback(() => setAvisoRolConductorVisible(false), []);

  const [pestana, setPestana] = useState<TabId>('home');
  const [solicitudVolverArribaHome, setSolicitudVolverArribaHome] = useState(0);
  const [solicitudVolverArribaReservas, setSolicitudVolverArribaReservas] = useState(0);
  const [solicitudVolverArribaMensajes, setSolicitudVolverArribaMensajes] = useState(0);
  const [solicitudVolverArribaPerfil, setSolicitudVolverArribaPerfil] = useState(0);
  const [solicitudAbrirAsientosMisViajes, setSolicitudAbrirAsientosMisViajes] = useState(0);
  const [solicitudRestablecerFiltrosMisViajes, setSolicitudRestablecerFiltrosMisViajes] = useState(0);

  // Las pestañas se montan al visitarlas y permanecen vivas al cambiar de sección.
  const [pestanasMontadas, setPestanasMontadas] = useState<TabId[]>(['home']);
  const [chatsNoLeidos, setChatsNoLeidos] = useState(0);
  const [reservasPendientes, setReservasPendientes] = useState(0);
  const [chatAbierto, setChatAbierto] = useState(false);
  const [tecladoVisible, setTecladoVisible] = useState(false);

  const aperturaChatViajeEnCursoRef = useRef(false);
  const aperturaChatViajeVersionRef = useRef(0);

  const {
    roles: rolesActuales,
    cargando: rolesCargando,
    error: rolesError,
    recargar: recargarRoles,
    sincronizarRoles,
  } = useRoles(
    usuario?.googleId ?? null,
    Boolean(usuario && conectado),
  );

  const [vista, setVista] = useState<VistaAuth>('login');
  const [mantenerRegistroTrasVerificacion, setMantenerRegistroTrasVerificacion] = useState(false);

  // La fecha se mantiene solo en memoria hasta completar la autenticación.
  const [datosPersonalesPreAuth, setDatosPersonalesPreAuth] = useState<DatosPersonalesFormulario | null>(null);
  const [editarDatosRegistro, setEditarDatosRegistro] = useState(false);
  const [borradorCorreoRegistro, setBorradorCorreoRegistro] = useState<BorradorRegistroCorreo | null>(null);

  const guardarBorradorCorreoRegistro = useCallback((borrador: BorradorRegistroCorreo) => {
    setBorradorCorreoRegistro(borrador);
  }, []);

  const [accionEdadPendiente, setAccionEdadPendiente] = useState<'registro' | 'google' | 'apple' | null>(null);
  const [tokenRecuperacion, setTokenRecuperacion] = useState<string | null>(null);
  const [sub, setSub] = useState<Subpantalla | null>(null);
  const [subChat, setSubChat] = useState<Subpantalla | null>(null);

  // El handler raíz queda debajo de los handlers internos para que modales y
  // controles puedan consumir primero el gesto/botón Atrás de Android.
  const subActualRef = useRef<Subpantalla | null>(sub);
  const subChatActualRef = useRef<Subpantalla | null>(subChat);

  subChatActualRef.current = subChat;
  subActualRef.current = sub;

  useEffect(() => {
    const suscripcion = BackHandler.addEventListener('hardwareBackPress', () => {
      if (subChatActualRef.current) {
        setSubChat(null);
        return true;
      }

      if (!subActualRef.current) return false;

      // El editor de perfil confirma por su cuenta si hay cambios sin guardar.
      if (subActualRef.current.tipo === 'editarPerfil') return false;

      setSub(null);
      setSubChat(null);
      return true;
    });

    return () => suscripcion.remove();
  }, []);

  const [entradaReserva, setEntradaReserva] = useState<EntradaReserva | null>(null);
  const limpiarEntradaReserva = useCallback(() => setEntradaReserva(null), []);
  const [codigoInvitacionPendiente, setCodigoInvitacionPendiente] = useState<string | null>(null);
  const [viajesCompartidosPendientes, setViajesCompartidosPendientes] = useState<string[]>([]);
  const [splashListo, setSplashListo] = useState(false);
  const splashPreparadoRef = useRef(false);
  const [arranqueInicialCompletado, setArranqueInicialCompletado] = useState(false);
  const [mostrarCortinaIngreso, setMostrarCortinaIngreso] = useState(false);
  const [datosInicioListos, setDatosInicioListos] = useState(false);
  const [inicioEntradaHome, setInicioEntradaHome] = useState<number | null>(null);
  const ingresoSolicitadoRef = useRef(false);
  const omitirCortinaIngresoCorreoRef = useRef(false);
  const [cuentaCreadaVisible, setCuentaCreadaVisible] = useState(false);
  const [modoActivo, setModoActivo] = useState<'pasajero' | 'conductor' | null>(null);
  const [estadoTourInicial, setEstadoTourInicial] = useState<'cargando' | 'pendiente' | 'activo' | 'completado'>('cargando');
  const [pasoTourInicial, setPasoTourInicial] = useState(0);
  const [rectanguloTourInicial, setRectanguloTourInicial] = useState<LayoutRectangle | null>(null);

  const finalizarCuentaCreada = useCallback(() => setCuentaCreadaVisible(false), []);

  // Conserva el intento de ingreso hasta que el usuario esté disponible.
  useEffect(() => {
    if (omitirCortinaIngresoCorreoRef.current) {
      if (!ingresando && usuario?.nombreConfirmado === true && usuario.fechaNacimiento) {
        omitirCortinaIngresoCorreoRef.current = false;
        ingresoSolicitadoRef.current = false;
      }
      return;
    }

    if (ingresando) ingresoSolicitadoRef.current = true;

    if (!usuario) {
      if (!ingresando) {
        ingresoSolicitadoRef.current = false;
        setMostrarCortinaIngreso(false);
        setDatosInicioListos(false);
      }
      return;
    }

    const perfilCompleto =
      usuario.nombreConfirmado === true &&
      Boolean(usuario.fechaNacimiento);

    if (
      !perfilCompleto ||
      (!ingresoSolicitadoRef.current && !cuentaCreadaVisible)
    ) {
      return;
    }

    ingresoSolicitadoRef.current = false;

    // Evita reiniciar una transición que ya está mostrando la entrada al Home.
    if (mostrarCortinaIngreso) return;

    setMostrarCortinaIngreso(true);
    setDatosInicioListos(false);
    setInicioEntradaHome(null);
  }, [
    usuario?.googleId,
    usuario?.nombreConfirmado,
    usuario?.fechaNacimiento,
    ingresando,
    cuentaCreadaVisible,
    mostrarCortinaIngreso,
  ]);

  // Completa el arranque una sola vez y evita volver a mostrar SplashView al regresar.
  useEffect(() => {
    if (
      arranqueInicialCompletado
      || !splashListo
      || restaurando
      || restauracionFallida
      || (!usuario && !conectado)
    ) {
      return;
    }

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setArranqueInicialCompletado(true);
  }, [
    arranqueInicialCompletado,
    splashListo,
    restaurando,
    restauracionFallida,
    usuario,
    conectado,
  ]);

  // Informa que Home terminó de preparar sus datos iniciales.
  const marcarDatosInicioListos = useCallback(() => {
    setDatosInicioListos(true);
  }, []);

  // Activa la entrada escalonada de los elementos de Home.
  const iniciarAnimacionHome = useCallback(() => {
    setInicioEntradaHome(1);
  }, []);

  // Retira definitivamente la cortina.
  const finalizarCortinaIngreso = useCallback(() => {
    setMostrarCortinaIngreso(false);
    setCuentaCreadaVisible(false);
  }, []);

  /** Actualiza el perfil sin cerrar el flujo visual del registro. */
  const actualizarDatosPersonalesUsuario = useCallback(async (
    datos: DatosPersonalesFormulario,
  ) => {
    const actualizado = await container.updateProfile.ejecutar({
      nombre: datos.nombre,
      fechaNacimiento: datos.fechaNacimiento,
    });

    actualizarUsuario(actualizado);
  }, [actualizarUsuario]);

  /** Guarda los datos personales después de autenticar la cuenta. */
  const guardarDatosPersonales = useCallback(async (
    datos: DatosPersonalesFormulario,
  ) => {
    await actualizarDatosPersonalesUsuario(datos);
    setDatosPersonalesPreAuth(null);
    setEditarDatosRegistro(false);
    setBorradorCorreoRegistro(null);
    setAccionEdadPendiente(null);
    setCuentaCreadaVisible(true);
  }, [actualizarDatosPersonalesUsuario]);

  /** Guarda el perfil pendiente y finaliza el registro después de mostrar el éxito. */
  const finalizarRegistroCorreo = useCallback(async () => {
    if (datosPersonalesPreAuth) {
      await actualizarDatosPersonalesUsuario(datosPersonalesPreAuth);
    }

    setDatosPersonalesPreAuth(null);
    setEditarDatosRegistro(false);
    setBorradorCorreoRegistro(null);
    setAccionEdadPendiente(null);
    setCuentaCreadaVisible(false);
    setMostrarCortinaIngreso(false);
    ingresoSolicitadoRef.current = false;
    setMantenerRegistroTrasVerificacion(false);
  }, [datosPersonalesPreAuth, actualizarDatosPersonalesUsuario]);

  /** Continúa el alta según el proveedor seleccionado. */
  const continuarDatosPersonales = useCallback(async (
    datos: DatosPersonalesFormulario,
  ) => {
    setDatosPersonalesPreAuth(datos);

    if (accionEdadPendiente === 'registro') {
      setEditarDatosRegistro(false);
      setVista('registro');
      return;
    }

    if (accionEdadPendiente === 'google') {
      const requiereEdad = await iniciarSesionConGoogle(
        datos.fechaNacimiento,
      );

      if (requiereEdad) {
        throw new Error('No pudimos verificar tu fecha de nacimiento.');
      }

      await guardarDatosPersonales(datos);
      return;
    }

    if (accionEdadPendiente === 'apple') {
      const requiereEdad = await iniciarSesionConApple(
        datos.fechaNacimiento,
      );

      if (requiereEdad) {
        throw new Error('No pudimos verificar tu fecha de nacimiento.');
      }

      await guardarDatosPersonales(datos);
      return;
    }

    throw new Error('No pudimos identificar el proceso de registro.');
  }, [
    accionEdadPendiente,
    iniciarSesionConGoogle,
    iniciarSesionConApple,
    guardarDatosPersonales,
  ]);

  const solicitarRegistro = useCallback(() => {
    setDatosPersonalesPreAuth(null);
    setEditarDatosRegistro(false);
    setBorradorCorreoRegistro(null);
    setAccionEdadPendiente('registro');
    setVista('edad');
  }, []);

  const solicitarEdadProveedor = useCallback((proveedor: 'google' | 'apple') => {
    setAccionEdadPendiente(proveedor);
    setVista('edad');
  }, []);

  // Abandona el registro incompleto y vuelve al inicio de sesión.
  const volverDesdeCompletarDatos = useCallback(async () => {
    setDatosPersonalesPreAuth(null);
    setEditarDatosRegistro(false);
    setBorradorCorreoRegistro(null);
    setAccionEdadPendiente(null);
    setCuentaCreadaVisible(false);

    if (usuario) {
      await cerrarSesion().catch(() => undefined);
    } else {
      cancelarInicioSocialPendiente();
    }

    setVista('login');
  }, [
    usuario,
    cerrarSesion,
    cancelarInicioSocialPendiente,
  ]);

  useEffect(() => {
    let vigente = true;

    void AsyncStorage.getItem(CLAVE_TOUR_INICIAL_COMPLETADO)
      .then(valor => {
        if (vigente) setEstadoTourInicial(valor === 'si' ? 'completado' : 'pendiente');
      })
      .catch(() => {
        if (vigente) setEstadoTourInicial('pendiente');
      });

    return () => { vigente = false; };
  }, []);

  useEffect(() => {
    const eventoMostrar = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const eventoOcultar = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const alMostrar = Keyboard.addListener(eventoMostrar, () => setTecladoVisible(true));
    const alOcultar = Keyboard.addListener(eventoOcultar, () => setTecladoVisible(false));

    return () => {
      alMostrar.remove();
      alOcultar.remove();
    };
  }, []);

  // Captura Atrás de Android mientras se completa el registro.
  useEffect(() => {
    const completandoDatos = usuario
      ? usuario.nombreConfirmado !== true || !usuario.fechaNacimiento
      : vista === 'edad' || (vista === 'registro' && (!datosPersonalesPreAuth || editarDatosRegistro));

    if (!completandoDatos) return;

    const suscripcion = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        void volverDesdeCompletarDatos();
        return true;
      },
    );

    return () => suscripcion.remove();
  }, [
    usuario,
    vista,
    datosPersonalesPreAuth,
    editarDatosRegistro,
    volverDesdeCompletarDatos,
  ]);

  useEffect(() => {
    const t = setTimeout(() => setSplashListo(true), SPLASH_MINIMO_MS);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const procesarUrl = (url: string | null | undefined) => {
      if (!url) return;

      const dominio = (
        Constants.expoConfig?.extra?.appLinks as { domain?: string } | undefined
      )?.domain?.trim();

      const prefijoRecuperacion = dominio
        ? `https://${dominio}/auth/reset-password/`
        : '';

      if (prefijoRecuperacion && url.startsWith(prefijoRecuperacion)) {
        const tokenCodificado = url.slice(prefijoRecuperacion.length).split('/')[0].split('?')[0].split('#')[0];
        const token = decodificarSegmentoDeepLink(tokenCodificado);

        if (token) {
          setTokenRecuperacion(token);
          setVista('login');
          setSub(null);
        }

        return;
      }

      const idsCompartidos = leerIdsDeepLinkViajesCompartidos(url, dominio);

      if (idsCompartidos.length > 0) {
        setViajesCompartidosPendientes(idsCompartidos);
        return;
      }

      const prefijo = 'rutacompartida://amigos/invitacion/';

      if (!url.startsWith(prefijo)) return;

      const codigoCodificado = url.slice(prefijo.length).split('/')[0].split('?')[0].split('#')[0];
      const codigo = decodificarSegmentoDeepLink(codigoCodificado);

      if (codigo) setCodigoInvitacionPendiente(codigo);
    };

    Linking.getInitialURL().then(procesarUrl).catch(() => undefined);

    const suscripcion = Linking.addEventListener('url', evento => procesarUrl(evento.url));

    return () => suscripcion.remove();
  }, []);

  // Al cambiar de usuario (login o logout) volvemos a un estado limpio.
  useEffect(() => {
    // El cambio de usuario invalida la navegación y las respuestas asíncronas anteriores.
    aperturaChatViajeVersionRef.current += 1;
    aperturaChatViajeEnCursoRef.current = false;

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVista('login');
    setPestana('home');
    setPestanasMontadas(['home']);
    setSolicitudAbrirAsientosMisViajes(0);
    setChatsNoLeidos(0);
    setReservasPendientes(0);
    setChatAbierto(false);
    setSub(null);
    setEntradaReserva(null);
    setModoActivo(null);
    setCuentaCreadaVisible(false);
    setEditarDatosRegistro(false);
    setBorradorCorreoRegistro(null);
    setAccionEdadPendiente(null);

    if (!usuario) {
      setDatosPersonalesPreAuth(null);
      cancelarInicioSocialPendiente();
    }
  }, [usuario?.googleId, cancelarInicioSocialPendiente]);

  // El badge se consulta independientemente de que la sección Mensajes ya haya sido visitada.
  useEffect(() => {
    if (!usuario?.googleId || !conectado) return;

    let vigente = true;

    const actualizarContadorChats = async () => {
      if (!vigente) return;

      try {
        const [viajes, amigos] = await Promise.all([
          container.viajesApi.obtenerConversaciones(),
          container.viajesApi.obtenerConversacionesAmigos(),
        ]);

        if (!vigente) return;

        const chatsNuevos = viajes.filter(conversacion => conversacion.no_leidos > 0).length
          + amigos.filter(conversacion => conversacion.no_leidos > 0).length;

        setChatsNoLeidos(chatsNuevos);
      } catch {
        // Una caída temporal no cambia el último contador conocido.
      }
    };

    const detener = iniciarIntervaloEnPrimerPlano(actualizarContadorChats, 30000);

    return () => {
      vigente = false;
      detener();
    };
  }, [usuario?.googleId, conectado]);

  const modoActual = modoActivo ?? (rolesActuales.includes('pasajero') ? 'pasajero' : 'conductor');
  const esConductor = modoActual === 'conductor' && rolesActuales.includes('conductor');

  // Sincroniza el badge de la pestaña contextual según el rol activo.
  useEffect(() => {
    if (!usuario?.googleId || !conectado) return;

    let vigente = true;

    const actualizarSolicitudesPendientes = async () => {
      if (!vigente) return;

      try {
        const cantidad = esConductor
          ? (await container.obtenerResumenConductor.ejecutar()).solicitudesPendientes
          : (await container.reservas.obtenerMisSolicitudes())
            .filter(solicitud => solicitud.estado === 'pendiente').length;

        if (vigente) setReservasPendientes(cantidad);
      } catch {
        // Un fallo de red conserva el último contador confirmado.
      }
    };

    const detener = iniciarIntervaloEnPrimerPlano(actualizarSolicitudesPendientes, 45000);

    return () => {
      vigente = false;
      detener();
    };
  }, [usuario?.googleId, conectado, esConductor]);

  const seleccionarPestana = useCallback((id: TabId) => {
    setPestanasMontadas(actuales => actuales.includes(id) ? actuales : [...actuales, id]);
    setPestana(id);
  }, []);

  const pasosTourInicial = useMemo(() => crearPasosTourInicial(esConductor), [esConductor]);

  const completarTourInicial = useCallback(() => {
    setEstadoTourInicial('completado');
    setRectanguloTourInicial(null);

    void AsyncStorage.setItem(CLAVE_TOUR_INICIAL_COMPLETADO, 'si').catch(error => {
      if (__DEV__) console.warn('No se pudo guardar el final del recorrido inicial:', error);
    });
  }, []);

  const avanzarTourInicial = useCallback(() => {
    const siguiente = pasoTourInicial + 1;

    if (siguiente >= pasosTourInicial.length) {
      completarTourInicial();
      return;
    }

    setRectanguloTourInicial(null);
    setPasoTourInicial(siguiente);
    seleccionarPestana(pasosTourInicial[siguiente].pestana);
  }, [pasoTourInicial, pasosTourInicial, completarTourInicial, seleccionarPestana]);

  const retrocederTourInicial = useCallback(() => {
    if (pasoTourInicial <= 0) return;

    const anterior = pasoTourInicial - 1;

    setRectanguloTourInicial(null);
    setPasoTourInicial(anterior);
    seleccionarPestana(pasosTourInicial[anterior].pestana);
  }, [pasoTourInicial, pasosTourInicial, seleccionarPestana]);

  const medirPestanaTourInicial = useCallback((id: TabId, rectangulo: LayoutRectangle) => {
    if (estadoTourInicial !== 'activo' || pasosTourInicial[pasoTourInicial]?.pestana !== id) return;
    setRectanguloTourInicial(rectangulo);
  }, [estadoTourInicial, pasosTourInicial, pasoTourInicial]);

  useEffect(() => {
    if (
      estadoTourInicial !== 'pendiente'
      || !usuario
      || usuario.nombreConfirmado !== true
      || !usuario.fechaNacimiento
      || restaurando
      || ingresando
      || !splashListo
      || !conectado
      || rolesCargando
      || sub !== null
      || Boolean(tokenRecuperacion)
      || cuentaCreadaVisible
      || chatAbierto
      || tecladoVisible
    ) return;

    // El recorrido comienza una sola vez por instalación, después de entrar a la app.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEstadoTourInicial('activo');
    setPasoTourInicial(0);
    setRectanguloTourInicial(null);
    seleccionarPestana('home');
  }, [
    estadoTourInicial, usuario, restaurando, ingresando, splashListo, conectado,
    rolesCargando, sub, tokenRecuperacion, cuentaCreadaVisible, chatAbierto,
    tecladoVisible, seleccionarPestana,
  ]);

  // Handlers estables para que React.memo en TripCard no pierda su beneficio
  // cada vez que el navegador vuelve a renderizar por cambios de navegación.
  const solicitarPaqueteDesdeInicio = useCallback((viaje: Ride) => {
    setSub({ tipo: 'paquete', viaje });
  }, []);

  const abrirPerfilPublicoDesdeInicio = useCallback((usuarioId: string) => {
    setSub({ tipo: 'perfilPublico', usuarioId });
  }, []);

  const seguirViajeDesdeInicio = useCallback((viajeId: string) => {
    setSub({ tipo: 'seguimiento', viajeId, modo: esConductor ? 'conductor' : 'pasajero' });
  }, [esConductor]);

  /** Aplica los roles confirmados y entra automáticamente al modo recién habilitado. */
  const manejarRolesActualizados = useCallback((roles: RolViajes[]) => {
    sincronizarRoles(roles);

    if (roles.includes('conductor')) {
      setModoActivo('conductor');
      seleccionarPestana('home');
      setSub(null);
      return;
    }

    if (modoActivo === 'conductor') setModoActivo('pasajero');
  }, [modoActivo, seleccionarPestana, sincronizarRoles]);

  const irAReservasDesdeInicio = useCallback(() => {
    seleccionarPestana('reservas');
  }, [seleccionarPestana]);

  const abrirChatDeViaje = async (viajeId: string, nombreContacto?: string) => {
    // Evita dobles aperturas y descarta resultados de una sesión que ya cambió.
    if (aperturaChatViajeEnCursoRef.current) return;

    const versionSolicitud = aperturaChatViajeVersionRef.current;
    aperturaChatViajeEnCursoRef.current = true;

    try {
      const conversaciones = await container.viajesApi.obtenerConversaciones();

      if (versionSolicitud !== aperturaChatViajeVersionRef.current) return;

      const viajeIdNormalizado = String(viajeId).trim();
      const conversacion = conversaciones.find(item =>
        String(item.viaje_id).trim() === viajeIdNormalizado && Boolean(item.id?.trim()),
      );

      if (!conversacion) {
        mostrarAlerta('Chat no disponible', 'No encontramos la conversación de este viaje. Volvé a intentarlo desde tus reservas.');
        return;
      }

      setSubChat({
        tipo: 'mensajes',
        conversacionId: conversacion.id,
        nombreContactoInicial:
          nombreContacto?.trim() || conversacion.otro_nombre?.trim() || undefined,
      });
    } catch (e) {
      if (versionSolicitud !== aperturaChatViajeVersionRef.current) return;

      mostrarAlerta('No se pudo abrir el chat', e instanceof Error ? e.message : 'Revisá tu conexión e intentá nuevamente.');
    } finally {
      if (versionSolicitud === aperturaChatViajeVersionRef.current) {
        aperturaChatViajeEnCursoRef.current = false;
      }
    }
  };

  const cambiarModo = (rol: 'pasajero' | 'conductor') => {
    if (!rolesActuales.includes(rol)) {
      setSub({ tipo: rol === 'conductor' ? 'habilitacionConductor' : 'roles' });
      return;
    }

    setModoActivo(rol);
    seleccionarPestana('home');
    setSub(null);
  };

  const cambiarPestana = (id: TabId) => {
    setEntradaReserva(null);
    seleccionarPestana(id);
  };

  useEffect(() => {
    if (!usuario || !codigoInvitacionPendiente) return;

    // eslint-disable-next-line react-hooks/set-state-in-effect -- Consume el deep link recibido para navegar una sola vez.
    setSub({ tipo: 'amigos', codigoInicial: codigoInvitacionPendiente });
    setCodigoInvitacionPendiente(null);
  }, [usuario, codigoInvitacionPendiente]);

  const sesionListaParaPush = Boolean(usuario && usuario.nombreConfirmado === true);
  const usuarioIdPush = usuario?.googleId;

  const serviciosDestinoPush = useMemo(() => ({
    obtenerConversacionDeMensaje: (mensajeId: string) =>
      container.viajesApi.obtenerConversacionDeMensaje(mensajeId),
    obtenerConversacionDeMensajeAmigo: (mensajeId: string) =>
      container.viajesApi.obtenerConversacionDeMensajeAmigo(mensajeId),
    obtenerContextoSolicitud: (solicitudId: string) =>
      container.reservas.obtenerContextoSolicitud(solicitudId),
  }), []);

  useNavegacionDesdeNotificacionesPush({
    sesionLista: sesionListaParaPush,
    usuarioId: usuarioIdPush,
    servicios: serviciosDestinoPush,
    abrirDestino: setSub,
  });

  // Determina cuándo ya hay una pantalla real para descubrir bajo el splash.
  const falloConexion = restauracionFallida || (!usuario && !conectado);
  const falloInicialDefinitivo = falloConexion && !restaurando && !verificando;

  useEffect(() => {
    if (
      !splashListo
      || (!arranqueInicialCompletado && !falloInicialDefinitivo)
      || splashPreparadoRef.current
    ) {
      return;
    }

    splashPreparadoRef.current = true;
    onPreparado();
  }, [
    splashListo,
    arranqueInicialCompletado,
    falloInicialDefinitivo,
    onPreparado,
  ]);

  // Mantiene el splash mientras se restaura la sesión o se comprueba la conexión.
  if (!arranqueInicialCompletado) {
    const preparandoTrasReintento =
      splashPreparadoRef.current && !falloConexion;

    if (
      falloConexion ||
      restaurando ||
      verificando ||
      preparandoTrasReintento
    ) {
      return (
        <SinConexion
          onReintentar={reintentarSplash}
          reintentando={
            restaurando ||
            verificando ||
            preparandoTrasReintento
          }
          falloReintento={falloReintento}
        />
      );
    }

    return null;
  }

  // Conserva esta pantalla para usuarios que ya iniciaron sesión.
  if (!conectado) {
    return (
      <SinConexion
        onReintentar={reintentar}
        reintentando={verificando}
        falloReintento={falloReintento}
      />
    );
  }

  if (actualizacion?.obligatoria) {
    return (
      <PantallaActualizacionDisponible
        versionActual={actualizacion.versionActual}
        versionDisponible={actualizacion.versionDisponible}
        urlActualizacion={actualizacion.urlActualizacion}
      />
    );
  }

  // El enlace de recuperación se procesa antes de las vistas autenticadas para funcionar también con sesión abierta.
  if (tokenRecuperacion) {
    return (
      <RestablecerContrasenaScreen
        token={tokenRecuperacion}
        onRestablecer={restablecerContrasena}
        onVolverLogin={() => {
          setTokenRecuperacion(null);
          setVista('correo');
        }}
      />
    );
  }

  // Los enlaces compartidos son públicos: permiten ver la ficha aun antes de iniciar sesión.
  if (viajesCompartidosPendientes.length > 0) {
    return (
      <ViajesCompartidosScreen
        ids={viajesCompartidosPendientes}
        onCerrar={() => setViajesCompartidosPendientes([])}
      />
    );
  }

  // 2) Sin sesión: el acceso vuelve directamente al login. La edad se verifica
  // únicamente al iniciar un registro o cuando OAuth identifica una cuenta nueva.
  if (!usuario || mantenerRegistroTrasVerificacion) {
    const volver = () => setVista('login');

    if (vista === 'edad') {
      return (
        <CompletarDatosScreen
          nombreInicial={datosPersonalesPreAuth?.nombre}
          fechaNacimientoInicial={datosPersonalesPreAuth?.fechaNacimiento}
          tipoRegistro={
            accionEdadPendiente === 'registro'
              ? 'correo'
              : 'social'
          }
          pasoInicial={1}
          onContinuar={continuarDatosPersonales}
          onVolver={volverDesdeCompletarDatos}
        />
      );
    }

    if (vista === 'registro') {
      if (!datosPersonalesPreAuth || editarDatosRegistro) {
        return (
          <CompletarDatosScreen
            tipoRegistro="correo"
            pasoInicial={1}
            nombresIniciales={datosPersonalesPreAuth?.nombres}
            apellidosIniciales={datosPersonalesPreAuth?.apellidos}
            nombreInicial={datosPersonalesPreAuth?.nombre}
            fechaNacimientoInicial={datosPersonalesPreAuth?.fechaNacimiento}
            onContinuar={continuarDatosPersonales}
            onVolver={volverDesdeCompletarDatos}
          />
        );
      }

      const datosRegistro = datosPersonalesPreAuth;

      return (
        <CorreoScreen
          modo="registro"
          borradorInicial={borradorCorreoRegistro ?? undefined}
          onBorradorChange={guardarBorradorCorreoRegistro}
          onEnviar={(correo, contrasena) =>
            registrar(
              correo,
              contrasena,
              datosRegistro.fechaNacimiento,
            )
          }
          onConfirmar={async (correo, codigo) => {
            setMantenerRegistroTrasVerificacion(true);
            omitirCortinaIngresoCorreoRef.current = true;

            try {
              // La animación de éxito depende solamente de la respuesta de verificación.
              // El perfil se guarda después, al continuar desde la pantalla de éxito.
              await confirmarRegistro(correo, codigo);
            } catch (error) {
              omitirCortinaIngresoCorreoRef.current = false;
              setMantenerRegistroTrasVerificacion(false);
              throw error;
            }
          }}
          onFinalizarRegistro={finalizarRegistroCorreo}
          onReenviar={reenviarCodigoRegistro}
          onVolver={() => setEditarDatosRegistro(true)}
        />
      );
    }

    if (vista === 'correo') {
      return (
        <CorreoScreen
          modo="login"
          onEnviar={(correo, contrasena) => iniciarSesionConCorreo(correo, contrasena)}
          onVolver={volver}
          onRecuperarContrasena={() => setVista('recuperar')}
          onRegistrarse={solicitarRegistro}
        />
      );
    }

    if (vista === 'recuperar') {
      return (
        <RecuperarContrasenaScreen
          onEnviar={solicitarRecuperacionContrasena}
          onVolver={() => setVista('correo')}
        />
      );
    }

    return (
      <LoginScreen
        onIngresarConCorreo={() => setVista('correo')}
        onRegistrarse={solicitarRegistro}
        onRequiereVerificarEdad={solicitarEdadProveedor}
      />
    );
  }

  // Toda cuenta debe confirmar un nombre antes de acceder al resto de la aplicación.
  if (usuario.nombreConfirmado !== true || !usuario.fechaNacimiento) {
    return (
      <CompletarDatosScreen
        key={usuario.googleId}
        tipoRegistro="perfil"
        pasoInicial={1}
        onContinuar={guardarDatosPersonales}
        onVolver={volverDesdeCompletarDatos}
      />
    );
  }

  // Las subpantallas se dibujan por encima sin desmontar las pestañas cacheadas.
  const pantallaSub = sub ? (
    <SubpantallaActiva
      sub={sub}
      activa={pestana}
      esConductor={esConductor}
      onCerrar={() => setSub(null)}
      onCambiarSub={setSub}
      seleccionarPestana={seleccionarPestana}
      cambiarPestana={cambiarPestana}
      abrirChatDeViaje={abrirChatDeViaje}
      setEntradaReserva={setEntradaReserva}
      serviciosAmigos={container.amigos}
      serviciosReservas={container.serviciosReservas}
      onRolesActualizados={manejarRolesActualizados}
      roles={rolesActuales}
      rolesCargando={rolesCargando}
      serviciosMochileros={container.mochileros}
      onVerMisViajes={() => {
        setSolicitudRestablecerFiltrosMisViajes(actual => actual + 1);
        setSub(null);
        seleccionarPestana('mis-viajes');
      }}
    />
  ) : null;

  // El chat se dibuja encima de la subpantalla actual sin desmontarla.
  const pantallaChat = subChat ? (
    <SubpantallaActiva
      sub={subChat}
      activa={pestana}
      esConductor={esConductor}
      onCerrar={() => setSubChat(null)}
      onCambiarSub={setSubChat}
      seleccionarPestana={seleccionarPestana}
      cambiarPestana={cambiarPestana}
      abrirChatDeViaje={abrirChatDeViaje}
      setEntradaReserva={setEntradaReserva}
      serviciosAmigos={container.amigos}
      serviciosReservas={container.serviciosReservas}
      onRolesActualizados={manejarRolesActualizados}
      roles={rolesActuales}
      rolesCargando={rolesCargando}
      serviciosMochileros={container.mochileros}
      onVerMisViajes={() => {
        setSolicitudRestablecerFiltrosMisViajes(actual => actual + 1);
        setSub(null);
        setSubChat(null);
        seleccionarPestana('mis-viajes');
      }}
    />
  ) : null;

  return (
    <View style={styles.raiz}>
      <BlurTargetView ref={blurTargetRef} style={styles.contenido}>
        {pestanasMontadas.includes('home') ? (
          <View
            pointerEvents={pestana === 'home' ? 'auto' : 'none'}
            style={pestana === 'home' ? styles.pantallaTabVisible : styles.pantallaTabOculta}
          >
            <HomeScreen
              onSolicitarPaquete={solicitarPaqueteDesdeInicio}
              onAbrirNotificaciones={() => setSub({ tipo: 'notificaciones' })}
              onVerTodosEventos={() => setSub({ tipo: 'eventos' })}
              onAbrirPerfilPublico={abrirPerfilPublicoDesdeInicio}
              onReservaConfirmada={(viaje, asientos, estadoSolicitud, solicitud) => setSub({ tipo: 'reservaConfirmada', viaje, asientos, estadoSolicitud, solicitud })}
              onSeguirViaje={seguirViajeDesdeInicio}
              onPublicarViaje={() => setSub(esConductor ? { tipo: 'publicar' } : { tipo: 'habilitacionConductor' })}
              onVerMisReservas={() => esConductor ? setSub({ tipo: 'reservas', vistaInicial: 'recibidas' }) : irAReservasDesdeInicio()}
              onAbrirSolicitudesViaje={(borrador?: BorradorAlertaRuta) => { setSub({ tipo: 'solicitudesViaje', borrador })}}
              onVerMisViajes={() => seleccionarPestana('mis-viajes')}
              onAdministrarAsientosProximoViaje={() => {
                setSolicitudAbrirAsientosMisViajes(actual => actual + 1);
                seleccionarPestana('mis-viajes');
              }}
              onCobrarQrViaje={viajeId => setSub({
                tipo: 'seguimiento',
                viajeId,
                modo: 'conductor',
                abrirCobroAlEntrar: true,
              })}
              onAbrirHabilitacionConductor={() => setSub({ tipo: 'habilitacionConductor' })}
              onAvisoRolConductorBloqueado={() => setAvisoRolConductorVisible(true)}
              onAbrirMisPaquetes={() => setSub({ tipo: 'misPaquetes' })}
              onAbrirMisDocumentos={() => setSub({ tipo: 'misDocumentos' })}
              onAbrirVehiculos={() => setSub({ tipo: 'vehiculos' })}
              onAbrirMetodosCobro={() => setSub({ tipo: 'pagos', finalidad: 'cobro' })}
              onAbrirMetodosPago={() => setSub({ tipo: 'pagos', finalidad: 'pago' })}
              onAbrirActividades={() => setSub({ tipo: 'actividades' })}
              roles={rolesActuales.filter(rol => rol === modoActual)}
              rolesHabilitados={rolesActuales}
              rolesCargando={rolesCargando}
              modoActivo={modoActual}
              onCambiarModo={cambiarModo}
              rolesError={rolesError}
              onReintentarRoles={recargarRoles}
              activaPantalla={pestana === 'home' && sub === null}
              solicitudVolverArriba={solicitudVolverArribaHome}
              inicioEntradaHome={inicioEntradaHome}
              onDatosInicialesListos={marcarDatosInicioListos}
            />
          </View>
        ) : null}

        {pestanasMontadas.includes('reservas') ? (
          <View
            pointerEvents={pestana === 'reservas' ? 'auto' : 'none'}
            style={pestana === 'reservas' ? styles.pantallaTabVisible : styles.pantallaTabOculta}
          >
            <ReservasScreen
              servicios={container.serviciosReservas}
              dentroTab
              vistaInicial={modoActual === 'conductor' ? 'recibidas' : 'mias'}
              activaPantalla={pestana === 'reservas' && sub === null}
              solicitudVolverArriba={solicitudVolverArribaReservas}
              reservaEntradaId={entradaReserva?.id}
              origenTransicionReserva={entradaReserva?.origen}
              onEntradaReservaFinalizada={limpiarEntradaReserva}
              onSeguirViaje={viajeId => setSub({ tipo: 'seguimiento', viajeId, modo: 'pasajero' })}
              onBuscarViajes={() => { setSub(null); seleccionarPestana('home'); }}
              onAbrirChatDeViaje={abrirChatDeViaje}
              modoActivo={modoActual}
              onAbrirPerfilPublico={usuarioId => setSub({ tipo: 'perfilPublico', usuarioId })}
            />
          </View>
        ) : null}

        {pestanasMontadas.includes('mis-viajes') ? (
          <View
            pointerEvents={pestana === 'mis-viajes' ? 'auto' : 'none'}
            style={pestana === 'mis-viajes' ? styles.pantallaTabVisible : styles.pantallaTabOculta}
          >
            <MisViajesScreen
              activaPantalla={pestana === 'mis-viajes' && sub === null}
              solicitudAbrirAsientos={solicitudAbrirAsientosMisViajes}
              solicitudRestablecerFiltros={solicitudRestablecerFiltrosMisViajes}
              onAbrirSeguimiento={(viajeId, permitirFinalizarSinSeguimiento = false) => setSub({ tipo: 'seguimiento', viajeId, modo: 'conductor', permitirFinalizarSinSeguimiento })}
              onPublicarViaje={() => setSub({ tipo: 'publicar' })}
            />
          </View>
        ) : null}

        {pestanasMontadas.includes('mensajes') ? (
          <View
            pointerEvents={pestana === 'mensajes' ? 'auto' : 'none'}
            style={pestana === 'mensajes' ? styles.pantallaTabVisible : styles.pantallaTabOculta}
          >
            <MensajesScreen
              onVolver={() => seleccionarPestana('home')}
              dentroTab
              activaPantalla={pestana === 'mensajes' && sub === null}
              solicitudVolverArriba={solicitudVolverArribaMensajes}
              onChatsNoLeidosCambiar={setChatsNoLeidos}
              onEstadoChatCambiar={setChatAbierto}
              onAbrirChatExterno={(id, tipo) => setSub({
                tipo: 'mensajes',
                conversacionId: tipo === 'viaje' ? id : undefined,
                conversacionAmigoId: tipo === 'amigo' ? id : undefined,
                desdeTab: true,
              })}
              onInvitarAmigos={() => setSub({ tipo: 'amigos' })}
              onAbrirPerfilPublico={usuarioId => setSub({ tipo: 'perfilPublico', usuarioId })}
              onAbrirDetalleViaje={viajeId => setSub({ tipo: 'seguimiento', viajeId, modo: modoActual })}
            />
          </View>
        ) : null}

        {pestanasMontadas.includes('perfil') ? (
          <View
            pointerEvents={pestana === 'perfil' ? 'auto' : 'none'}
            style={pestana === 'perfil' ? styles.pantallaTabVisible : styles.pantallaTabOculta}
          >
            <ProfileScreen
              solicitudVolverArriba={solicitudVolverArribaPerfil}
              onNotificaciones={() => setSub({ tipo: 'preferenciasNotificaciones' })}
              onEditar={() => setSub({ tipo: 'editarPerfil' })}
              onConfiguracion={() => setSub({ tipo: 'configuracion' })}
              onAyuda={() => setSub({ tipo: 'ayudaSoporte' })}
              onMochileros={() => setSub({ tipo: 'mochileros' })}
            />
          </View>
        ) : null}
      </BlurTargetView>

      {/* Franja translúcida inferior: queda sobre el contenido y debajo de TabBar. */}
      {!chatAbierto && !sub && !subChat && !tecladoVisible ? (
        <View
          pointerEvents="none"
          style={[
            styles.franjaDesenfocada,
            { height: alturaFranjaInferior },
          ]}
        >
          <MaskedView
            style={StyleSheet.absoluteFill}
            androidRenderingMode="software"
            maskElement={
              <LinearGradient
                colors={[
                  'transparent',
                  'rgba(0,0,0,0.35)',
                  '#000000',
                ]}
                locations={[0, 0.55, 1]}
                start={{ x: 0.5, y: 0 }}
                end={{ x: 0.5, y: 1 }}
                style={StyleSheet.absoluteFill}
              />
            }
          >
            <View style={StyleSheet.absoluteFill}>
              <BlurView
                pointerEvents="none"
                blurTarget={blurTargetRef}
                intensity={85}
                tint="light"
                blurMethod={
                  Platform.OS === 'android'
                    ? 'dimezisBlurView'
                    : undefined
                }
                blurReductionFactor={1}
                style={StyleSheet.absoluteFill}
              />

              <View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  {
                    backgroundColor: desenfoqueDisponible
                      ? 'rgba(255,255,255,0.60)'
                      : 'rgba(255,255,255,0.97)',
                  },
                ]}
              />
            </View>
          </MaskedView>
        </View>
      ) : null}

      {!chatAbierto && !sub && !subChat && !tecladoVisible ? (
        <View pointerEvents="box-none" style={styles.contenedorBarraPestanas}>
          <TabBar
            blurTarget={blurTargetRef}
            activa={pestana}
            esConductor={esConductor}
            onCambiar={cambiarPestana}
            chatsNoLeidos={chatsNoLeidos}
            reservasPendientes={reservasPendientes}
            pestanaObjetivoTour={
              estadoTourInicial === 'activo'
                ? pasosTourInicial[pasoTourInicial]?.pestana ?? null
                : null
            }
            onMedirPestanaTour={medirPestanaTourInicial}
            onVolverArriba={id => {
              if (id === 'home') setSolicitudVolverArribaHome(actual => actual + 1);
              else if (id === 'reservas') setSolicitudVolverArribaReservas(actual => actual + 1);
              else if (id === 'mensajes') setSolicitudVolverArribaMensajes(actual => actual + 1);
              else if (id === 'perfil') setSolicitudVolverArribaPerfil(actual => actual + 1);
            }}
          />
        </View>
      ) : null}

      {pantallaSub ? (
        <View style={styles.capaSubpantalla}>
          {pantallaSub}
        </View>
      ) : null}

      {pantallaChat ? (
        <View style={styles.capaChatSuperpuesta}>
          {pantallaChat}
        </View>
      ) : null}

      {mostrarCortinaIngreso ? (
        <View style={styles.capaIngreso} pointerEvents="box-none">
          <CortinaDeColor
            visible={mostrarCortinaIngreso}
            datosListos={datosInicioListos}
            marca={<LogoPin tamano={48} />}
            onIniciarEntradaHome={iniciarAnimacionHome}
            onFinalizar={finalizarCortinaIngreso}
          />
        </View>
      ) : null}

      {estadoTourInicial === 'activo' && pasosTourInicial[pasoTourInicial] ? (
        <TourInicialOverlay
          paso={pasosTourInicial[pasoTourInicial]}
          indice={pasoTourInicial}
          total={pasosTourInicial.length}
          rectangulo={rectanguloTourInicial}
          onOmitir={completarTourInicial}
          onVolver={retrocederTourInicial}
          onSiguiente={avanzarTourInicial}
        />
      ) : null}

      {renderDialogo}
      {renderToast}
      <ToastRolConductorBloqueado
        visible={avisoRolConductorVisible}
        onOcultar={ocultarAvisoRolConductor}
        onAbrirHabilitacion={() => {
          ocultarAvisoRolConductor();
          setSub({ tipo: 'habilitacionConductor' });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  raiz: {
    flex: 1,
    backgroundColor: colors.background,
  },

  contenido: {
    flex: 1,
  },

  franjaDesenfocada: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 25,
    elevation: 25,
  },

  contenedorBarraPestanas: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 30,
    elevation: 30,
  },

  // Mantener las pestañas inactivas fuera del flujo visual, pero con layout medible.
  // display:none puede dejar FlatList sin recalcular su viewport al primer montaje en iOS.
  pantallaTabVisible: {
    flex: 1,
    zIndex: 1,
    opacity: 1,
  },

  pantallaTabOculta: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 0,
    opacity: 0,
  },

  capaSubpantalla: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 20,
    elevation: 20,
    backgroundColor: colors.background,
  },

  capaIngreso: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 100,
    elevation: 100,
  },

  capaChatSuperpuesta: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 30,
    elevation: 30,
    backgroundColor: colors.background,
  },
});