// Archivo: mobile/src/presentation/screens/PantallaMensajes.tsx
/** Presenta las conversaciones y coordina la experiencia de mensajería. */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  FlatList,
  Keyboard,
  Linking,
  Platform,
  Pressable,
  Text,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import {
  detenerSeguimientoUbicacionChat,
  iniciarSeguimientoUbicacionChat,
} from '../../core/location/ChatLocationTask';
import { colors } from '../../core/theme/theme';
import { styles } from '../styles/PantallaMensajes.styles';
import { useEnvioTextoChat } from '../hooks/useEnvioTextoChat';
import { useEnvioAdjuntosChat } from '../hooks/useEnvioAdjuntosChat';
import { useGestionArchivosChat } from '../hooks/useGestionArchivosChat';
import { useGestionBloqueoChat } from '../hooks/useGestionBloqueoChat';
import { useEstadoBloqueoConversacionChat } from '../hooks/useEstadoBloqueoConversacionChat';
import { useReporteAdjuntoChat } from '../hooks/useReporteAdjuntoChat';
import { useCompartirUbicacionChat } from '../hooks/useCompartirUbicacionChat';
import { useUbicacionesVivasChat } from '../hooks/useUbicacionesVivasChat';
import { useCargaMensajesChat } from '../hooks/useCargaMensajesChat';
import { usePaginacionMensajesChat } from '../hooks/usePaginacionMensajesChat';
import { useEstadoTecladoChat } from '../hooks/useEstadoTecladoChat';
import { useAnimacionPestanasChat } from '../hooks/useAnimacionPestanasChat';
import { useServiciosChat } from '../hooks/useServiciosChat';
import { useContextoViajeChat } from '../hooks/useContextoViajeChat';
import { useScrollMensajesChat } from '../hooks/useScrollMensajesChat';
import { useFiltroConversacionesChat } from '../hooks/useFiltroConversacionesChat';
import { useCargaConversacionesChat } from '../hooks/useCargaConversacionesChat';
import { useNavegacionConversacionesChat } from '../hooks/useNavegacionConversacionesChat';
import { usePreferenciaMovimientoChat } from '../hooks/usePreferenciaMovimientoChat';
import { useTema } from '../context/TemaContext';
import type { AdjuntoMensajeDto, ReaccionMensajeDto } from '../../data/datasources/ViajesApi';
import type { VisorMapaChat as DatosVisorMapaChat } from '../hooks/TiposUbicacionesVivasChat';
import { limitarCaracteresUnicode } from '../utils/TextoUnicode';

import { AppConfig } from '../../core/config/AppConfig';
import { Encabezado } from '../components/Encabezado';
import { Icono } from '../components/Icono';
import { ScreenContainer } from '../components/ScreenContainer';

import { useAuth } from '../context/AuthContext';
import { useDialogosAplicacion } from '../hooks/useDialogosAplicacion';
import {
  agregarPaginaAnteriorMensajesChat,
  useChatEnTiempoReal,
  type TipoConversacionChat,
} from '../../modules/mensajeria';
import { useColaMensajesOffline, type MensajeChatDto } from '../hooks/useColaMensajesOffline';
import { MensajeChatFila } from '../components/chat/MensajeChatFila';
import { CompositorMensajeChat } from '../components/chat/CompositorMensajeChat';
import { EditorMensajeChat } from '../components/chat/EditorMensajeChat';
import { PestanasConversacionesChat } from '../components/chat/PestanasConversacionesChat';
import { CabeceraConversacionChat } from '../components/chat/CabeceraConversacionChat';
import { ListaMensajesChat } from '../components/chat/ListaMensajesChat';
import { BannerUbicacionActivaChat } from '../components/chat/BannerUbicacionActivaChat';
import { VisorMapaChat } from '../components/chat/VisorMapaChat';
import {
  interpretarRespuestaChat,
  prefijoRespuestaChat,
  resumirMensajeParaRespuestaChat,
  serializarRespuestaChat,
  type RespuestaActivaChat,
} from '../components/chat/presentacionRespuestaChat';
import {
  VisorFotosChat,
  type FotosVisiblesChat,
} from '../components/chat/VisorFotosChat';

type TipoConversacion = TipoConversacionChat;


interface Props {
  onVolver: () => void;
  conversacionInicial?: string;
  conversacionAmigoInicial?: string;
  mensajeInicialId?: string;
  /** Nombre aportado por la reserva si el perfil del chat todavía no está disponible. */
  nombreContactoInicial?: string;
  dentroTab?: boolean;

  /** Oculta la navegación inferior mientras hay un chat abierto. */
  onEstadoChatCambiar?: (abierto: boolean) => void;
  /** Abre una conversación como pantalla superior al navegador de pestañas. */
  onAbrirChatExterno?: (id: string, tipo: TipoConversacion) => void;
  /** Al volver desde un chat abierto desde una pestaña, cierra la pantalla superior. */
  onVolverAListaExterno?: () => void;
  /** Abre la sección social para invitar contactos. */
  onInvitarAmigos?: () => void;
  onAbrirPerfilPublico?: (usuarioId: string) => void;
  onAbrirDetalleViaje?: (viajeId: string) => void;
  /** Evita peticiones mientras la pestaña queda oculta en caché. */
  activaPantalla?: boolean;
  solicitudVolverArriba?: number;
  /** Informa cuántos chats distintos tienen mensajes sin leer. */
  onChatsNoLeidosCambiar?: (cantidad: number) => void;
}

export function MensajesScreen({ onVolver, conversacionInicial, conversacionAmigoInicial, mensajeInicialId, nombreContactoInicial, dentroTab = false, onEstadoChatCambiar, onAbrirChatExterno, onVolverAListaExterno, onInvitarAmigos, onAbrirPerfilPublico, onAbrirDetalleViaje, activaPantalla = true, solicitudVolverArriba = 0, onChatsNoLeidosCambiar }: Props) {
  const { alertar, renderDialogo, renderToast } = useDialogosAplicacion();
  const { descargas, descargarArchivo, guardarFoto, compartirFoto } = useGestionArchivosChat(alertar);
  const { usuario } = useAuth();
  const { oscuro } = useTema();
  const servicios = useServiciosChat();
  const {
    busquedaConversaciones,
    setBusquedaConversaciones,
    activa,
    tipoConversacion,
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
    opacidadVista,
    desplazamientoVista,
    aplicarEntradaInicial: aplicarEntradaInicialBase,
    abrirConversacion,
    volverALista,
  } = useNavegacionConversacionesChat({
    conversacionInicial,
    conversacionAmigoInicial,
    dentroTab,
    onAbrirChatExterno,
    onVolverAListaExterno,
  });
  const reducirMovimientoChat = usePreferenciaMovimientoChat();
  const reducirMovimiento = Boolean(reducirMovimientoChat);
  const [estadoScrollMensajes, setEstadoScrollMensajes] = useState<{ clave: string; visible: boolean } | null>(null);
  const {
    listaMensajesRef,
    listaConversacionesRef,
    estaEnUltimoMensajeRef,
    fijarUltimoMensaje,
    mantenerScrollFinal,
    manejarScrollMensajes,
    mostrarIrAlFinal,
  } = useScrollMensajesChat({
    conversacionId: activa,
    tipoConversacion,
    solicitudVolverArriba,
    estado: estadoScrollMensajes,
    setEstado: setEstadoScrollMensajes,
  });
  const reintentoScrollObjetivoRef = useRef<number | null>(null);
  const manejarIndiceMensajesNoDisponible = useCallback((info: {
    index: number;
    averageItemLength: number;
  }) => {
    if (reintentoScrollObjetivoRef.current === info.index) return;
    reintentoScrollObjetivoRef.current = info.index;
    listaMensajesRef.current?.scrollToOffset({
      offset: Math.max(0, info.averageItemLength * info.index),
      animated: false,
    });
    requestAnimationFrame(() => {
      listaMensajesRef.current?.scrollToIndex({
        index: info.index,
        animated: true,
        viewPosition: 0.5,
      });
    });
  }, [listaMensajesRef]);

  const {
    inputEnfocado,
    setInputEnfocado,
    tecladoVisible,
    alturaTeclado,
  } = useEstadoTecladoChat({
    fijarUltimoMensaje,
    estaEnUltimoMensajeRef,
    listaMensajesRef,
  });



  const [texto, setTexto] = useState('');
  const [respuestaActiva, setRespuestaActiva] = useState<RespuestaActivaChat | null>(null);
  const [mensajeEnEdicion, setMensajeEnEdicion] = useState<MensajeChatDto | null>(null);
  const [textoEdicion, setTextoEdicion] = useState('');
  const [guardandoEdicion, setGuardandoEdicion] = useState(false);
  const mensajeObjetivoPendienteRef = useRef<string | null>(mensajeInicialId ?? null);
  const cursorAnteriorMensajesRef = useRef<string | null>(null);
  const mensajeObjetivoAplicadoRef = useRef<string | null>(null);
  const [mensajeObjetivoDestacadoId, setMensajeObjetivoDestacadoId] = useState<string | null>(
    mensajeInicialId ?? null,
  );

  useEffect(() => {
    mensajeObjetivoPendienteRef.current = mensajeInicialId ?? null;
    mensajeObjetivoAplicadoRef.current = null;
    cursorAnteriorMensajesRef.current = null;
    reintentoScrollObjetivoRef.current = null;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMensajeObjetivoDestacadoId(mensajeInicialId ?? null);
  }, [mensajeInicialId]);

  useEffect(() => {
    cursorAnteriorMensajesRef.current = null;
  }, [activa, tipoConversacion]);
  const textoActualRef = useRef('');
  const borradoresChatRef = useRef(new Map<string, string>());
  const claveBorrador = activa
    ? JSON.stringify([usuario?.googleId ?? null, tipoConversacion, activa])
    : null;

  // Conserva borradores aislados por usuario, tipo y conversación.
  // El cleanup guarda el texto anterior antes de restaurar el del chat nuevo.
  textoActualRef.current = texto;
  useEffect(() => {
    if (claveBorrador) {
      setTexto(borradoresChatRef.current.get(claveBorrador) ?? '');
    } else {
      setTexto('');
    }

    return () => {
      if (!claveBorrador) return;
      const borrador = textoActualRef.current;
      if (borrador.trim()) {
        borradoresChatRef.current.set(claveBorrador, borrador);
        // Evita que una sesión larga acumule borradores indefinidamente.
        while (borradoresChatRef.current.size > 30) {
          const primeraClave = borradoresChatRef.current.keys().next().value;
          if (primeraClave === undefined) break;
          borradoresChatRef.current.delete(primeraClave);
        }
      } else {
        borradoresChatRef.current.delete(claveBorrador);
      }
    };
  }, [claveBorrador]);

  const [progresoEnviar] = useState(() => new Animated.Value(0));
  const [refrescandoConversaciones, setRefrescandoConversaciones] = useState(false);
  const [grabandoAudio, setGrabandoAudio] = useState(false);
  const [visorFotos, setVisorFotos] = useState<FotosVisiblesChat | null>(null);
  const [visorMapa, setVisorMapa] = useState<DatosVisorMapaChat | null>(null);
  const animacionPestanas = useAnimacionPestanasChat({
    tipoLista,
    setTipoLista,
    reducirMovimiento,
  });
  const { progresoPildora, progresoTextoPestanas } = animacionPestanas;
  const aplicarEntradaInicial = useCallback((id: string, tipo: TipoConversacion) => {
    aplicarEntradaInicialBase(id, tipo);
    const progreso = tipo === 'amigo' ? 1 : 0;
    progresoPildora.setValue(progreso);
    progresoTextoPestanas.setValue(progreso);
  }, [aplicarEntradaInicialBase, progresoPildora, progresoTextoPestanas]);

  const {
    conversaciones,
    conversacionesAmigos,
    cargando,
    error,
    setError,
    cargarConversaciones,
  } = useCargaConversacionesChat({
    obtenerConversaciones: servicios.obtenerConversaciones,
    conversacionInicial,
    conversacionAmigoInicial,
    aplicarEntradaInicial,
  });

  const actual = conversaciones.find(c => c.id === activa);
  const actualAmigo = conversacionesAmigos.find(c => c.id === activa);
  const { viaje: viajeChat, puntoEncuentro: puntoEncuentroLive } = useContextoViajeChat({
    activaPantalla,
    conversacionId: activa,
    tipoConversacion,
    viajeId: actual?.viajeId,
    pasajeroId: actual?.pasajeroId,
    servicios,
  });
  const {
    consulta: consultaConversaciones,
    viajesFiltrados: conversacionesViajeFiltradas,
    amigosFiltrados: conversacionesAmigosFiltradas,
  } = useFiltroConversacionesChat({
    viajes: conversaciones,
    amigos: conversacionesAmigos,
    busqueda: busquedaConversaciones,
  });
  const otroUsuarioId = tipoConversacion === 'amigo'
    ? actualAmigo?.otroUsuarioId
    : actual
      ? (actual.pasajeroId === usuario?.googleId ? actual.conductorId : actual.pasajeroId)
      : undefined;
  const {
    estadoBloqueo,
    setEstadoBloqueoGuardado,
    guardarEstadoBloqueo,
  } = useEstadoBloqueoConversacionChat({
    activaPantalla,
    otroUsuarioId,
    obtenerEstado: servicios.obtenerEstadoBloqueo,
  });



  const {
    colaMensajesOfflineRef,
    persistirColaMensajesOffline,
    procesarColaMensajesOffline,
  } = useColaMensajesOffline({
    usuarioId: usuario?.googleId,
    conversacionActivaId: activa,
    setMensajes,
    cargarConversaciones,
    leerDatoLocal: servicios.leerDatoLocal,
    guardarDatoLocal: servicios.guardarDatoLocal,
    enviarMensaje: servicios.enviarMensaje,
  });



  const obtenerMensajesChat = servicios.obtenerMensajes;
  const { cargarMensajes } = useCargaMensajesChat({
    montadaRef: montadaChatRef,
    consultaRef: consultaMensajesRef,
    generacionRef: generacionConversacionRef,
    conversacionActivaRef,
    colaMensajesOfflineRef,
    mensajeObjetivoPendienteRef,
    cursorAnteriorRef: cursorAnteriorMensajesRef,
    obtenerMensajes: obtenerMensajesChat,
    setMensajes,
    setHayMasMensajes,
    setCargandoMensajes,
    setError,
  });

  useEffect(() => {
    if (!mensajeInicialId || mensajeObjetivoAplicadoRef.current === mensajeInicialId) return;
    const indice = mensajes.findIndex(mensaje => mensaje.id === mensajeInicialId);
    if (indice < 0) return;

    mensajeObjetivoAplicadoRef.current = mensajeInicialId;
    requestAnimationFrame(() => {
      listaMensajesRef.current?.scrollToIndex({
        index: indice,
        animated: true,
        viewPosition: 0.5,
      });
    });
  }, [mensajeInicialId, mensajes, listaMensajesRef]);

  useEffect(() => {
    if (!mensajeObjetivoDestacadoId) return;
    const temporizador = setTimeout(() => {
      setMensajeObjetivoDestacadoId(actual => (
        actual === mensajeObjetivoDestacadoId ? null : actual
      ));
    }, 2600);
    return () => clearTimeout(temporizador);
  }, [mensajeObjetivoDestacadoId]);


  const cargarMensajesAnteriores = usePaginacionMensajesChat({
    conversacionId: activa,
    tipoConversacion,
    mensajes,
    hayMasMensajes,
    cargandoAnteriores,
    montadaRef: montadaChatRef,
    generacionRef: generacionConversacionRef,
    consultaRef: consultaAnterioresRef,
    cargandoRef: cargandoAnterioresRef,
    conversacionActivaRef,
    cursorAnteriorRef: cursorAnteriorMensajesRef,
    obtenerMensajesAnteriores: servicios.obtenerMensajesAnteriores,
    setMensajes,
    setHayMasMensajes,
    setCargandoAnteriores,
    setError,
  });

  useEffect(() => {
    if (cargando) return;
    const cantidad = conversaciones.filter(conversacion => conversacion.mensajesNoLeidos > 0).length
      + conversacionesAmigos.filter(conversacion => conversacion.mensajesNoLeidos > 0).length;
    onChatsNoLeidosCambiar?.(cantidad);
  }, [conversaciones, conversacionesAmigos, cargando, onChatsNoLeidosCambiar]);


  useEffect(() => {
    if (!activaPantalla || !activa) return;
    // Esta carga remota actualiza el contenido cuando cambia la conversación activa.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargarMensajes(activa, tipoConversacion);
  }, [activa, activaPantalla, tipoConversacion, cargarMensajes]);

  const cambiarTexto = (nuevoTexto: string) => {
    const limite = respuestaActiva
      ? Math.max(1, 4000 - prefijoRespuestaChat(respuestaActiva).length - 2)
      : 4000;
    const textoLimitado = limitarCaracteresUnicode(nuevoTexto, limite);
    setTexto(textoLimitado);
    enviarIndicadorEscritura(Boolean(textoLimitado.trim()));
  };

  useEffect(() => {
    setRespuestaActiva(null);
    setMensajeEnEdicion(null);
    setTextoEdicion('');
    setGuardandoEdicion(false);
  }, [activa, tipoConversacion]);

  useEffect(() => {
    Animated.spring(progresoEnviar, {
      toValue: texto.trim() ? 1 : 0,
      speed: 24,
      bounciness: 5,
      useNativeDriver: true,
    }).start();
  }, [texto, progresoEnviar]);

  const marcarMensajeEntregado = useCallback((id: string) => {
    setMensajes(actuales => actuales.map(m => m.id === id ? { ...m, entregado: 1 } : m));
  }, []);
  const marcarMensajesLeidos = useCallback((ids: string[]) => {
    const identificadores = new Set(ids);
    setMensajes(actuales => actuales.map(m => identificadores.has(m.id) ? { ...m, leido: 1 } : m));
  }, []);
  const actualizarMensajeEditadoRealtime = useCallback((id: string, contenido: string, editadoEn: string) => {
    setMensajes(actuales => actuales.map(m => (
      m.id === id ? { ...m, contenido, editado_en: editadoEn } : m
    )));
  }, []);
  const procesarColaOfflineDesdeRealtime = useCallback(() => {
    void procesarColaMensajesOffline();
  }, [procesarColaMensajesOffline]);
  const serviciosChatTiempoReal = useMemo(() => ({
    obtenerToken: () => servicios.obtenerToken(),
    marcarConversacionLeida: (id: string, tipo: TipoConversacionChat) =>
      servicios.marcarMensajesLeidos(id, tipo),
    apiBaseUrl: AppConfig.apiBaseUrl,
  }), [servicios]);
  const { socketConectado, redDisponible, contactoEscribiendo, enviarIndicadorEscritura } = useChatEnTiempoReal({
    servicios: serviciosChatTiempoReal,
    activaPantalla,
    conversacionId: activa,
    tipoConversacion,
    usuarioId: usuario?.googleId,
    cargarMensajes,
    cargarConversaciones,
    procesarColaOffline: procesarColaOfflineDesdeRealtime,
    marcarEntregado: marcarMensajeEntregado,
    marcarLeidos: marcarMensajesLeidos,
    actualizarMensajeEditado: actualizarMensajeEditadoRealtime,
    informarError: setError,
  });

  const comprobarConexionChat = useCallback(async () => {
    const red = await NetInfo.fetch();
    return red.isConnected === true && red.isInternetReachable !== false;
  }, []);
  const enviarMensajeTextoApi = servicios.enviarMensaje;
  const textoParaEnviar = useMemo(() => (
    respuestaActiva && texto.trim()
      ? serializarRespuestaChat(respuestaActiva, texto)
      : texto
  ), [respuestaActiva, texto]);
  const {
    enviando,
    enviar,
    reintentarMensajeTexto,
  } = useEnvioTextoChat({
    conversacionId: activa,
    tipoConversacion,
    texto: textoParaEnviar,
    usuarioId: usuario?.googleId,
    usuarioNombre: usuario?.nombre,
    setTexto,
    setMensajes,
    setError,
    colaMensajesOfflineRef,
    persistirColaMensajesOffline,
    cargarConversaciones,
    comprobarConexion: comprobarConexionChat,
    enviarMensaje: enviarMensajeTextoApi,
    enviarIndicadorEscritura,
    fijarUltimoMensaje,
  });

  const enviarAdjuntosApi = servicios.enviarAdjuntos;
  const {
    enviarAdjuntos,
    cancelarAdjunto,
    reintentarAdjunto,
  } = useEnvioAdjuntosChat({
    conversacionId: activa,
    tipoConversacion,
    usuarioId: usuario?.googleId,
    usuarioNombre: usuario?.nombre,
    mensajes,
    setMensajes,
    enviarAdjuntosApi,
    cargarConversaciones,
    fijarUltimoMensaje,
    alertar,
  });

  const {
    relojChat,
    puntoEncuentroParaMapa,
    permiteLivePorVentana,
    propiaActiva,
    idSesionPropia,
  } = useUbicacionesVivasChat({
    activaPantalla,
    conversacionId: activa,
    tipoConversacion,
    usuarioId: usuario?.googleId,
    mensajes,
    viaje: viajeChat,
    puntoEncuentroLive,
    visorMapa,
    setMensajes,
    setVisorMapa,
    obtenerUbicacionesTiempoReal: servicios.obtenerUbicacionesTiempoReal,
  });

  const enviarUbicacionFijaApi = servicios.enviarUbicacionFija;
  const iniciarSesionUbicacionApi = servicios.iniciarUbicacionTiempoReal;
  const { enviarUbicacion, iniciarUbicacionTiempoReal } = useCompartirUbicacionChat({
    conversacionId: activa,
    tipoConversacion,
    usuarioId: usuario?.googleId,
    usuarioNombre: usuario?.nombre,
    apiBaseUrl: AppConfig.apiBaseUrl,
    setMensajes,
    enviarUbicacionFijaApi,
    iniciarSesionUbicacionApi,
    iniciarSeguimiento: iniciarSeguimientoUbicacionChat,
    abrirAjustes: () => Linking.openSettings(),
    fijarUltimoMensaje,
    cargarConversaciones,
    alertar,
  });

  const reportarAdjuntoChat = servicios.reportarAdjunto;
  const { solicitarReporteAdjunto } = useReporteAdjuntoChat({
    conversacionId: activa,
    tipoConversacion,
    reportarAdjunto: reportarAdjuntoChat,
    alertar,
  });



  const nombreEnChat = (tipoConversacion === 'amigo' ? actualAmigo?.nombreOtro : actual?.nombreOtro)?.trim();
  const nombreActual = nombreEnChat && !/^conversaci[oó]n$/i.test(nombreEnChat)
    ? nombreEnChat
    : (tipoConversacion === 'viaje' ? nombreContactoInicial?.trim() : undefined);

  const bloquearUsuarioChat = servicios.bloquearUsuario;
  const desbloquearUsuarioChat = servicios.desbloquearUsuario;
  const { gestionarBloqueo } = useGestionBloqueoChat({
    otroUsuarioId,
    nombreActual: nombreActual ?? '',
    estadoBloqueo,
    setEstadoBloqueoGuardado,
    bloquearUsuario: bloquearUsuarioChat,
    desbloquearUsuario: desbloquearUsuarioChat,
    guardarEstadoBloqueo,
    alertar,
  });
  const fotoActual = tipoConversacion === 'amigo' ? actualAmigo?.fotoOtro : actual?.fotoOtro;
  useEffect(() => {
    onEstadoChatCambiar?.(activaPantalla && Boolean(activa));
    return () => onEstadoChatCambiar?.(false);
  }, [activa, activaPantalla, onEstadoChatCambiar]);




  const manejarFinListaMensajes = useCallback(() => {
    void cargarMensajesAnteriores();
  }, [cargarMensajesAnteriores]);

  const detenerUbicacion = useCallback((mensaje: MensajeChatDto) => {
    const sesionId = mensaje.liveLocation?.id;
    if (!sesionId) return;

    void servicios.detenerUbicacionTiempoReal(
      activa || mensaje.conversacion_id,
      tipoConversacion,
      sesionId,
    ).then(() => {
      if (mensaje.autor_id === usuario?.googleId) {
        void detenerSeguimientoUbicacionChat(sesionId);
      }
      setMensajes(actuales => actuales.map(item => (
        item.liveLocation?.id === sesionId && item.liveLocation
          ? { ...item, liveLocation: { ...item.liveLocation, status: 'ended' } }
          : item
      )));
    }).catch(error => alertar(
      'No se pudo detener',
      error instanceof Error ? error.message : 'Intentá de nuevo.',
    ));
  }, [
    servicios.detenerUbicacionTiempoReal,
    activa,
    tipoConversacion,
    usuario?.googleId,
    setMensajes,
    alertar,
  ]);

  const editarMensajeChat = useCallback((mensaje: MensajeChatDto) => {
    if (mensaje.autor_id !== usuario?.googleId || mensaje.tipo !== 'text') return;
    setMensajeEnEdicion(mensaje);
    const respuestaOriginal = interpretarRespuestaChat(mensaje.contenido);
    setTextoEdicion(respuestaOriginal?.mensaje ?? mensaje.contenido);
  }, [usuario?.googleId]);

  const guardarEdicionMensajeChat = useCallback(async () => {
    if (!activa || !mensajeEnEdicion || !textoEdicion.trim()) return;
    setGuardandoEdicion(true);
    try {
      const respuestaOriginal = interpretarRespuestaChat(mensajeEnEdicion.contenido);
      const contenidoEditado = respuestaOriginal
        ? serializarRespuestaChat(
          respuestaOriginal,
          limitarCaracteresUnicode(
            textoEdicion,
            Math.max(1, 4000 - prefijoRespuestaChat(respuestaOriginal).length - 2),
          ),
        )
        : textoEdicion.trim();
      const actualizado = await servicios.editarMensaje(
        activa, mensajeEnEdicion.id, contenidoEditado, tipoConversacion,
      );
      if (conversacionActivaRef.current.id !== activa) return;
      setMensajes(actuales => actuales.map(m => (
        m.id === mensajeEnEdicion.id && m.tipo === 'text'
          ? { ...m, contenido: actualizado.contenido }
          : m
      )));
      setMensajeEnEdicion(null);
      setTextoEdicion('');
    } catch (error) {
      alertar(
        'No se pudo editar el mensaje',
        error instanceof Error ? error.message : 'Intentá de nuevo.',
      );
    } finally {
      setGuardandoEdicion(false);
    }
  }, [
    activa, mensajeEnEdicion, textoEdicion, tipoConversacion,
    servicios.editarMensaje, setMensajes, alertar,
  ]);

  const reaccionarMensajeChat = useCallback(async (
    mensaje: MensajeChatDto, emoji: ReaccionMensajeDto['emoji'],
  ) => {
    if (!activa) return;
    try {
      const resultado = await servicios.reaccionarMensaje(
        activa, mensaje.id, emoji, tipoConversacion,
      );
      if (conversacionActivaRef.current.id !== activa) return;
      setMensajes(actuales => actuales.map(m => (
        m.id === mensaje.id ? { ...m, reacciones: resultado.reacciones } : m
      )));
    } catch (error) {
      alertar(
        'No se pudo guardar la reacción',
        error instanceof Error ? error.message : 'Intentá de nuevo.',
      );
    }
  }, [activa, tipoConversacion, servicios.reaccionarMensaje, setMensajes, alertar]);

  const eliminarMensajeChat = useCallback((mensaje: MensajeChatDto) => {
    if (!activa) return;
    Alert.alert(
      'Eliminar para mí',
      'El mensaje desaparecerá de tu conversación. La otra persona y el equipo de seguridad conservarán el historial.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => {
            void servicios.eliminarMensaje(activa, mensaje.id, tipoConversacion).then(() => {
              setMensajes(actuales => actuales.filter(item => item.id !== mensaje.id));
              void cargarConversaciones(true);
            }).catch(error => alertar(
              'No se pudo eliminar el mensaje',
              error instanceof Error ? error.message : 'Intentá de nuevo.',
            ));
          },
        },
      ],
    );
  }, [activa, tipoConversacion, servicios.eliminarMensaje, setMensajes, cargarConversaciones, alertar]);

  const solicitarEliminarConversacion = useCallback((id: string, tipo: TipoConversacionChat, nombre: string) => {
    Alert.alert(
      'Eliminar chat',
      `Se quitará la conversación con ${nombre} de tu lista. El historial de la otra persona no se borra.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: () => {
            void servicios.eliminarConversacion(id, tipo).then(() => cargarConversaciones(true)).catch(error => {
              alertar(
                'No se pudo eliminar el chat',
                error instanceof Error ? error.message : 'Intentá de nuevo.',
              );
            });
          },
        },
      ],
    );
  }, [servicios.eliminarConversacion, cargarConversaciones, alertar]);

  const responderMensajeChat = useCallback((mensaje: MensajeChatDto) => {
    const respuesta = resumirMensajeParaRespuestaChat(mensaje);
    setRespuestaActiva(respuesta);
    const limite = Math.max(1, 4000 - prefijoRespuestaChat(respuesta).length - 2);
    setTexto(actual => limitarCaracteresUnicode(actual, limite));
  }, []);

  const contextoVisualMensaje = useMemo(() => ({
    reducirMovimiento: reducirMovimientoChat,
    oscuro,
    reloj: relojChat,
    puntoEncuentro: puntoEncuentroLive,
    descargas,
  }), [
    reducirMovimientoChat,
    oscuro,
    relojChat,
    puntoEncuentroLive,
    descargas,
  ]);

  const accionesMensaje = useMemo(() => ({
    abrirPerfilPublico: onAbrirPerfilPublico,
    verMapa: setVisorMapa,
    verFotos: (adjuntos: AdjuntoMensajeDto[], indice: number, pie: string) => {
      setVisorFotos({ adjuntos, indice, pie });
    },
    abrirArchivo: descargarArchivo,
    cancelarAdjunto,
    reintentarAdjunto,
    reportarAdjunto: solicitarReporteAdjunto,
    reintentarTexto: (mensaje: MensajeChatDto) => { void reintentarMensajeTexto(mensaje); },
    detenerUbicacion,
    eliminarMensaje: eliminarMensajeChat,
    responderMensaje: responderMensajeChat,
    editarMensaje: editarMensajeChat,
    reaccionarMensaje: reaccionarMensajeChat,
  }), [
    onAbrirPerfilPublico,
    setVisorMapa,
    descargarArchivo,
    cancelarAdjunto,
    reintentarAdjunto,
    solicitarReporteAdjunto,
    reintentarMensajeTexto,
    detenerUbicacion,
    eliminarMensajeChat,
    responderMensajeChat,
    editarMensajeChat,
    reaccionarMensajeChat,
  ]);

  const renderMensaje = useCallback(({ item, index }: ListRenderItemInfo<MensajeChatDto>) => (
    <MensajeChatFila
      mensaje={item}
      mensajes={mensajes}
      indice={index}
      destacado={mensajeObjetivoDestacadoId === item.id}
      usuarioId={usuario?.googleId}
      contexto={contextoVisualMensaje}
      acciones={accionesMensaje}
    />
  ), [mensajes, mensajeObjetivoDestacadoId, usuario?.googleId, contextoVisualMensaje, accionesMensaje]);

  return (
    <ScreenContainer
      edges={dentroTab ? ['top', 'left', 'right'] : ['top', 'left', 'right', 'bottom']}
      sinPadding={Boolean(activa)}
    >
      <View
        style={[
          styles.flex,
          Platform.OS === 'ios' && tecladoVisible ? { paddingBottom: alturaTeclado } : undefined,
        ]}
      >
      <Animated.View style={[styles.contenido, { opacity: opacidadVista, transform: [{ translateX: desplazamientoVista }] }]}>
        {activa ? (
          <>
            <View onTouchStart={() => { if (tecladoVisible) Keyboard.dismiss(); }}>
              <CabeceraConversacionChat
                nombre={nombreActual || 'Conversación'}
                foto={fotoActual || undefined}
                tipoConversacion={tipoConversacion}
                conversacionViaje={actual}
                viaje={viajeChat}
                otroUsuarioId={otroUsuarioId}
                compactaPorTeclado={tecladoVisible}
                socketConectado={socketConectado}
                redDisponible={redDisponible}
                onVolver={volverALista}
                onGestionarPrivacidad={gestionarBloqueo}
                onAbrirPerfil={onAbrirPerfilPublico}
                onAbrirDetalleViaje={onAbrirDetalleViaje}
              />
            </View>
          </>
        ) : (
          <>
            <Encabezado
              titulo="Mensajes"
              subtitulo="Conversaciones de viaje y chats con amigos"
              onVolver={!dentroTab ? onVolver : undefined}
            />
          </>
        )}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {activa && propiaActiva?.liveLocation ? (
          <View onTouchStart={() => { if (tecladoVisible) Keyboard.dismiss(); }}>
            <BannerUbicacionActivaChat
              onDetener={() => detenerUbicacion(propiaActiva)}
            />
          </View>
        ) : null}
        {!activa ? (
          <PestanasConversacionesChat
            tipoLista={tipoLista}
            animacion={animacionPestanas}
            viajes={conversacionesViajeFiltradas}
            amigos={conversacionesAmigosFiltradas}
            viajesNoLeidos={conversaciones.filter(conversacion => conversacion.mensajesNoLeidos > 0).length}
            amigosNoLeidos={conversacionesAmigos.filter(conversacion => conversacion.mensajesNoLeidos > 0).length}
            cargando={cargando}
            error={error}
            refrescando={refrescandoConversaciones}
            busqueda={busquedaConversaciones}
            usuarioId={usuario?.googleId}
            listaRef={listaConversacionesRef}
            onBusquedaCambiar={setBusquedaConversaciones}
            onReintentar={() => { void cargarConversaciones(true); }}
            onRefrescar={() => {
              setRefrescandoConversaciones(true);
              void cargarConversaciones(true).finally(() => setRefrescandoConversaciones(false));
            }}
            onAbrir={abrirConversacion}
            onEliminar={solicitarEliminarConversacion}
            onInvitarAmigos={onInvitarAmigos}
          />
        ) : (
          <>
            <ListaMensajesChat
              mensajes={mensajes}
              listaRef={listaMensajesRef}
              cargandoMensajes={cargandoMensajes}
              cargandoAnteriores={cargandoAnteriores}
              mostrarIrAlFinal={mostrarIrAlFinal}
              cantidadNoLeidos={mensajes.reduce((total, mensaje) => total + (mensaje.autor_id !== usuario?.googleId && !mensaje.leido ? 1 : 0), 0)}
              renderMensaje={renderMensaje}
              onMantenerScrollFinal={mantenerScrollFinal}
              onCargarAnteriores={manejarFinListaMensajes}
              onScroll={manejarScrollMensajes}
              onScrollToIndexFailed={manejarIndiceMensajesNoDisponible}
              onIrAlFinal={fijarUltimoMensaje}
            />
            <CompositorMensajeChat
              conversacionId={activa}
              nombreDestinatario={nombreActual || 'la otra persona'}
              texto={texto}
              progresoEnviar={progresoEnviar}
              tecladoVisible={tecladoVisible}
              inputEnfocado={inputEnfocado}
              enviando={enviando}
              cargando={cargando}
              grabandoAudio={grabandoAudio}
              bloqueado={Boolean(estadoBloqueo?.bloqueo_activo)}
              contactoEscribiendo={contactoEscribiendo}
              nombreContacto={nombreActual || 'Tu contacto'}
              permitirUbicacionTiempoReal={permiteLivePorVentana}
              respuestaActiva={respuestaActiva}
              onCancelarRespuesta={() => setRespuestaActiva(null)}
              onCambiarTexto={cambiarTexto}
              onInputFocus={() => {
                setInputEnfocado(true);
                if (estaEnUltimoMensajeRef.current) {
                  fijarUltimoMensaje();
                }
              }}
              onInputBlur={() => {
                setInputEnfocado(false);
                enviarIndicadorEscritura(false);
              }}
              onEnviarTexto={() => {
                if (!texto.trim()) return;
                void enviar().then(() => setRespuestaActiva(null));
              }}
              onEstadoGrabacion={setGrabandoAudio}
              onEnviarAdjuntos={(archivos, pie) => enviarAdjuntos(archivos, pie)}
              onEnviarUbicacion={enviarUbicacion}
              onIniciarUbicacionTiempoReal={iniciarUbicacionTiempoReal}
              onEnviarAudio={(archivos, pie) => enviarAdjuntos(archivos, pie)}
            />
          </>
        )}

      </Animated.View>
      </View>
      <VisorMapaChat
        ubicacion={visorMapa}
        puntoEncuentro={puntoEncuentroParaMapa}
        onCerrar={() => setVisorMapa(null)}
      />
      <VisorFotosChat
        fotos={visorFotos}
        onCerrar={() => setVisorFotos(null)}
        guardarFoto={guardarFoto}
        compartirFoto={compartirFoto}
      />
      <EditorMensajeChat
        visible={Boolean(mensajeEnEdicion)}
        contenido={textoEdicion}
        guardando={guardandoEdicion}
        onCambiar={setTextoEdicion}
        onCancelar={() => {
          if (guardandoEdicion) return;
          setMensajeEnEdicion(null);
          setTextoEdicion('');
        }}
        onGuardar={() => { void guardarEdicionMensajeChat(); }}
      />
      {renderDialogo}
      {renderToast}
    </ScreenContainer>
  );
}


