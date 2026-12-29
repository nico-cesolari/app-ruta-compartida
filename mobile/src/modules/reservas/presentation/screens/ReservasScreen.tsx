// Archivo: mobile/src/modules/reservas/presentation/screens/ReservasScreen.tsx
/** Presenta las reservas y las solicitudes recibidas para cada viaje. */
import * as Haptics from 'expo-haptics';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FlatList, KeyboardAvoidingView, Linking, Platform, Pressable, RefreshControl, Text, View } from 'react-native';
import { colors, spacing } from '../../../../core/theme/design-system';
import { prepararSolicitudesRecibidas } from '../../application/PrepararSolicitudesRecibidas';
import { filtrarActividadesPorViaje } from '../../application/FiltrarActividadPorViaje';
import { useReservasDatos } from '../hooks/useReservasDatos';
import type { ServiciosReservasPantalla } from '../ServiciosReservasPantalla';
import {
  useCompartirComprobanteReserva,
  useReservasServicios,
  useTransicionEntradaReserva,
  useScrollReservas,
  useCronologiaReservasPantalla,
  useGestionBandejaReservas,
  type VistaReservas,
} from '../hooks';
import { EncabezadoListaReservas, EditorSolicitudReservaModal, BarraAccionesSolicitudesRecibidas, ActividadCronologicaItem, ConductorSolicitudesPanel, CabeceraReservas, BusquedaReservas } from '../components';
import { CronologiaPasajero, type ItemCronologiaPasajero } from '../components/CronologiaPasajero';
import { SelectorActividadReservas, type TipoActividadReservas } from '../components/SelectorActividadReservas';
import { ResumenReservasPasajero } from '../components/ResumenReservasPasajero';
import { styles } from '../styles/Reservas.styles';
import type { SolicitudDto, RespuestaPropuestaParcialBodyDto } from '../..';
import { usePaquetes as usePaquetesModulo, usePaquetesRecibidos, useGestionPaquetesReservas, type PackageRequest } from '../../../paquetes';
import { ScreenContainer } from '../../../../presentation/components/ScreenContainer';
import { useTema } from '../../../../presentation/context/TemaContext';
import { obtenerColoresSolicitudes } from '../../../../core/theme/design-system';
import { useIdioma } from '../../../../presentation/context/IdiomaContext';
import { PanelConfirmacionAccion } from '../../../../presentation/components/PanelConfirmacionAccion';
import { useDialogosAplicacion } from '../../../../presentation/hooks/useDialogosAplicacion';
import { coincideBusquedaActividad, type ActividadCronologica } from '../../../actividades';

import { FlyingTokenTransition } from '../../../../presentation/components/ComponentesReserva';

import { crearLayoutAsientosPorVehiculo } from '../../../../presentation/components/SelectorAsientos';
import type { PuntoAnimacion } from '../../../../presentation/components/ComponentesReserva';

type ActividadPasajero = ActividadCronologica<SolicitudDto, PackageRequest>;

const dimensionesA4 = { width: 595.28, height: 841.89 };
const margenesSinBorde = { left: 0, top: 0, right: 0, bottom: 0 };

const extraerClaveActividad = (actividad: ActividadPasajero): string =>
  actividad.tipo === 'reserva' ? `reserva-${actividad.solicitud.id}` : `envio-${actividad.paquete.id}`;

const OPCIONES_FILTRO_ACTIVIDAD = [
  { value: 'proximas', label: 'Próximas' },
  { value: 'pasadas', label: 'Finalizadas' },
  { value: 'canceladas', label: 'Canceladas' },
] as const;

interface Props {
  servicios: ServiciosReservasPantalla;
  onVolver?: () => void;
  vistaInicial?: VistaReservas;
  viajeIdInicial?: string | null;
  navegacionId?: number;
  dentroTab?: boolean;
  modoActivo?: 'pasajero' | 'conductor';
  activaPantalla?: boolean;
  solicitudVolverArriba?: number;
  onSeguirViaje?: (viajeId: string) => void;
  onBuscarViajes?: () => void;
  onAbrirChatDeViaje?: (viajeId: string, nombreContacto?: string) => void;
  onAbrirPerfilPublico?: (usuarioId: string) => void;
  /** Solicitud que acaba de enviarse y debe recibir la animación de entrada. */
  reservaEntradaId?: string | null;
  /** Coordenada global medida en el botón de la pantalla de confirmación. */
  origenTransicionReserva?: PuntoAnimacion | null;
  onEntradaReservaFinalizada?: () => void;
}

export function ReservasScreen({ servicios, onVolver, vistaInicial = 'mias', viajeIdInicial = null, navegacionId, dentroTab = false, modoActivo = 'pasajero', activaPantalla = true, solicitudVolverArriba = 0, onSeguirViaje, onBuscarViajes, onAbrirChatDeViaje, onAbrirPerfilPublico, reservaEntradaId, origenTransicionReserva, onEntradaReservaFinalizada }: Props) {
  const insets = useSafeAreaInsets();
  const { oscuro } = useTema();
  const paletaSolicitudes = obtenerColoresSolicitudes(oscuro);
  const [detalleConductorAbierto, setDetalleConductorAbierto] = useState(false);
  const [mostrarHistorialCompleto, setMostrarHistorialCompleto] = useState(false);
  const [vistaResumenPasajero, setVistaResumenPasajero] = useState(viajeIdInicial === null);
  const [tipoActividadSeleccionada, setTipoActividadSeleccionada] =
    useState<TipoActividadReservas>('viajes');
  const [busquedaConductor, setBusquedaConductor] = useState('');
  const [detalleConductorVista, setDetalleConductorVista] = useState<'solicitud' | 'confirmados' | 'rechazadas'>('solicitud');
  const [volverDetalleConductor, setVolverDetalleConductor] = useState<
    (() => void) | null
  >(null);
  const registrarCambioDetalleConductor = useCallback((
    abierto: boolean,
    volver?: () => void,
    vista: 'solicitud' | 'confirmados' | 'rechazadas' = 'solicitud',
  ) => {
    setDetalleConductorAbierto(abierto);
    setDetalleConductorVista(abierto ? vista : 'solicitud');
    setVolverDetalleConductor(abierto && volver ? () => volver : null);
  }, []);
  const volverDesdeCabecera = useCallback(() => {
    if (
      modoActivo === 'conductor' &&
      detalleConductorAbierto &&
      volverDetalleConductor
    ) {
      volverDetalleConductor();
      return;
    }
    onVolver?.();
    }, [
    modoActivo,
    detalleConductorAbierto,
    volverDetalleConductor,
    onVolver,
  ]);
  const { t } = useIdioma();
  const { alertar: mostrarFeedback, notificar: mostrarToast, renderDialogo, renderToast } = useDialogosAplicacion();
  const serviciosReservas = useReservasServicios(servicios);
  const { serviciosCargaReservas } = serviciosReservas;
  const {
    paquetes: paquetesRecibidos,
    setPaquetes: setPaquetesRecibidos,
    actualizarPaquete: actualizarPaqueteRecibido,
    recargar: recargarPaquetesRecibidos,
    cargarMas: cargarMasPaquetesRecibidos,
    cargandoMas: cargandoMasPaquetesRecibidos,
    hayMas: hayMasPaquetesRecibidos,
    error: errorPaquetesRecibidos,
  } = usePaquetesRecibidos(serviciosReservas.serviciosPaquetesRecibidos, activaPantalla);
  const {
    misSolicitudes, setMisSolicitudes,
    solicitudesRecibidas, setSolicitudesRecibidas,
    viajesPropios,
    detallesViajes, setDetallesViajes,
    roles,
    cargando, refrescando, error, setError,
    datosInicialesCargados, consultar, cargar,
  } = useReservasDatos(serviciosCargaReservas);

  // Expo Print usa US Letter (612 × 792) por defecto. El HTML del pasaje
  // está diseñado para A4; indicar las dimensiones explícitas evita que el
  // desajuste de papel empuje el final a una segunda página vacía.
  const imprimirArchivoComprobante = useCallback(
    (html: string) => Print.printToFileAsync({
      html,
      base64: false,
      ...dimensionesA4,
      margins: margenesSinBorde,
    }),
    [],
  );
  const compartirComprobanteDisponible = useCallback(() => Sharing.isAvailableAsync(), []);
  const imprimirComprobante = useCallback((html: string) => Print.printAsync({
    html,
    ...dimensionesA4,
    margins: margenesSinBorde,
  }), []);
  const compartirArchivoComprobante = useCallback(
    (uri: string, opciones: { mimeType: string; UTI: string; dialogTitle: string }) =>
      Sharing.shareAsync(uri, opciones),
    [],
  );
  const { compartirSolicitudComoPdf } = useCompartirComprobanteReserva({
    detallesViajes,
    imprimirArchivo: imprimirArchivoComprobante,
    compartirDisponible: compartirComprobanteDisponible,
    imprimir: imprimirComprobante,
    compartir: compartirArchivoComprobante,
    mostrarFeedback,
  });

  const emitirHapticaSeleccion = useCallback(() => { void Haptics.selectionAsync().catch(() => undefined); }, []);
  const gestionBandeja = useGestionBandejaReservas({
    reservaEntradaId,
    vistaInicial,
    viajeIdInicial,
    navegacionId,
    setMisSolicitudes,
    solicitudesRecibidas,
    setSolicitudesRecibidas,
    detallesViajes,
    setDetallesViajes,
    servicios: serviciosReservas,
    cargar,
    mostrarFeedback,
    mostrarToast,
    emitirHapticaSeleccion,
  });
  const { bandeja, seleccion, decisiones, editor, cancelacion, puntoEncuentro } = gestionBandeja;
  const {
    vista,
    viajeIdFiltro, setViajeIdFiltro,
    busquedaSolicitudesRecibidas, setBusquedaSolicitudesRecibidas,
    filtroSolicitudesRecibidas,
  } = bandeja;
  const {
    seleccionadas, limpiarSeleccion, cambiarSeleccion,
    elegirFiltroSolicitudes, alternarSeleccionMasiva,
  } = seleccion;
  const { procesando, decidir } = decisiones;
  const {
    solicitud: solicitudEditando, viaje: viajeEdicion, asientos: asientosEdicion,
    metodoPago: metodoPagoEdicion, guardando: guardandoEdicion, error: errorEdicion,
    setAsientos: setAsientosEdicion, setMetodoPago: setMetodoPagoEdicion, setError: setErrorEdicion,
    abrir: abrirEditorSolicitud, guardar: guardarSolicitudEditada, cerrar: cerrarEditorSolicitud,
  } = editor;
  const {
    solicitudCancelando, setSolicitudCancelando,
    cancelandoReserva, errorCancelacion, setErrorCancelacion,
    cancelar, confirmarCancelacion,
  } = cancelacion;
  const {
    puntosEdicion, setPuntosEdicion, puntoGuardando, guardarPuntoEncuentro,
  } = puntoEncuentro;

  const puedeGestionar = roles.includes('conductor');
  const puedeReservar = roles.includes('pasajero');






  const { paquetes, cargando: cargandoPaquetes, error: errorPaquetes, recargar: recargarPaquetes, cancelar: cancelarPaquete, limpiarError: limpiarErrorPaquetes } = usePaquetesModulo(serviciosReservas.serviciosPaquetes);
  const detallesPaquetesSolicitadosRef = useRef(new Set<string>());

  useEffect(() => {
    const ids = [...new Set(paquetes.map(paquete => paquete.viajeId.trim()).filter(Boolean))]
      .filter(id => !detallesViajes[id] && !detallesPaquetesSolicitadosRef.current.has(id));
    if (ids.length === 0) return;

    ids.forEach(id => detallesPaquetesSolicitadosRef.current.add(id));
    const lotes: string[][] = [];
    for (let indice = 0; indice < ids.length; indice += 50) {
      lotes.push(ids.slice(indice, indice + 50));
    }

    void Promise.all(lotes.map(async lote => {
      try {
        return await servicios.obtenerDetallesViajes(lote);
      } catch {
        lote.forEach(id => detallesPaquetesSolicitadosRef.current.delete(id));
        return null;
      }
    })).then(resultados => {
      const nuevos = Object.assign({}, ...resultados.filter(Boolean));
      if (Object.keys(nuevos).length > 0) {
        setDetallesViajes(actuales => ({ ...actuales, ...nuevos }));
      }
    });
  }, [paquetes, detallesViajes, servicios.obtenerDetallesViajes, setDetallesViajes]);

  const abrirCheckout = useCallback((url: string) => Linking.openURL(url), []);
  const {
    paquetesProcesando,
    pagarSena,
    cambiarEstadoPaqueteRecibido,
    verificarSena,
  } = useGestionPaquetesReservas({
    iniciarCheckout: serviciosReservas.iniciarCheckoutSena,
    abrirUrl: abrirCheckout,
    consultarEstadoSena: serviciosReservas.consultarEstadoSena,
    actualizarEstadoRecibido: serviciosReservas.actualizarEstadoPaquete,
    actualizarEstadoRecibidoIndividual: serviciosReservas.actualizarEstadoPaqueteIndividual,
    actualizarPaqueteRecibido,
    actualizarPaquetes: setPaquetesRecibidos,
    recargarPaquetes: recargarPaquetesRecibidos,
    mostrarFeedback,
    mostrarToast,
  });
  const {
    dimensionesRaiz,
    raizTransicionRef,
    scrollReservasRef,
    registrarDimensionesRaiz,
  } = useScrollReservas<ActividadPasajero>({ solicitudVolverArriba });
  const {
    reducirMovimiento, origenVuelo, destinoVuelo, vueloActivo,
    cascadaEntradaActiva, idEntradaReservaPreparada, tarjetaEntradaRef,
    morphTarjeta, alLlegarTarjetaEntrada, medirTarjetaEntrada,
  } = useTransicionEntradaReserva({
    reservaEntradaId,
    origenTransicionReserva,
    activaPantalla,
    dimensionesRaiz,
    scrollReservasRef,
    raizTransicionRef,
    onEntradaReservaFinalizada,
  });

  // El efecto administra el ciclo de vida; la consulta actualiza React desde una tarea aparte.
  useEffect(() => {
    if (!activaPantalla) return;
    // Se refresca al volver a la pestaña sin ocultar los datos ya cacheados.
    const cargaInicial = setTimeout(() => { void consultar(); }, 0);
    return () => clearTimeout(cargaInicial);
  }, [activaPantalla, consultar]);



  const viajeSeleccionadoParaEditar = solicitudEditando
    ? viajeEdicion ?? detallesViajes[solicitudEditando.viaje_id] ?? null
    : null;
  const asientosDeSolicitudActual = solicitudEditando?.asientos_ids ?? [];
  const layoutParaEditar = viajeSeleccionadoParaEditar?.layout_asientos?.length
    ? viajeSeleccionadoParaEditar.layout_asientos
    : crearLayoutAsientosPorVehiculo(
      viajeSeleccionadoParaEditar?.asientos_totales ?? 4,
      viajeSeleccionadoParaEditar?.vehiculo_marca_modelo ?? viajeSeleccionadoParaEditar?.tipo_vehiculo,
    );
  const asientosPropiosEdicion = new Set(asientosDeSolicitudActual);
  const filtrarAsientosPropiosEdicion = (ids?: string[] | null) =>
    (ids ?? []).filter(id => !asientosPropiosEdicion.has(id));
  const asientosBloqueadosParaEditar = Array.from(new Set([
    ...filtrarAsientosPropiosEdicion(viajeSeleccionadoParaEditar?.asientos_bloqueados),
    ...filtrarAsientosPropiosEdicion(viajeSeleccionadoParaEditar?.asientos_ocupados),
    ...filtrarAsientosPropiosEdicion(viajeSeleccionadoParaEditar?.asientos_ocupados_conductor),
    ...filtrarAsientosPropiosEdicion(viajeSeleccionadoParaEditar?.asientos_no_disponibles),
    ...filtrarAsientosPropiosEdicion(viajeSeleccionadoParaEditar?.asientos_reservados),
    ...filtrarAsientosPropiosEdicion(viajeSeleccionadoParaEditar?.asientos_reservados_pendientes),
  ]));
  const maximoAsientosParaEditar = Math.max(
    asientosDeSolicitudActual.length,
    layoutParaEditar.filter(asiento =>
      asiento.rol !== 'conductor' && !asientosBloqueadosParaEditar.includes(asiento.id),
    ).length,
  );
  const metodosPagoParaEditar = viajeSeleccionadoParaEditar?.metodos_pago?.length
    ? viajeSeleccionadoParaEditar.metodos_pago
    : [viajeSeleccionadoParaEditar?.metodo_pago || 'efectivo'];
  const metodoPagoEdicionValido = metodosPagoParaEditar.includes(metodoPagoEdicion);

  const mostrarDatosDemo = process.env.EXPO_PUBLIC_SEED_MODE === '1';
  const {
    filtroActividad,
    busquedaActividad,
    setBusquedaActividad,
    montajeActividadesListo,
    ahora,
    cambiarFiltroActividad,
    actividades: actividadesPasajero,
    actividadPasada,
    actividadesFiltradas,
    hayReservasCerradasParaLimpiar,
    limpiandoHistorial,
    limpiarHistorialCerrado,
  } = useCronologiaReservasPantalla({
    reservaEntradaId,
    solicitudes: misSolicitudes,
    paquetes,
    detallesViajes,
    mostrarDatosDemo,
    actualizarSolicitudes: setMisSolicitudes,
    limpiarEnServidor: serviciosReservas.limpiarHistorial,
    invalidarCache: serviciosReservas.invalidarCache,
    recargar: cargar,
    establecerError: setError,
  });
  const opcionesFiltroActividad = OPCIONES_FILTRO_ACTIVIDAD;
  const actividadesDelViaje = useMemo(
    () => filtrarActividadesPorViaje(actividadesPasajero, viajeIdFiltro),
    [actividadesPasajero, viajeIdFiltro],
  );
  const actividadesClasificadas = useMemo<ItemCronologiaPasajero[]>(() => {
    return actividadesDelViaje.map((actividad): ItemCronologiaPasajero => {
      const viajeId = actividad.tipo === 'reserva'
        ? actividad.solicitud.viaje_id
        : actividad.paquete.viajeId;
      const viaje = detallesViajes[viajeId];
      const fechaTexto = actividad.tipo === 'reserva'
        ? actividad.solicitud.fecha_salida || viaje?.fecha_salida || viaje?.fecha_salida_local
        : viaje?.fecha_salida || viaje?.fecha_salida_local;
      const fechaParseada = fechaTexto ? Date.parse(fechaTexto) : Number.NaN;
      const fechaSalida = Number.isFinite(fechaParseada) ? fechaParseada : null;
      const clave = extraerClaveActividad(actividad);

      if (actividad.tipo === 'reserva') {
        const solicitud = actividad.solicitud;
        const estadoViaje = String(solicitud.estado_viaje || viaje?.estado || '')
          .toLowerCase().replace(/[\s-]+/g, '_');
        const pendienteVencida = solicitud.estado === 'pendiente'
          && fechaSalida !== null
          && fechaSalida < ahora;

        if (pendienteVencida) {
          return {
            clave, actividad, fechaSalida, grupo: 'historial', filtroActividad: 'pasadas',
            etiquetaEstadoTemporal: t('home.reservationsExpired'),
            estadoVisualTemporal: 'pendiente', ocultarResumenEstado: true,
          };
        }
        if (solicitud.estado === 'cancelada' || estadoViaje === 'cancelado') {
          return {
            clave, actividad, fechaSalida, grupo: 'historial', filtroActividad: 'canceladas',
            etiquetaEstadoTemporal: t('home.reservationsCancelled'),
            estadoVisualTemporal: 'cancelada', ocultarResumenEstado: true,
          };
        }
        if (solicitud.estado === 'rechazada') {
          return {
            clave, actividad, fechaSalida, grupo: 'historial', filtroActividad: 'canceladas',
            etiquetaEstadoTemporal: t('home.reservationsRejected'),
            estadoVisualTemporal: 'rechazada', ocultarResumenEstado: true,
          };
        }
        if (solicitud.estado === 'aceptada' && ['en_curso', 'in_progress'].includes(estadoViaje)) {
          return {
            clave, actividad, fechaSalida, grupo: 'en-curso', filtroActividad: 'proximas',
            etiquetaEstadoTemporal: t('home.reservationsInProgress'),
            estadoVisualTemporal: 'en_curso', ocultarResumenEstado: true,
            destacada: true, mostrarPuntoEncuentro: true,
          };
        }
        if (estadoViaje === 'finalizado'
          || (solicitud.estado === 'aceptada' && fechaSalida !== null && fechaSalida < ahora)) {
          return {
            clave, actividad, fechaSalida, grupo: 'historial', filtroActividad: 'pasadas',
            etiquetaEstadoTemporal: t('home.reservationsFinished'),
            estadoVisualTemporal: 'finalizado', ocultarResumenEstado: true,
          };
        }
        if (fechaSalida === null) {
          return { clave, actividad, fechaSalida, grupo: 'sin-fecha', filtroActividad: 'proximas' };
        }
        return {
          clave, actividad, fechaSalida, grupo: 'futura', filtroActividad: 'proximas',
          ...(solicitud.estado === 'pendiente' ? {
            etiquetaEstadoTemporal: t('home.reservationsPendingConfirmation'),
            estadoVisualTemporal: 'pendiente' as const,
          } : {}),
        };
      }

      const estadoViaje = String(viaje?.estado || '').toLowerCase().replace(/[\s-]+/g, '_');
      if (actividad.paquete.estado === 'cancelado') {
        return { clave, actividad, fechaSalida, grupo: 'historial', filtroActividad: 'canceladas' };
      }
      if (actividad.paquete.estado === 'entregado'
        || estadoViaje === 'finalizado'
        || (fechaSalida !== null && fechaSalida < ahora)) {
        return { clave, actividad, fechaSalida, grupo: 'historial', filtroActividad: 'pasadas' };
      }
      if (fechaSalida === null) {
        return { clave, actividad, fechaSalida, grupo: 'sin-fecha', filtroActividad: 'proximas' };
      }
      return { clave, actividad, fechaSalida, grupo: 'futura', filtroActividad: 'proximas' };
    });
  }, [actividadesDelViaje, detallesViajes, ahora, t]);

  const actividadResumenViajes = useMemo(() => {
    const propias = actividadesClasificadas.filter(item => item.actividad.tipo === 'reserva');
    const enCurso = propias.filter(item => item.grupo === 'en-curso');
    if (enCurso.length > 0) {
      return enCurso.sort((a, b) => (b.fechaSalida ?? b.actividad.fecha) - (a.fechaSalida ?? a.actividad.fecha))[0] ?? null;
    }
    const futuras = propias.filter(item => item.grupo === 'futura');
    if (futuras.length > 0) {
      return futuras.sort((a, b) => (a.fechaSalida ?? Number.POSITIVE_INFINITY) - (b.fechaSalida ?? Number.POSITIVE_INFINITY))[0] ?? null;
    }
    return propias.sort((a, b) => (b.fechaSalida ?? b.actividad.fecha) - (a.fechaSalida ?? a.actividad.fecha))[0] ?? null;
  }, [actividadesClasificadas]);

  const actividadResumenPaquetes = useMemo(() => {
    const propios = actividadesClasificadas.filter(item => item.actividad.tipo === 'envio');
    const enCurso = propios.filter(item => item.grupo === 'en-curso');
    if (enCurso.length > 0) {
      return enCurso.sort((a, b) => (b.fechaSalida ?? b.actividad.fecha) - (a.fechaSalida ?? a.actividad.fecha))[0] ?? null;
    }
    const futuros = propios.filter(item => item.grupo === 'futura');
    if (futuros.length > 0) {
      return futuros.sort((a, b) => (a.fechaSalida ?? Number.POSITIVE_INFINITY) - (b.fechaSalida ?? Number.POSITIVE_INFINITY))[0] ?? null;
    }
    return propios.sort((a, b) => (b.fechaSalida ?? b.actividad.fecha) - (a.fechaSalida ?? a.actividad.fecha))[0] ?? null;
  }, [actividadesClasificadas]);

  const actividadesSeleccionadas = useMemo(
    () => actividadesClasificadas.filter(item =>
      tipoActividadSeleccionada === 'viajes'
        ? item.actividad.tipo === 'reserva'
        : item.actividad.tipo === 'envio',
    ),
    [actividadesClasificadas, tipoActividadSeleccionada],
  );

  const actividadesPorFiltro = useMemo(
    () => actividadesSeleccionadas.filter(item => item.filtroActividad === filtroActividad),
    [actividadesSeleccionadas, filtroActividad],
  );

  const cantidadViajesActivos = useMemo(
    () => actividadesClasificadas.filter(
      item => item.actividad.tipo === 'reserva' && item.grupo !== 'historial',
    ).length,
    [actividadesClasificadas],
  );

  const cantidadPaquetesActivos = useMemo(
    () => actividadesClasificadas.filter(
      item => item.actividad.tipo === 'envio' && item.grupo !== 'historial',
    ).length,
    [actividadesClasificadas],
  );

  const viajesEnCurso = useMemo(() => actividadesPorFiltro
    .filter(item => item.grupo === 'en-curso')
    .sort((a, b) => (b.fechaSalida ?? b.actividad.fecha) - (a.fechaSalida ?? a.actividad.fecha))[0] ?? null,
  [actividadesPorFiltro]);

  const proximaReservaConfirmada = useMemo(() => actividadesPorFiltro
    .filter(item => item.grupo === 'futura'
      && item.actividad.tipo === 'reserva'
      && item.actividad.solicitud.estado === 'aceptada'
      && item.fechaSalida !== null
      && item.fechaSalida >= ahora)
    .sort((a, b) => (a.fechaSalida ?? 0) - (b.fechaSalida ?? 0))[0] ?? null,
  [actividadesPorFiltro, ahora]);

  const proximoEnvio = useMemo(() => actividadesPorFiltro
    .filter(item => item.grupo === 'futura'
      && item.actividad.tipo === 'envio'
      && item.fechaSalida !== null
      && item.fechaSalida >= ahora)
    .sort((a, b) => (a.fechaSalida ?? 0) - (b.fechaSalida ?? 0))[0] ?? null,
  [actividadesPorFiltro, ahora]);

  const proximoViaje = viajesEnCurso ?? (
    tipoActividadSeleccionada === 'paquetes'
      ? proximoEnvio
      : proximaReservaConfirmada
        ? { ...proximaReservaConfirmada, destacada: true, mostrarPuntoEncuentro: true }
        : null
  );
  const masAdelante = useMemo(() => actividadesPorFiltro
    .filter(item => item.grupo === 'futura' && item.clave !== proximoViaje?.clave)
    .sort((a, b) => (a.fechaSalida ?? Number.POSITIVE_INFINITY) - (b.fechaSalida ?? Number.POSITIVE_INFINITY)
      || a.actividad.fecha - b.actividad.fecha),
  [actividadesPorFiltro, proximoViaje?.clave]);
  const historialBase = useMemo(() => {
    const fechaHistorial = (item: ItemCronologiaPasajero) => {
      if (item.actividad.tipo === 'envio') return item.actividad.fecha;
      const solicitud = item.actividad.solicitud;
      if (solicitud.estado === 'cancelada' || solicitud.estado === 'rechazada') {
        const actualizada = Date.parse(solicitud.actualizado);
        if (Number.isFinite(actualizada)) return actualizada;
      }
      return item.fechaSalida ?? item.actividad.fecha;
    };
    return actividadesPorFiltro
      .filter(item => item.grupo === 'historial')
      .sort((a, b) => fechaHistorial(b) - fechaHistorial(a));
  }, [actividadesPorFiltro]);
  const historialFiltrado = useMemo(() => historialBase.filter(item => {
    if (!busquedaActividad.trim()) return true;
    if (item.actividad.tipo === 'envio') {
      const paquete = item.actividad.paquete;
      const viaje = detallesViajes[paquete.viajeId];
      return coincideBusquedaActividad([
        paquete.viajeResumen, paquete.descripcion, paquete.destinatario, paquete.tamano,
        viaje?.origen, viaje?.destino, viaje?.conductor_nombre,
      ].filter(Boolean).join(' '), busquedaActividad);
    }
    const solicitud = item.actividad.solicitud;
    const viaje = detallesViajes[solicitud.viaje_id];
    return coincideBusquedaActividad([
      solicitud.origen, solicitud.destino, solicitud.conductor_nombre,
      viaje?.origen, viaje?.destino, viaje?.conductor_nombre,
    ].filter(Boolean).join(' '), busquedaActividad);
  }), [historialBase, busquedaActividad, detallesViajes]);
  const historial = mostrarHistorialCompleto ? historialFiltrado : historialBase.slice(0, 3);
  const responderPropuestaParcial = useCallback(async (
    solicitud: SolicitudDto,
    body: RespuestaPropuestaParcialBodyDto,
  ) => {
    const resultado = await servicios.responderPropuesta(solicitud.id, body);
    if (!resultado.ok) {
      throw new Error(resultado.motivo || 'No pudimos responder la propuesta.');
    }
    servicios.invalidarCache();
    await cargar(true);
  }, [servicios.responderPropuesta, servicios.invalidarCache, cargar]);

  const renderActividadCronologica = useCallback((item: ItemCronologiaPasajero) => (
    <ActividadCronologicaItem
      actividad={item.actividad}
      filtroActividad={item.filtroActividad}
      etiquetaEstadoTemporal={item.etiquetaEstadoTemporal}
      estadoVisualTemporal={item.estadoVisualTemporal}
      ocultarResumenEstado={item.ocultarResumenEstado}
      destacada={item.destacada}
      mostrarPuntoEncuentro={item.mostrarPuntoEncuentro}
      reservaEntradaId={reservaEntradaId}
      tarjetaEntradaRef={tarjetaEntradaRef}
      medirTarjetaEntrada={medirTarjetaEntrada}
      cascadaEntradaActiva={cascadaEntradaActiva}
      idEntradaReservaPreparada={idEntradaReservaPreparada}
      morphTarjeta={morphTarjeta}
      detallesViajes={detallesViajes}
      onAbrirPerfilPublico={onAbrirPerfilPublico}
      onCompartirPdf={solicitud => { void compartirSolicitudComoPdf(solicitud); }}
      onAbrirChatDeViaje={onAbrirChatDeViaje}
      onCancelarSolicitud={cancelar}
      onEditarSolicitud={solicitud => { void abrirEditorSolicitud(solicitud); }}
      onResponderPropuesta={responderPropuestaParcial}
      reducirMovimiento={reducirMovimiento}
      actividadPasada={actividadPasada}
      cancelarPaquete={cancelarPaquete}
      pagarSena={pagarSena}
      verificarSena={verificarSena}
      paquetesProcesando={paquetesProcesando}
    />
  ), [
    reservaEntradaId, tarjetaEntradaRef, medirTarjetaEntrada, cascadaEntradaActiva,
    idEntradaReservaPreparada, morphTarjeta, detallesViajes, onAbrirPerfilPublico,
    compartirSolicitudComoPdf, onAbrirChatDeViaje, cancelar, abrirEditorSolicitud,
    responderPropuestaParcial, reducirMovimiento, actividadPasada, cancelarPaquete,
    pagarSena, verificarSena, paquetesProcesando,
  ]);
  const mostrarEstadoVacioPasajero = datosInicialesCargados
    && montajeActividadesListo
    && !cargando
    && !cargandoPaquetes
    && !error
    && !errorPaquetes
    && actividadesClasificadas.length === 0
    && !viajeIdFiltro;
  const mostrarEstadoVacioCategoriaPasajero = datosInicialesCargados
    && montajeActividadesListo
    && !cargando
    && !cargandoPaquetes
    && !error
    && !errorPaquetes
    && actividadesSeleccionadas.length === 0
    && !viajeIdFiltro;
  const cantidadActividadesSinFecha = actividadesPorFiltro.filter(item => item.grupo === 'sin-fecha').length;
  const actividadesFiltradasPorViaje = useMemo(
    () => filtrarActividadesPorViaje(actividadesFiltradas, viajeIdFiltro),
    [actividadesFiltradas, viajeIdFiltro],
  );
  const textoViajeFiltrado = useMemo(() => {
    if (!viajeIdFiltro) return null;
    const solicitud = misSolicitudes.find(item => item.viaje_id === viajeIdFiltro);
    const origen = solicitud?.origen?.trim();
    const destino = solicitud?.destino?.trim();
    return origen && destino ? `${origen} → ${destino}` : null;
  }, [misSolicitudes, viajeIdFiltro]);

  const solicitudesRecibidasContexto = useMemo(
    () => viajeIdFiltro
      ? solicitudesRecibidas.filter(solicitud => solicitud?.viaje_id === viajeIdFiltro)
      : solicitudesRecibidas,
    [solicitudesRecibidas, viajeIdFiltro],
  );
  const { filtradas: solicitudesRecibidasFiltradas, conteos: conteoSolicitudesRecibidas } = useMemo(
    () => prepararSolicitudesRecibidas(
      solicitudesRecibidas,
      busquedaSolicitudesRecibidas,
      filtroSolicitudesRecibidas,
      viajeIdFiltro,
    ),
    [solicitudesRecibidas, busquedaSolicitudesRecibidas, filtroSolicitudesRecibidas, viajeIdFiltro],
  );
  const solicitudesPendientes = solicitudesRecibidasContexto.filter(solicitud => solicitud?.estado === 'pendiente');
  const invalidarCacheReservas = serviciosReservas.invalidarCache;
  const refrescarReservas = useCallback(() => {
    invalidarCacheReservas();
    void Promise.all([cargar(true), recargarPaquetes(), recargarPaquetesRecibidos()]);
  }, [cargar, recargarPaquetes, recargarPaquetesRecibidos, invalidarCacheReservas]);

  const renderActividad = useCallback(({ item: actividad }: { item: ActividadPasajero }) => (
    <ActividadCronologicaItem
      actividad={actividad}
      filtroActividad={filtroActividad}
      reservaEntradaId={reservaEntradaId}
      tarjetaEntradaRef={tarjetaEntradaRef}
      medirTarjetaEntrada={medirTarjetaEntrada}
      cascadaEntradaActiva={cascadaEntradaActiva}
      idEntradaReservaPreparada={idEntradaReservaPreparada}
      morphTarjeta={morphTarjeta}
      detallesViajes={detallesViajes}
      onAbrirPerfilPublico={onAbrirPerfilPublico}
      onCompartirPdf={solicitud => { void compartirSolicitudComoPdf(solicitud); }}
      onAbrirChatDeViaje={onAbrirChatDeViaje}
      onCancelarSolicitud={cancelar}
      onEditarSolicitud={solicitud => { void abrirEditorSolicitud(solicitud); }}
      onResponderPropuesta={responderPropuestaParcial}
      reducirMovimiento={reducirMovimiento}
      actividadPasada={actividadPasada}
      cancelarPaquete={cancelarPaquete}
      pagarSena={pagarSena}
      verificarSena={verificarSena}
      paquetesProcesando={paquetesProcesando}
    />
  ), [
    filtroActividad, reservaEntradaId, tarjetaEntradaRef, medirTarjetaEntrada,
    cascadaEntradaActiva, idEntradaReservaPreparada, morphTarjeta, detallesViajes,
    onAbrirPerfilPublico, compartirSolicitudComoPdf, onAbrirChatDeViaje, cancelar,
    abrirEditorSolicitud, responderPropuestaParcial, reducirMovimiento, actividadPasada, cancelarPaquete,
    pagarSena, verificarSena, paquetesProcesando,
  ]);


  // La selección masiva respeta la búsqueda activa: no selecciona solicitudes que el usuario no está viendo.
  const solicitudesPendientesVisibles = solicitudesRecibidasFiltradas.filter(solicitud => solicitud.estado === 'pendiente');
  const idsSolicitudesPendientes = solicitudesPendientesVisibles.map(solicitud => solicitud.id);
  const todasPendientesSeleccionadas = idsSolicitudesPendientes.length > 0
    && idsSolicitudesPendientes.every(id => seleccionadas.includes(id));
  const seleccionadasPendientesVisibles = idsSolicitudesPendientes.filter(id => seleccionadas.includes(id));
  return (
    <ScreenContainer
      fondo={modoActivo === 'conductor' ? paletaSolicitudes.background : undefined}
    >
      <View
        ref={raizTransicionRef}
        style={styles.flex}
        onLayout={registrarDimensionesRaiz}
      >
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}>
      {modoActivo === 'conductor' ? (
        <>
          <View style={{ paddingHorizontal: spacing.xs }}>
            <CabeceraReservas
              dentroTab={dentroTab}
              onVolver={volverDesdeCabecera}
              vista={vista}
              modoConductor
              detalleConductorAbierto={detalleConductorAbierto}
              detalleConductorVista={detalleConductorVista}
              errorReservas={error}
              cerrarErrorReservas={() => setError(null)}
              reintentarReservas={() => { void cargar(); }}
              errorPaquetes={errorPaquetes}
              cerrarErrorPaquetes={limpiarErrorPaquetes}
              reintentarPaquetes={() => { void recargarPaquetes(); }}
              cargando={cargando}
              datosInicialesCargados={datosInicialesCargados}
            />
            {!detalleConductorAbierto ? (
              <BusquedaReservas
                visible
                value={busquedaConductor}
                placeholder="Buscar pasajero o recorrido"
                accessibilityLabel="Buscar pasajero o recorrido"
                accessibilityHint="Filtra las solicitudes por pasajero o recorrido."
                onChange={setBusquedaConductor}
                onClear={() => setBusquedaConductor('')}
                paletaSolicitudes
              />
            ) : null}
          </View>
          <FlatList<ActividadPasajero>
            ref={scrollReservasRef}
            style={styles.flex}
            data={[]}
            keyExtractor={extraerClaveActividad}
            renderItem={renderActividad}
            showsVerticalScrollIndicator={false}
            alwaysBounceVertical
            automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
            contentContainerStyle={[
              styles.contenido,
              {
                paddingTop: 14,
                paddingBottom: Math.max(spacing.xl + 64, 96 + insets.bottom),
              },
            ]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            refreshControl={<RefreshControl refreshing={refrescando} onRefresh={refrescarReservas} tintColor={paletaSolicitudes.accent} colors={[paletaSolicitudes.accent]} />}
            ListHeaderComponent={
              <ConductorSolicitudesPanel
                solicitudes={solicitudesRecibidas}
                viajes={viajesPropios}
                actualizarSolicitudes={setSolicitudesRecibidas}
                servicios={servicios}
                recargar={cargar}
                onAbrirChatDeViaje={onAbrirChatDeViaje}
                onDetalleChange={registrarCambioDetalleConductor}
                busqueda={busquedaConductor}
              />
            }
          />
        </>
      ) : (
          <FlatList<ActividadPasajero>
            ref={scrollReservasRef}
            style={styles.flex}
            data={[]}
            keyExtractor={extraerClaveActividad}
            renderItem={renderActividad}
            initialNumToRender={3}
            maxToRenderPerBatch={3}
            windowSize={5}
            updateCellsBatchingPeriod={40}
            removeClippedSubviews={Platform.OS === 'android'}
            showsVerticalScrollIndicator={false}
            alwaysBounceVertical
            automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
            contentContainerStyle={[
              styles.contenido,
              {
                paddingHorizontal: vista === 'mias' && puedeReservar ? 20 : spacing.xs,
                paddingBottom: vista === 'recibidas' && seleccionadasPendientesVisibles.length > 0
                  ? spacing.md
                  : Math.max(spacing.xl + 64, 96 + insets.bottom),
              },
            ]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            refreshControl={<RefreshControl refreshing={refrescando} onRefresh={refrescarReservas} tintColor={colors.primary} colors={[colors.primary]} />}
            ListHeaderComponent={
              <EncabezadoListaReservas
                vista={vista}
                puedeReservar={puedeReservar}
                puedeGestionar={puedeGestionar}
                detalleConductorAbierto={detalleConductorAbierto}
                cabecera={{
                  dentroTab,
                  onVolver: !vistaResumenPasajero ? () => {
                    setVistaResumenPasajero(true);
                    setBusquedaActividad('');
                    setMostrarHistorialCompleto(false);
                    cambiarFiltroActividad('proximas');
                  } : volverDesdeCabecera,
                  tituloForzado: vistaResumenPasajero
                    ? 'Mis reservas'
                    : tipoActividadSeleccionada === 'viajes' ? 'Mis viajes' : 'Mis paquetes',
                  subtituloForzado: vistaResumenPasajero
                    ? 'Tus viajes y envíos'
                    : tipoActividadSeleccionada === 'viajes'
                      ? 'Consultá tus reservas, próximos viajes e historial.'
                      : 'Seguí el estado de los paquetes que enviaste.',
                  mostrarVolverEnTab: !vistaResumenPasajero,
                  vista,
                  modoConductor: false,
                  detalleConductorAbierto,
                  detalleConductorVista,
                  errorReservas: error,
                  cerrarErrorReservas: () => setError(null),
                  reintentarReservas: () => { void cargar(); },
                  errorPaquetes,
                  cerrarErrorPaquetes: limpiarErrorPaquetes,
                  reintentarPaquetes: () => { void recargarPaquetes(); },
                  cargando,
                  datosInicialesCargados,
                }}
                contenidoConductor={undefined}
                selectorActividad={vista === 'mias' && puedeReservar && vistaResumenPasajero ? (
                  <SelectorActividadReservas
                    cantidadViajes={cantidadViajesActivos}
                    cantidadPaquetes={cantidadPaquetesActivos}
                    onChange={tipo => {
                      setTipoActividadSeleccionada(tipo);
                      setVistaResumenPasajero(false);
                      cambiarFiltroActividad('proximas');
                      setMostrarHistorialCompleto(false);
                      setBusquedaActividad('');
                    }}
                  />
                ) : undefined}
                contenidoCronologia={vista === 'mias' && puedeReservar ? (
                  vistaResumenPasajero ? (
                    <ResumenReservasPasajero
                      viaje={actividadResumenViajes}
                      paquete={actividadResumenPaquetes}
                      mostrarEstadoVacio={mostrarEstadoVacioPasajero}
                      onAbrirViajes={() => {
                        setTipoActividadSeleccionada('viajes');
                        setVistaResumenPasajero(false);
                        cambiarFiltroActividad('proximas');
                        setMostrarHistorialCompleto(false);
                        setBusquedaActividad('');
                      }}
                      onAbrirPaquetes={() => {
                        setTipoActividadSeleccionada('paquetes');
                        setVistaResumenPasajero(false);
                        cambiarFiltroActividad('proximas');
                        setMostrarHistorialCompleto(false);
                        setBusquedaActividad('');
                      }}
                      onBuscarViajes={onBuscarViajes}
                    />
                  ) : (
                    <CronologiaPasajero
                      tipoContenido={tipoActividadSeleccionada}
                      proximoViaje={proximoViaje}
                      masAdelante={masAdelante}
                      historial={historial}
                      cantidadHistorialTotal={historialBase.length}
                      mostrarHistorialCompleto={mostrarHistorialCompleto}
                      busquedaHistorial={busquedaActividad}
                      onMostrarHistorialCompleto={() => {
                        if (mostrarHistorialCompleto) setBusquedaActividad('');
                        setMostrarHistorialCompleto(actual => !actual);
                      }}
                      onBuscarHistorial={setBusquedaActividad}
                      onLimpiarBusquedaHistorial={() => setBusquedaActividad('')}
                      renderActividad={renderActividadCronologica}
                      mostrarEstadoVacio={mostrarEstadoVacioCategoriaPasajero}
                      cantidadSinFecha={cantidadActividadesSinFecha}
                      onBuscarViajes={onBuscarViajes}
                      onSeguirViaje={onSeguirViaje}
                      onAbrirChatDeViaje={onAbrirChatDeViaje}
                      viajeFiltro={viajeIdFiltro ? textoViajeFiltrado ?? t('home.reservationsTrip') : null}
                      onQuitarFiltroViaje={() => setViajeIdFiltro(null)}
                      filtroActividad={filtroActividad}
                      opcionesFiltroActividad={opcionesFiltroActividad}
                      onCambiarFiltroActividad={filtro => {
                        cambiarFiltroActividad(filtro);
                        setMostrarHistorialCompleto(filtro !== 'proximas');
                        setBusquedaActividad('');
                      }}
                    />
                  )
                ) : undefined}
                filtroSolicitudes={{
                  visible: vista === 'recibidas' && puedeGestionar && solicitudesRecibidasContexto.length > 0,
                  conteos: conteoSolicitudesRecibidas,
                  filtro: filtroSolicitudesRecibidas,
                  onCambiarFiltro: elegirFiltroSolicitudes,
                  cantidadSeleccionadas: seleccionadasPendientesVisibles.length,
                  cantidadPendientesVisibles: solicitudesPendientesVisibles.length,
                  todasPendientesSeleccionadas,
                  onAlternarSeleccionMasiva: () => alternarSeleccionMasiva(idsSolicitudesPendientes),
                }}
                busqueda={{
                  visible: ((vista === 'mias' && puedeReservar && actividadesPasajero.length > 2))
                    || (vista === 'recibidas' && puedeGestionar && solicitudesRecibidasContexto.length > 2),
                  value: vista === 'recibidas' ? busquedaSolicitudesRecibidas : busquedaActividad,
                  placeholder: vista === 'recibidas' ? t('home.searchRequestsPlaceholder') : t('home.searchReservationsPlaceholder'),
                  accessibilityLabel: vista === 'recibidas' ? t('home.searchRequestsAccessibilityLabel') : t('home.searchReservationsAccessibilityLabel'),
                  accessibilityHint: vista === 'recibidas'
                    ? t('home.searchRequestsAccessibilityHint')
                    : t('home.searchReservationsAccessibilityHint'),
                  onChange: texto => {
                    if (vista === 'recibidas') {
                      limpiarSeleccion();
                      setBusquedaSolicitudesRecibidas(texto);
                    } else {
                      setBusquedaActividad(texto);
                    }
                  },
                  onClear: () => {
                    if (vista === 'recibidas') {
                      limpiarSeleccion();
                      setBusquedaSolicitudesRecibidas('');
                    } else {
                      setBusquedaActividad('');
                    }
                  },
                }}
                actividad={{
                  visible: true,
                  opciones: OPCIONES_FILTRO_ACTIVIDAD,
                  filtro: filtroActividad,
                  onCambiarFiltro: cambiarFiltroActividad,
                  hayReservasCerradas: hayReservasCerradasParaLimpiar,
                  limpiandoHistorial,
                  onLimpiarHistorial: () => { void limpiarHistorialCerrado(); },
                  montajeListo: montajeActividadesListo,
                  cargandoReservas: cargando,
                  cargandoPaquetes,
                  errorReservas: error,
                  errorPaquetes,
                  cantidadActividades: actividadesDelViaje.length,
                  cantidadFiltradas: actividadesFiltradasPorViaje.length,
                  viajeFiltro: viajeIdFiltro ? textoViajeFiltrado ?? 'Reserva de un viaje' : null,
                  onQuitarFiltroViaje: () => setViajeIdFiltro(null),
                  busqueda: busquedaActividad,
                }}
                contenidoRecibidas={{
                  viajesPropios,
                  viajeIdFiltro,
                  onQuitarFiltroViaje: () => {
                    limpiarSeleccion();
                    setViajeIdFiltro(null);
                  },
                  cargando,
                  error,
                  busqueda: busquedaSolicitudesRecibidas,
                  filtro: filtroSolicitudesRecibidas,
                  solicitudesRecibidas: solicitudesRecibidasContexto,
                  solicitudesFiltradas: solicitudesRecibidasFiltradas,
                  paquetesRecibidos,
                  cargandoMasPaquetesRecibidos,
                  hayMasPaquetesRecibidos,
                  errorPaquetesRecibidos,
                  onCargarMasPaquetesRecibidos: () => { void cargarMasPaquetesRecibidos(); },
                  onReintentarPaquetesRecibidos: () => { void recargarPaquetesRecibidos(); },
                  seleccionadas,
                  puntosEdicion,
                  puntoGuardando,
                  paquetesProcesando,
                  onAbrirPerfilPublico,
                  onCompartirPdf: solicitud => { void compartirSolicitudComoPdf(solicitud); },
                  onAbrirChatDeViaje,
                  onCambiarSeleccion: cambiarSeleccion,
                  onCambiarPuntoEncuentro: (id, valor) => setPuntosEdicion(actuales => ({ ...actuales, [id]: valor })),
                  onGuardarPuntoEncuentro: solicitud => { void guardarPuntoEncuentro(solicitud); },
                  onCancelarPaquete: cancelarPaquete,
                  onCambiarEstadoPaquete: (id, estado) => { void cambiarEstadoPaqueteRecibido(id, estado); },
                }}
              />
            }
          />
      )}
      <BarraAccionesSolicitudesRecibidas
        visible={vista === 'recibidas' && modoActivo !== 'conductor' && seleccionadasPendientesVisibles.length > 0}
        cantidad={seleccionadasPendientesVisibles.length}
        procesando={procesando}
        onDecidir={decidir}
      />
      </KeyboardAvoidingView>
      <FlyingTokenTransition
        activa={vueloActivo}
        origen={origenVuelo}
        destino={destinoVuelo}
        reducirMovimiento={Boolean(reducirMovimiento)}

        onArribo={alLlegarTarjetaEntrada}
      />
      </View>
      <EditorSolicitudReservaModal
        solicitud={solicitudEditando}
        viaje={viajeSeleccionadoParaEditar}
        visible={solicitudEditando !== null}
        guardando={guardandoEdicion}
        asientos={asientosEdicion}
        layout={layoutParaEditar}
        asientosBloqueados={asientosBloqueadosParaEditar}
        maximoAsientos={maximoAsientosParaEditar}
        metodosPago={metodosPagoParaEditar}
        metodoPago={metodoPagoEdicion}
        metodoPagoValido={metodoPagoEdicionValido}
        error={errorEdicion}
        onCambiarAsientos={ids => {
          setAsientosEdicion(ids);
          setErrorEdicion(null);
        }}
        onCambiarMetodoPago={setMetodoPagoEdicion}
        onGuardar={() => { void guardarSolicitudEditada(); }}
        onCerrar={cerrarEditorSolicitud}
      />
      <PanelConfirmacionAccion
        visible={solicitudCancelando !== null}
        titulo="¿Cancelar esta solicitud?"
        mensaje="Se van a liberar los asientos que habías reservado. Si después volvés a solicitar este viaje, vas a tener que elegir los asientos que sigan disponibles."
        textoConfirmar="Sí, cancelar solicitud"
        textoCancelar="No, mantener reserva"
        icono="alert-triangle"
        cargando={cancelandoReserva}
        error={errorCancelacion}
        onConfirmar={confirmarCancelacion}
        onCancelar={() => {
          if (cancelandoReserva) return;
          setSolicitudCancelando(null);
          setErrorCancelacion(null);
        }}
      />
      {renderDialogo}
      {renderToast}
    </ScreenContainer>
  );
}
