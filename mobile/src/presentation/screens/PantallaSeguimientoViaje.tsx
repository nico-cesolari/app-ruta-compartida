// Archivo: mobile/src/presentation/screens/PantallaSeguimientoViaje.tsx
/** Presenta el seguimiento del viaje, su recorrido y el estado del cobro. */
import { useEffect, useRef, useState } from 'react';
import ReanimatedAnimated from 'react-native-reanimated';
import { AccessibilityInfo, Linking, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../core/theme/theme';
import { useTema } from '../context/TemaContext';
import type { ConfirmacionPrevencionViajeDto, SeguimientoViajeDto, ViajeDto } from '../../data/datasources/ViajesApi';
import { Encabezado } from '../components/Encabezado';
import { Icono } from '../components/Icono';
import { BotonAccion } from '../components/BotonAccion';
import { SkeletonLista } from '../components/SkeletonLista';
import { EstadoVacio } from '../components/EstadoVacio';
import { ErrorBanner } from '../components/errors/BannerError';
import { ScreenContainer } from '../components/ScreenContainer';
import { ListaParadas } from '../components/ListaParadas';
import { MapaSeguimientoViaje } from '../components/MapaSeguimientoViaje';
import { useDialogosAplicacion } from '../hooks/useDialogosAplicacion';
import { useCobroViaje } from '../hooks/useCobroViaje';
import { useServiciosSeguimientoViaje } from '../hooks/useServiciosSeguimientoViaje';
import { useParadasSeguimientoViaje } from '../hooks/useParadasSeguimientoViaje';
import { CobroSheet } from './CobroSheet';
import { useConexionSeguimientoViaje } from '../hooks/useConexionSeguimientoViaje';
import { useSeguimientoUbicacionFondo } from '../hooks/useSeguimientoUbicacionFondo';
import { useUbicacionGpsConductor } from '../hooks/useUbicacionGpsConductor';
import { useModeloMapaSeguimiento } from '../hooks/useModeloMapaSeguimiento';
import { usePanelDeslizableSeguimiento } from '../hooks/usePanelDeslizableSeguimiento';
import { useDatosSeguimientoViaje } from '../hooks/useDatosSeguimientoViaje';
import { PanelSeguimientoViaje } from '../components/PanelSeguimientoViaje';
import { ConfirmacionPrevencionViaje } from '../components/ConfirmacionPrevencionViaje';
import { styles } from '../styles/PantallaSeguimientoViaje.styles';

type ModoSeguimiento = 'conductor' | 'pasajero';
interface Props {
  viajeId: string;
  modo: ModoSeguimiento;
  abrirCobroAlEntrar?: boolean;
  permitirFinalizarSinSeguimiento?: boolean;
  onVolver: () => void;
  onAbrirChat?: (viajeId: string) => void;
  onAbrirPerfilPublico?: (usuarioId: string) => void;
}
export function SeguimientoViajeScreen({ viajeId, modo, abrirCobroAlEntrar = false, permitirFinalizarSinSeguimiento = false, onVolver, onAbrirChat, onAbrirPerfilPublico }: Props) {
  const { oscuro } = useTema();
  const [prevencionVisible, setPrevencionVisible] = useState(false);
  const servicios = useServiciosSeguimientoViaje();
  const { alertar, preguntar, renderDialogo, renderToast } = useDialogosAplicacion();
  const {
    paradas,
    setParadas,
    nuevaParada,
    setNuevaParada,
    guardandoParada,
    cargarParadas,
    agregarParada,
    actualizarParada,
    quitarParada,
  } = useParadasSeguimientoViaje({
    viajeId,
    servicios: servicios.viajesApi,
    alertar,
  });
  const {
    viaje,
    seguimiento,
    setSeguimiento,
    cargando,
    error,
    setError,
    cargar,
  } = useDatosSeguimientoViaje({
    viajeId,
    viajesApi: servicios.viajesApi,
    cargarParadas,
    setParadas,
  });
  const [accionando, setAccionando] = useState(false);
  const [viajeFinalizadoLocalId, setViajeFinalizadoLocalId] = useState<string | null>(null);
  const refrescarViajeAlCerrarQrRef = useRef(false);
  const accionViajeEnCursoRef = useRef(false);
  const [reducirMovimiento, setReducirMovimiento] = useState(false);
  const {
    expandido: sheetExpandido,
    desplazamiento: sheetOffset,
    panResponder,
    alternar: alternarSheet,
  } = usePanelDeslizableSeguimiento(reducirMovimiento);


  const precioPorAsiento = Math.max(0, Number(viaje?.precio_por_asiento ?? 0));
  const {
    qr: qrCobro,
    visible: cobroVisible,
    pasajeros: pasajerosCobro,
    estadosPago,
    compartiendoPasajeros,
    qrPorPasajero,
    pasajeroQrActivoId,
    generandoQrPasajeros,
    seleccion: seleccionPasajeros,
    modoSeleccion: modoSeleccionPasajeros,
    cerrar: volverAlMapa,
    generar: generarQr,
    compartirLink: compartirLinkCobro,
    compartirPasajero: compartirQrPasajero,
    generarQrPasajero,
    mostrarQrPasajero,
    confirmarPago: confirmarPagoPasajero,
    seleccionarUnoPorUno,
    seleccionarTodos,
    aumentarSeleccion,
    alternarPasajero: alternarSeleccionPasajero,
  } = useCobroViaje({
    viajeId,
    precioPorAsiento,
    viajesApi: {
      ...servicios.viajesApi,
      obtenerSolicitudes: servicios.obtenerSolicitudes,
    },
    ocupado: accionando,
    alCambiarOcupado: setAccionando,
    alertar,
    alCambiarError: setError,
  });


  const cobroAutomaticoSolicitadoRef = useRef<string | null>(null);

  useEffect(() => {
    if (
      !abrirCobroAlEntrar
      || modo !== 'conductor'
      || cargando
      || !viaje
      || cobroAutomaticoSolicitadoRef.current === viajeId
    ) return;
    cobroAutomaticoSolicitadoRef.current = viajeId;
    void generarQr();
  }, [abrirCobroAlEntrar, modo, cargando, viaje, viajeId, generarQr]);

  const viajeFinalizadoLocal = viajeFinalizadoLocalId === viajeId;
  const activo = Boolean(seguimiento?.activo && viaje?.estado !== 'finalizado' && !viajeFinalizadoLocal);
  const {
    conectado: wsConectado,
    socketRef,
    socketAutenticadoRef,
  } = useConexionSeguimientoViaje({
    activo,
    viajeId,
    obtenerToken: servicios.obtenerToken,
    cargar,
    setSeguimiento,
    setError,
  });
  const { permisoFondo } = useSeguimientoUbicacionFondo({
    modo,
    activo,
    viajeId,
    estadoViaje: viaje?.estado,
    preguntar,
    setError,
  });
  const { solicitarPermisoGPS } = useUbicacionGpsConductor({
    modo,
    activo,
    estadoViaje: viaje?.estado,
    viajeId,
    preguntar,
    setSeguimiento,
    setError,
    viajesApi: servicios.viajesApi,
    socketRef,
    socketAutenticadoRef,
  });

  useEffect(() => {
    let vigente = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then(valor => { if (vigente) setReducirMovimiento(valor); })
      .catch(() => { if (vigente) setReducirMovimiento(false); });
    const suscripcion = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducirMovimiento);
    return () => { vigente = false; suscripcion.remove(); };
  }, []);

  const confirmarInicioPrevencion = async (prevencion: ConfirmacionPrevencionViajeDto): Promise<boolean> => {
    if (accionViajeEnCursoRef.current || accionando) return false;
    accionViajeEnCursoRef.current = true;
    setAccionando(true);
    try {
      const permitido = await solicitarPermisoGPS();
      if (!permitido) {
        setError('Necesitás permitir la ubicación para iniciar el seguimiento del viaje.');
        return false;
      }
      await servicios.viajesApi.iniciarSeguimientoViaje(viajeId, prevencion);
      await cargar(false);
      setPrevencionVisible(false);
      alertar('Seguimiento iniciado', 'La app compartirá el GPS mientras mantengas abierta esta pantalla y la ubicación esté habilitada.');
      return true;
    } catch (e) {
      alertar('No se pudo iniciar el viaje', e instanceof Error ? e.message : 'Revisá la licencia y el estado del viaje.');
      return false;
    } finally {
      accionViajeEnCursoRef.current = false;
      setAccionando(false);
    }
  };

  const iniciar = () => {
    setPrevencionVisible(true);
  };

  const finalizar = async () => {
    if (accionViajeEnCursoRef.current || accionando) return;
    accionViajeEnCursoRef.current = true;
    setAccionando(true);
    let finalizadoConExito = false;
    try {
      await servicios.viajesApi.finalizarViaje(viajeId);
      finalizadoConExito = true;
      setViajeFinalizadoLocalId(viajeId);
      refrescarViajeAlCerrarQrRef.current = true;
      // Detiene el envío de GPS, pero conserva la última coordenada para la transición.
      setSeguimiento(actual => actual ? { ...actual, activo: false } : actual);
      AccessibilityInfo.announceForAccessibility('Viaje finalizado. Preparando el cobro del viaje.');
    } catch (e) {
      alertar('No se pudo finalizar', e instanceof Error ? e.message : 'Intentá de nuevo.');
    } finally {
      accionViajeEnCursoRef.current = false;
      setAccionando(false);
    }
    // La hoja de cobro concluye "Finalizar" sin una alerta intermedia que corte la animación.
    if (finalizadoConExito) await generarQr({ permitirOcupado: true });
  };

  const confirmarFinalizacion = () => alertar('Finalizar viaje', 'Se dejará de compartir tu ubicación y tus pasajeros recibirán una notificación.', [
    { text: 'Seguir conduciendo', style: 'cancel' },
    { text: 'Finalizar viaje', style: 'destructive', onPress: () => { void finalizar(); } },
  ]);

  const {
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
    puntosRuta,
    region,
    recentrarMapa,
    haceMasDe30Segundos,
    fuenteRecta,
  } = useModeloMapaSeguimiento({
    viajeId,
    viaje,
    seguimiento,
    activo,
    reducirMovimiento,
    sheetExpandido,
  });

  if (cargando && !viaje) {
    return (
      <ScreenContainer edges={['top', 'left', 'right', 'bottom']}>
        <SkeletonLista cantidad={4} variante="tarjeta" />
      </ScreenContainer>
    );
  }
  if (!viaje) {
    return (
      <ScreenContainer>
        <Encabezado titulo="Seguimiento" subtitulo="No se pudo cargar el viaje" onVolver={onVolver} />
        {error ? (
          <ErrorBanner mensaje={error} accionTitulo="Reintentar" onAccion={() => { void cargar(true); }} />
        ) : (
          <EstadoVacio
            icono="map"
            titulo="No encontramos el viaje"
            detalle="Volvé a la lista de viajes para seleccionar otro recorrido."
            accionTitulo="Volver"
            onAccion={onVolver}
          />
        )}
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <View style={styles.pantallaCompleta}>
        <MapaSeguimientoViaje
          mapRef={mapRef}
          viaje={viaje}
          region={region}
          puntosRuta={puntosRuta}
          puntoOrigen={puntoOrigen}
          puntoDestino={puntoDestino}
          puntoAuto={puntoAuto}
          autoDisponible={autoDisponible}
          conductorDisponible={conductorDisponible}
          hayPuntoConductor={Boolean(puntoConductor)}
          haceMasDe30Segundos={haceMasDe30Segundos}
          cobroVisible={cobroVisible}
          oscuro={oscuro}
          modo={modo}
          rumboMarcador={rumboMarcador}
          animatedCoordinate={animatedCoordinate}
          onMapaMovido={() => setMapaMovido(true)}
        />

        <ReanimatedAnimated.View pointerEvents={cobroVisible ? 'none' : 'auto'} style={styles.cabeceraFlotante}>
          <BotonAccion
            label=""
            accessibilityLabel="Volver"
            variante="texto"
            onPress={onVolver}
            leadingIcon={<Icono nombre="arrow-left" tamano={22} color={colors.ink} />}
            style={styles.botonVolverMapa}
          />
          <ReanimatedAnimated.View style={styles.cabeceraRuta}>
            <Text style={styles.cabeceraTitulo}>Seguir viaje</Text>
            <Text style={styles.cabeceraSubtitulo} numberOfLines={1}>{viaje.origen} → {viaje.destino}</Text>
          </ReanimatedAnimated.View>
          <ReanimatedAnimated.View style={[styles.estadoMapaChip, activo ? styles.estadoMapaActivo : styles.estadoMapaPendiente]}>
            <View style={[styles.puntoEstadoMapa, activo && styles.puntoEstadoMapaActivo]} />
            <Text style={[styles.estadoMapaTexto, activo && styles.estadoMapaTextoActivo]}>
              {viaje.estado === 'finalizado' ? 'Finalizado' : activo ? (wsConectado ? 'En vivo' : 'Conectando') : 'Pendiente'}
            </Text>
          </ReanimatedAnimated.View>
        </ReanimatedAnimated.View>

        {haceMasDe30Segundos && !cobroVisible ? (
          <View style={styles.avisoSinSenal}>
            <Icono nombre="wifi-off" tamano={15} color={colors.mapTextMuted} />
            <Text style={styles.avisoSinSenalTexto}>Sin señal reciente</Text>
          </View>
        ) : null}

        {mapaMovido && !cobroVisible ? (
          <BotonAccion
            label="Recentrar"
            accessibilityLabel="Recentrar mapa en el vehículo y el destino"
            variante="contorno"
            onPress={recentrarMapa}
            leadingIcon={<Icono nombre="crosshair" tamano={17} color={colors.mapChromeText} />}
            style={[styles.botonRecentrar, { bottom: sheetExpandido ? 445 : 236 }]}
            labelStyle={styles.botonRecentrarTexto}
          />
        ) : null}

        {error && !cobroVisible ? (
          <View style={styles.errorFlotante}>
            <ErrorBanner mensaje={error} accionTitulo="Reintentar" onAccion={() => { void cargar(true); }} />
          </View>
        ) : null}

        <CobroSheet
          visible={cobroVisible}
          qr={qrCobro}
          qrPorPasajero={qrPorPasajero}
          pasajeroQrActivoId={pasajeroQrActivoId}
          generandoQrPasajeros={generandoQrPasajeros}
          onGenerarQrPasajero={pasajeroId => { void generarQrPasajero(pasajeroId); }}
          onMostrarQrPasajero={mostrarQrPasajero}
          pasajeros={pasajerosCobro}
          estadosPago={estadosPago}
          compartiendoPasajeros={compartiendoPasajeros}
          seleccionPasajeros={seleccionPasajeros}
          modoSeleccion={modoSeleccionPasajeros}
          precioPorAsiento={precioPorAsiento}
          reducirMovimiento={reducirMovimiento}
          onClose={volverAlMapa}
          onSeleccionarUnoPorUno={seleccionarUnoPorUno}
          onSeleccionarTodos={seleccionarTodos}
          onAumentarSeleccion={aumentarSeleccion}
          onAlternarPasajero={alternarSeleccionPasajero}
          onCompartirLink={() => { void compartirLinkCobro(); }}
          onCompartirPasajero={pasajero => { void compartirQrPasajero(pasajero); }}
          onConfirmarPago={confirmarPagoPasajero}
          onAbrirLink={() => {
            if (qrCobro?.link_cobro) void Linking.openURL(qrCobro.link_cobro).catch(() => {
              alertar('No se pudo abrir el link', 'Revisá la conexión e intentá nuevamente.');
            });
          }}
        />

        <PanelSeguimientoViaje
          viajeId={viajeId}
          viaje={viajeFinalizadoLocal ? { ...viaje, estado: 'finalizado' } : viaje}
          seguimiento={seguimiento}
          modo={modo}
          ahora={ahora}
          activo={activo}
          permitirFinalizarSinSeguimiento={permitirFinalizarSinSeguimiento}
          accionando={accionando}
          cobroVisible={cobroVisible}
          sheetExpandido={sheetExpandido}
          sheetOffset={sheetOffset}
          panResponder={panResponder}
          permisoFondo={permisoFondo}
          fuenteRecta={fuenteRecta}
          paradas={paradas}
          guardandoParada={guardandoParada}
          nuevaParada={nuevaParada}
          onAlternarExpandido={alternarSheet}
          onIniciar={() => { void iniciar(); }}
          onFinalizar={confirmarFinalizacion}
          onAbrirChat={onAbrirChat}
          onAbrirPerfilPublico={onAbrirPerfilPublico}
          onCambiarNuevaParada={setNuevaParada}
          onAgregarParada={() => { void agregarParada(); }}
          onActualizarParada={parada => { void actualizarParada(parada); }}
          onQuitarParada={quitarParada}
          onGenerarQr={() => { void generarQr(); }}
        />


      </View>
      {renderDialogo}
      {renderToast}
    </ScreenContainer>
  );
}


