// Archivo: mobile/src/presentation/components/CentroOperacionesViaje.tsx
/**
 * Centro operativo contextual de cada publicación del conductor.
 * Reutiliza los contratos y operaciones existentes de viajes, reservas y paquetes.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { colors } from '../../core/theme/design-system';
import { formatearFechaHoraRuta, formatearPrecio } from '../../core/utils/formato';
import { localidadVisible } from '../../core/utils/localidad';
import type {
  ConfirmacionCobroViajeDto,
  PagoQrViajeDto,
  ParadaViajeDto,
  SeguimientoViajeDto,
  ViajeDto,
} from '../../data/datasources/ViajesApi';
import type { SolicitudDto } from '../../modules/reservas';
import type { PackageRequest } from '../../modules/paquetes';
import { useServiciosCentroOperaciones } from '../hooks/useServiciosCentroOperaciones';
import { BotonAccion } from './BotonAccion';
import { ChipEstado, type EstadoChip } from './ChipEstado';
import { Icono } from './Icono';
import { styles } from './CentroOperacionesViaje.styles';
import { PanelCobrosCentroOperaciones } from './PanelCobrosCentroOperaciones';
import { PanelParadasCentroOperaciones } from './PanelParadasCentroOperaciones';
import { PanelEnviosCentroOperaciones } from './PanelEnviosCentroOperaciones';
import { PanelUbicacionCentroOperaciones } from './PanelUbicacionCentroOperaciones';
import {
  etiquetaEtapa,
  textoEstadoReserva,
  metodoPagoLegible,
  nombresSolicitud,
  errorLegible,
  calcularTotalCobrado,
  calcularTotalComprometido,
  prepararDestinatariosAvisoMasivo,
  resolverEtapaOperativa,
  resumirCentroOperaciones,
  resumirCobrosPorMoneda,
  indexarPagosQrPorAsiento,
  type EtapaOperativaViaje,
} from '../utils/CentroOperacionesViaje.utils';

type PestañaOperacion = 'resumen' | 'pasajeros' | 'cobros' | 'paradas' | 'envios' | 'gps';

interface Props {
  viaje: ViajeDto;
  onAbrirSeguimiento: (viajeId: string, permitirFinalizarSinSeguimiento?: boolean) => void;
  onAdministrarAsientos: (viaje: ViajeDto) => void;
  onCancelarViaje: (viaje: ViajeDto) => void;
  activaPantalla?: boolean;
  solicitudAbrirPasajeros?: number;
}

const pestañas: {
  id: PestañaOperacion;
  titulo: string;
  icono: React.ComponentProps<typeof Icono>['nombre'];
}[] = [
  { id: 'resumen', titulo: 'Resumen', icono: 'activity' },
  { id: 'pasajeros', titulo: 'Pasajeros', icono: 'users' },
  { id: 'cobros', titulo: 'Cobros', icono: 'credit-card' },
  { id: 'paradas', titulo: 'Paradas', icono: 'map-pin' },
  { id: 'envios', titulo: 'Envíos', icono: 'package' },
  { id: 'gps', titulo: 'Ubicación', icono: 'navigation' },
];

export function CentroOperacionesViaje({
  viaje,
  onAbrirSeguimiento,
  onAdministrarAsientos,
  onCancelarViaje,
  activaPantalla = true,
  solicitudAbrirPasajeros = 0,
}: Props) {
  const servicios = useServiciosCentroOperaciones();
  // Este panel solo se monta cuando el conductor expande la fila del viaje.
  // Abrirlo directamente evita un segundo toque para llegar a reservas y pasajeros.
  const [expandido, setExpandido] = useState(true);
  const [pestaña, setPestaña] = useState<PestañaOperacion>('resumen');
  const solicitudPasajerosProcesadaRef = useRef(0);
  const [solicitudes, setSolicitudes] = useState<SolicitudDto[]>([]);
  const [paradas, setParadas] = useState<ParadaViajeDto[]>([]);
  const [seguimiento, setSeguimiento] = useState<SeguimientoViajeDto | null>(null);
  const [cobros, setCobros] = useState<ConfirmacionCobroViajeDto[]>([]);
  const [cobrosCargados, setCobrosCargados] = useState(false);
  const [pagosQr, setPagosQr] = useState<PagoQrViajeDto[]>([]);
  const [pagosQrCargados, setPagosQrCargados] = useState(false);
  const [cargandoCobros, setCargandoCobros] = useState(false);
  const [errorCobros, setErrorCobros] = useState<string | null>(null);
  const [envios, setEnvios] = useState<PackageRequest[]>([]);
  const [enviosCargados, setEnviosCargados] = useState(false);
  const [cursorEnvios, setCursorEnvios] = useState<string | null>(null);
  const [hayMasEnvios, setHayMasEnvios] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [cargandoEnvios, setCargandoEnvios] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [acciones, setAcciones] = useState<Record<string, boolean>>({});
  const [puntosEditados, setPuntosEditados] = useState<Record<string, string>>({});
  const [nuevaParada, setNuevaParada] = useState('');
  const [solicitudesSeleccionadasAviso, setSolicitudesSeleccionadasAviso] = useState<string[]>([]);
  const [textoAviso, setTextoAviso] = useState('');
  const [enviandoAviso, setEnviandoAviso] = useState(false);
  const [resultadoAviso, setResultadoAviso] = useState<string | null>(null);
  const enviandoAvisoRef = useRef(false);
  const idLoteAvisoRef = useRef<string | null>(null);
  const lecturaRef = useRef(0);
  const lecturaCobrosRef = useRef(0);
  const lecturaEnviosRef = useRef(0);
  const accionesRef = useRef(new Set<string>());

  const etapa = resolverEtapaOperativa(
    viaje.estado,
    Boolean(seguimiento?.activo),
    viaje.fecha_salida || viaje.fecha_salida_local || '',
  );
  const resumen = useMemo(
    () => resumirCentroOperaciones(solicitudes, envios),
    [solicitudes, envios],
  );
  const solicitudesAceptadas = useMemo(
    () => solicitudes.filter(solicitud => solicitud.estado === 'aceptada'),
    [solicitudes],
  );
  const solicitudesAvisables = useMemo(
    () => solicitudes.filter(solicitud =>
      solicitud.estado === 'pendiente' || solicitud.estado === 'aceptada',
    ),
    [solicitudes],
  );
  const solicitudesSeleccionadasAvisoSet = useMemo(
    () => new Set(solicitudesSeleccionadasAviso),
    [solicitudesSeleccionadasAviso],
  );
  const cantidadSeleccionadasAviso = solicitudesAvisables.filter(
    solicitud => solicitudesSeleccionadasAvisoSet.has(solicitud.id),
  ).length;
  const todasLasSolicitudesAvisablesSeleccionadas = solicitudesAvisables.length > 0
    && cantidadSeleccionadasAviso === solicitudesAvisables.length;
  const cobrosPorSolicitud = useMemo(() => {
    const agrupados = new Map<string, ConfirmacionCobroViajeDto[]>();
    cobros.forEach(cobro => {
      const grupo = agrupados.get(cobro.solicitud_id) ?? [];
      grupo.push(cobro);
      agrupados.set(cobro.solicitud_id, grupo);
    });
    return agrupados;
  }, [cobros]);
  const pagosQrPorAsiento = useMemo(
    () => indexarPagosQrPorAsiento(pagosQr),
    [pagosQr],
  );
  const monedaViaje = String(viaje.moneda_codigo || 'ARS').trim().toUpperCase() || 'ARS';
  const cobrosAgrupadosPorMoneda = useMemo(
    () => resumirCobrosPorMoneda(cobros, monedaViaje),
    [cobros, monedaViaje],
  );
  const cobrosEnOtrasMonedas = cobrosAgrupadosPorMoneda.filter(
    grupo => grupo.moneda_codigo !== monedaViaje,
  );
  const cobrosConfirmados = useMemo(
    () => cobros.filter(cobro => cobro.estado_pago === 'pagado'),
    [cobros],
  );
  const totalCobrado = useMemo(
    () => calcularTotalCobrado(cobros, viaje.moneda_decimales ?? 2, monedaViaje),
    [cobros, viaje.moneda_decimales, monedaViaje],
  );
  const totalComprometido = useMemo(
    () => calcularTotalComprometido(
      solicitudesAceptadas,
      Number(viaje.precio_por_asiento) || 0,
      viaje.moneda_decimales ?? 2,
    ),
    [solicitudesAceptadas, viaje.precio_por_asiento, viaje.moneda_decimales],
  );
  const totalPendiente = Math.max(0, totalComprometido - totalCobrado);

  const alternarSeleccionAviso = (solicitudId: string) => {
    idLoteAvisoRef.current = null;
    setResultadoAviso(null);
    setSolicitudesSeleccionadasAviso(actuales => actuales.includes(solicitudId)
      ? actuales.filter(id => id !== solicitudId)
      : [...actuales, solicitudId]);
  };

  const alternarTodasLasSolicitudesAviso = () => {
    idLoteAvisoRef.current = null;
    setResultadoAviso(null);
    setSolicitudesSeleccionadasAviso(todasLasSolicitudesAvisablesSeleccionadas
      ? []
      : solicitudesAvisables.map(solicitud => solicitud.id));
  };

  const enviarAvisoPasajeros = async () => {
    // El estado visual se actualiza en el siguiente render. El ref bloquea
    // de forma síncrona los dobles toques antes de iniciar efectos externos.
    if (enviandoAvisoRef.current) return;
    const contenido = textoAviso.trim();
    const seleccionadas = new Set(
      solicitudesAvisables
        .filter(solicitud => solicitudesSeleccionadasAvisoSet.has(solicitud.id))
        .map(solicitud => solicitud.id),
    );
    if (!contenido) {
      setError('Escribí el aviso que querés enviar.');
      return;
    }
    if (seleccionadas.size === 0) {
      setError('Seleccioná al menos un pasajero con una solicitud activa.');
      return;
    }

    enviandoAvisoRef.current = true;
    setEnviandoAviso(true);
    setError(null);
    setMensaje(null);
    setResultadoAviso(null);
    try {
      const conversaciones = await servicios.obtenerConversaciones();
      const { destinatarios, sinConversacion } = prepararDestinatariosAvisoMasivo(
        solicitudes,
        conversaciones,
        viaje.id,
        viaje.conductor_id,
        seleccionadas,
      );
      if (!idLoteAvisoRef.current) {
        idLoteAvisoRef.current = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      }
      const resultados = await Promise.allSettled(destinatarios.map(destinatario =>
        servicios.enviarMensaje(
          destinatario.conversacionId,
          contenido,
          `aviso-${idLoteAvisoRef.current}-${destinatario.solicitudId}`,
        ),
      ));

      const solicitudesFallidas = destinatarios
        .filter((_destinatario, indice) => resultados[indice].status === 'rejected')
        .map(destinatario => destinatario.solicitudId);
      const fallidas = Array.from(new Set([...sinConversacion, ...solicitudesFallidas]));
      const enviados = destinatarios.length - solicitudesFallidas.length;

      setSolicitudesSeleccionadasAviso(fallidas);
      if (enviados > 0) {
        setResultadoAviso(
          `Aviso enviado a ${enviados} ${enviados === 1 ? 'pasajero' : 'pasajeros'}.`
          + (fallidas.length
            ? ` No se pudo entregar a ${fallidas.length}; quedaron seleccionados para reintentar.`
            : ''),
        );
      }
      if (fallidas.length === 0) {
        setTextoAviso('');
        setSolicitudesSeleccionadasAviso([]);
        idLoteAvisoRef.current = null;
      } else if (enviados === 0) {
        setError(
          sinConversacion.length === seleccionadas.size
            ? 'No encontramos los chats privados de los pasajeros seleccionados. Actualizá la operación e intentá nuevamente.'
            : 'No pudimos enviar el aviso. Los pasajeros pendientes quedaron seleccionados para reintentar.',
        );
      }
    } catch (cause) {
      setError(errorLegible(cause, 'No se pudo enviar el aviso a los pasajeros.'));
    } finally {
      enviandoAvisoRef.current = false;
      setEnviandoAviso(false);
    }
  };

  const cargarCobros = useCallback(async () => {
    if (cargandoCobros) return;
    const lectura = ++lecturaCobrosRef.current;
    setCargandoCobros(true);
    setErrorCobros(null);
    const [libroCobros, estadosQr] = await Promise.allSettled([
      servicios.obtenerCobros(viaje.id),
      servicios.obtenerPagosQr(viaje.id),
    ]);
    if (lectura !== lecturaCobrosRef.current) return;

    const errores: string[] = [];
    if (libroCobros.status === 'fulfilled') {
      setCobros(Array.isArray(libroCobros.value.confirmaciones) ? libroCobros.value.confirmaciones : []);
      setCobrosCargados(true);
    } else {
      errores.push('el libro de cobros');
    }
    if (estadosQr.status === 'fulfilled') {
      setPagosQr(Array.isArray(estadosQr.value.pagos) ? estadosQr.value.pagos : []);
      setPagosQrCargados(true);
    } else {
      errores.push('los estados de QR');
    }
    setErrorCobros(errores.length
      ? 'No se pudieron consultar ' + errores.join(' ni ') + '. Actualizá la conciliación para reintentar.'
      : null);
    setCargandoCobros(false);
  }, [cargandoCobros, servicios, viaje.id]);

  const cargarDatos = useCallback(async () => {
    const lectura = ++lecturaRef.current;
    const lecturaCobros = ++lecturaCobrosRef.current;
    setCargando(true);
    setCargandoCobros(true);
    setError(null);
    setErrorCobros(null);
    const [reservas, listaParadas, estadoGps, libroCobros, estadosQr] = await Promise.allSettled([
      servicios.obtenerSolicitudes(viaje.id),
      servicios.obtenerParadas(viaje.id),
      servicios.obtenerSeguimiento(viaje.id),
      servicios.obtenerCobros(viaje.id),
      servicios.obtenerPagosQr(viaje.id),
    ]);
    if (lectura !== lecturaRef.current) return;

    const errores: string[] = [];
    if (reservas.status === 'fulfilled') setSolicitudes(reservas.value);
    else errores.push('reservas');
    if (listaParadas.status === 'fulfilled') {
      setParadas([...listaParadas.value].sort((a, b) => a.orden - b.orden));
    } else errores.push('paradas');
    if (estadoGps.status === 'fulfilled') setSeguimiento(estadoGps.value);
    else setSeguimiento(null);

    if (lecturaCobros === lecturaCobrosRef.current) {
      const erroresCobros: string[] = [];
      if (libroCobros.status === 'fulfilled') {
        setCobros(Array.isArray(libroCobros.value.confirmaciones) ? libroCobros.value.confirmaciones : []);
        setCobrosCargados(true);
      } else {
        erroresCobros.push('el libro de cobros');
      }
      if (estadosQr.status === 'fulfilled') {
        setPagosQr(Array.isArray(estadosQr.value.pagos) ? estadosQr.value.pagos : []);
        setPagosQrCargados(true);
      } else {
        erroresCobros.push('los estados de QR');
      }
      setErrorCobros(erroresCobros.length
        ? 'No se pudieron consultar ' + erroresCobros.join(' ni ') + '. Actualizá la conciliación para reintentar.'
        : null);
      setCargandoCobros(false);
    }

    setError(errores.length
      ? 'No se pudieron actualizar ' + errores.join(' y ') + '. Revisá la conexión e intentá nuevamente.'
      : null);
    setCargando(false);
  }, [servicios, viaje.id]);

  const cargarEnvios = useCallback(async (reiniciar = false) => {
    if (cargandoEnvios || (!reiniciar && enviosCargados && !cursorEnvios)) return;
    const cursor = reiniciar ? null : cursorEnvios;
    const lectura = ++lecturaEnviosRef.current;
    setCargandoEnvios(true);
    try {
      const pagina = await servicios.obtenerEnviosRecibidosPagina(cursor, 50);
      if (lectura !== lecturaEnviosRef.current) return;
      const deEsteViaje = pagina.paquetes.filter(paquete => paquete.viajeId === viaje.id);
      setEnvios(actuales => {
        const porId = new Map<string, PackageRequest>();
        (reiniciar ? [] : actuales).forEach(paquete => porId.set(paquete.id, paquete));
        deEsteViaje.forEach(paquete => porId.set(paquete.id, paquete));
        return Array.from(porId.values());
      });
      setCursorEnvios(pagina.siguienteCursor);
      setHayMasEnvios(Boolean(pagina.siguienteCursor));
      setEnviosCargados(true);
    } catch (cause) {
      if (lectura === lecturaEnviosRef.current) {
        setError(errorLegible(cause, 'No se pudieron cargar los envíos de este viaje.'));
      }
    } finally {
      if (lectura === lecturaEnviosRef.current) setCargandoEnvios(false);
    }
  }, [cargandoEnvios, cursorEnvios, enviosCargados, servicios, viaje.id]);

  useEffect(() => {
    if (!solicitudAbrirPasajeros || solicitudAbrirPasajeros === solicitudPasajerosProcesadaRef.current) return;
    solicitudPasajerosProcesadaRef.current = solicitudAbrirPasajeros;
    setPestaña('pasajeros');
  }, [solicitudAbrirPasajeros]);

  useEffect(() => {
    if (!expandido || !activaPantalla) return undefined;
    void cargarDatos();
    return () => {
      lecturaRef.current += 1;
      lecturaCobrosRef.current += 1;
      lecturaEnviosRef.current += 1;
    };
  }, [expandido, activaPantalla, cargarDatos]);

  useEffect(() => () => {
    lecturaRef.current += 1;
    lecturaCobrosRef.current += 1;
    lecturaEnviosRef.current += 1;
  }, []);

  const ejecutarAccion = useCallback(async (
    clave: string,
    operacion: () => Promise<void>,
  ) => {
    if (accionesRef.current.has(clave)) return;
    accionesRef.current.add(clave);
    setAcciones(actuales => ({ ...actuales, [clave]: true }));
    setError(null);
    setMensaje(null);
    try {
      await operacion();
    } catch (cause) {
      setError(errorLegible(cause, 'No se pudo completar la operación. Intentá nuevamente.'));
    } finally {
      accionesRef.current.delete(clave);
      setAcciones(actuales => ({ ...actuales, [clave]: false }));
    }
  }, []);

  const guardarPuntoEncuentro = (solicitud: SolicitudDto) => {
    const punto = (puntosEditados[solicitud.id] ?? solicitud.punto_encuentro ?? '').trim();
    if (!punto) {
      setError('Indicá un punto de encuentro antes de guardarlo.');
      return;
    }
    void ejecutarAccion('punto:' + solicitud.id, async () => {
      const resultado = await servicios.guardarPuntoEncuentro(solicitud.id, punto);
      const guardado = resultado.punto_encuentro || punto;
      setSolicitudes(actuales => actuales.map(item => item.id === solicitud.id
        ? { ...item, punto_encuentro: guardado }
        : item));
      setPuntosEditados(actuales => ({ ...actuales, [solicitud.id]: guardado }));
      setMensaje('Punto de encuentro actualizado.');
    });
  };

  const decidirSolicitud = (solicitudId: string, accion: 'aceptar' | 'rechazar') => {
    void ejecutarAccion('reserva:' + solicitudId, async () => {
      const resultado = await servicios.decidirSolicitud([solicitudId], accion);
      if (!resultado.resultados.some(item => item.ok)) {
        throw new Error('La solicitud no pudo procesarse. Puede haber cambiado de estado.');
      }
      await cargarDatos();
      setMensaje(accion === 'aceptar' ? 'Reserva confirmada.' : 'Solicitud rechazada.');
    });
  };

  const actualizarParada = (parada: ParadaViajeDto) => {
    if (etapa === 'finalizado' || etapa === 'cancelado') return;
    void ejecutarAccion('parada:' + parada.id, async () => {
      const actualizado = await servicios.actualizarParada(viaje.id, parada.id);
      setParadas(actuales => actuales.map(item => item.id === actualizado.id ? actualizado : item));
      setMensaje('Parada marcada como completada.');
    });
  };

  const agregarParada = () => {
    const nombre = nuevaParada.trim();
    if (!nombre || etapa === 'finalizado' || etapa === 'cancelado') return;
    void ejecutarAccion('parada:nueva', async () => {
      const creada = await servicios.agregarParada(viaje.id, nombre);
      setParadas(actuales => [...actuales, creada].sort((a, b) => a.orden - b.orden));
      setNuevaParada('');
      setMensaje('Parada agregada al recorrido.');
    });
  };

  const actualizarEnvio = (paquete: PackageRequest, estado: 'aceptado' | 'entregado') => {
    void ejecutarAccion('envio:' + paquete.id, async () => {
      const actualizado = await servicios.actualizarEnvio(paquete.id, estado);
      setEnvios(actuales => actuales.map(item => item.id === actualizado.id ? actualizado : item));
      setMensaje(estado === 'aceptado'
        ? 'Envío aceptado. Ya podés coordinar el traslado.'
        : 'Envío marcado como entregado.');
    });
  };

  const cambiarPestaña = (id: PestañaOperacion) => {
    setPestaña(id);
    // Abrir la pestaña solo consulta la primera página. La paginación posterior
    // queda reservada al botón explícito «Cargar más envíos».
    if (id === 'envios' && Boolean(viaje.acepta_paquetes) && !enviosCargados) {
      void cargarEnvios();
    }
    if (id === 'cobros') void cargarCobros();
    if (id !== 'resumen') setMensaje(null);
  };

  const estadoVisual: EstadoChip = etapa === 'programado'
    ? 'programado'
    : etapa === 'listo_para_salir'
      ? 'listo_para_salir'
      : etapa === 'en_curso'
        ? 'en_curso'
        : etapa === 'finalizado'
          ? 'finalizado'
          : 'cancelado';
  const salidaTexto = formatearFechaHoraRuta(viaje.fecha_salida || viaje.fecha_salida_local || '');
  const operacionesCerradas = etapa === 'finalizado' || etapa === 'cancelado';
  const etiquetaAccionOperativa = etapa === 'finalizado'
    ? 'Ver resumen'
    : etapa === 'en_curso'
      ? 'Abrir seguimiento'
      : etapa === 'listo_para_salir'
        ? 'Iniciar viaje'
        : etapa === 'cancelado'
          ? 'Viaje cancelado'
          : 'Preparar salida';

  return (
    <View style={styles.contenedor}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={expandido ? 'Cerrar centro de operaciones del viaje' : 'Abrir centro de operaciones del viaje'}
        accessibilityState={{ expanded: expandido }}
        onPress={() => setExpandido(actual => !actual)}
        style={styles.encabezado}
      >
        <View style={styles.encabezadoIcono}>
          <Icono nombre="layers" tamano={19} color={colors.primaryDark} />
        </View>
        <View style={styles.encabezadoTextos}>
          <Text style={styles.encabezadoTitulo}>Centro de operaciones</Text>
          <Text style={styles.encabezadoSubtitulo}>
            {cargando
              ? 'Actualizando datos del recorrido…'
              : 'Gestioná pasajeros, cobros y recorrido.'}
          </Text>
        </View>
        <ChipEstado estado={estadoVisual} etiqueta={etiquetaEtapa(etapa)} compacto />
        <View style={styles.flecha}>
          <Icono nombre={expandido ? 'chevron-up' : 'chevron-down'} tamano={18} color={colors.textMuted} />
        </View>
      </Pressable>

      {expandido ? (
        <View style={styles.contenido}>
          {error ? (
            <View style={styles.avisoError}>
              <Text style={styles.avisoErrorTexto}>{error}</Text>
              <BotonAccion
                label="Reintentar"
                variante="texto"
                onPress={() => {
                  void cargarDatos();
                  if (pestaña === 'envios' && Boolean(viaje.acepta_paquetes)) void cargarEnvios();
                }}
                style={styles.avisoAccion}
                labelStyle={styles.avisoAccionTexto}
              />
            </View>
          ) : null}
          {mensaje ? (
            <View style={styles.aviso}>
              <Text style={styles.avisoTexto}>{mensaje}</Text>
            </View>
          ) : null}

          <ScrollView
            horizontal
            style={styles.pestañasScroll}
            showsHorizontalScrollIndicator={false}
            accessibilityRole="tablist"
            accessibilityLabel="Secciones del centro de operaciones"
            contentContainerStyle={styles.pestañas}
          >
            {pestañas.map(opcion => {
              const seleccionada = pestaña === opcion.id;
              return (
                <Pressable
                  key={opcion.id}
                  accessibilityRole="tab"
                  accessibilityLabel={opcion.id === 'pasajeros' && resumen.reservasPendientes > 0
                    ? `${opcion.titulo}, ${resumen.reservasPendientes} solicitudes pendientes`
                    : opcion.id === 'envios' && resumen.enviosPendientes > 0
                      ? `${opcion.titulo}, ${resumen.enviosPendientes} envíos pendientes`
                      : opcion.titulo}
                  accessibilityHint={`Muestra la sección ${opcion.titulo.toLowerCase()} del centro de operaciones.`}
                  accessibilityState={{ selected: seleccionada }}
                  onPress={() => cambiarPestaña(opcion.id)}
                  style={({ pressed }) => [
                    styles.pestaña,
                    seleccionada && styles.pestañaActiva,
                    pressed && styles.pestañaPresionada,
                  ]}
                >
                  <Icono nombre={opcion.icono} tamano={14} color={seleccionada ? colors.primaryDark : colors.textMuted} />
                  <Text style={[styles.pestañaTexto, seleccionada && styles.pestañaTextoActiva]}>
                    {opcion.titulo}
                  </Text>
                  {((opcion.id === 'pasajeros' && resumen.reservasPendientes > 0)
                    || (opcion.id === 'envios' && resumen.enviosPendientes > 0)) ? (
                    <View style={[styles.pestañaContador, seleccionada && styles.pestañaContadorActivo]}>
                      <Text style={[styles.pestañaContadorTexto, seleccionada && styles.pestañaContadorTextoActivo]}>
                        {Math.min(99, opcion.id === 'pasajeros' ? resumen.reservasPendientes : resumen.enviosPendientes)}
                        {(opcion.id === 'pasajeros' ? resumen.reservasPendientes : resumen.enviosPendientes) > 99 ? '+' : ''}
                      </Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>

          {cargando ? (
            <View
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel="Sincronizando la operación del viaje"
              accessibilityState={{ busy: true }}
              accessibilityLiveRegion="polite"
              style={styles.carga}
            >
              <ActivityIndicator color={colors.primaryAction} />
              <Text style={styles.cargaTexto} importantForAccessibility="no">Sincronizando la operación del viaje…</Text>
            </View>
          ) : null}

          {!cargando && pestaña === 'resumen' ? (
            <View style={styles.seccion}>
              <Text style={styles.seccionTitulo}>Estado operativo</Text>
              <Text style={styles.seccionAyuda}>
                {etapa === 'programado'
                  ? 'La salida está programada. Desde este panel tenés una vista general de reservas, pasajeros y envíos.'
                  : etapa === 'listo_para_salir'
                    ? 'Llegó la hora prevista de salida y el viaje está listo para comenzar.'
                    : etapa === 'en_curso'
                      ? 'El viaje está en marcha y el seguimiento permite compartir la ubicación con los pasajeros.'
                      : etapa === 'finalizado'
                        ? 'El recorrido finalizó. Los datos de cobros y entregas quedan disponibles para consulta.'
                        : 'El viaje fue cancelado. La información queda disponible para consulta.'}
              </Text>
              <View style={styles.resumenGrid}>
                <View style={styles.resumenItem}>
                  <View style={styles.resumenEtiquetaFila}>
                    <Icono nombre="clipboard" tamano={14} color={colors.textMuted} />
                    <Text style={styles.resumenEtiqueta}>Solicitudes</Text>
                  </View>
                  <Text style={styles.resumenValor}>{resumen.reservasPendientes}</Text>
                </View>
                <View style={styles.resumenItem}>
                  <View style={styles.resumenEtiquetaFila}>
                    <Icono nombre="users" tamano={14} color={colors.textMuted} />
                    <Text style={styles.resumenEtiqueta}>Pasajeros</Text>
                  </View>
                  <Text style={styles.resumenValor}>{resumen.pasajerosConfirmados}</Text>
                </View>
                <View style={styles.resumenItem}>
                  <View style={styles.resumenEtiquetaFila}>
                    <Icono nombre="layout" tamano={14} color={colors.textMuted} />
                    <Text style={styles.resumenEtiqueta}>Lugares libres</Text>
                  </View>
                  <Text style={styles.resumenValor}>{Math.max(0, Number(viaje.asientos_disponibles) || 0)}</Text>
                </View>
                {cobrosCargados ? (
                  <View style={styles.resumenItem}>
                    <View style={styles.resumenEtiquetaFila}>
                      <Icono nombre="credit-card" tamano={14} color={colors.textMuted} />
                      <Text style={styles.resumenEtiqueta}>Cobrado</Text>
                    </View>
                    <Text style={styles.resumenValorCompacto} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                      {formatearPrecio(totalCobrado, viaje.moneda_codigo ?? 'ARS', viaje.moneda_decimales ?? 2)}
                    </Text>
                  </View>
                ) : null}
                {viaje.acepta_paquetes && enviosCargados ? (
                  <View style={styles.resumenItem}>
                    <View style={styles.resumenEtiquetaFila}>
                      <Icono nombre="package" tamano={14} color={colors.textMuted} />
                      <Text style={styles.resumenEtiqueta}>Envíos activos</Text>
                    </View>
                    <Text style={styles.resumenValor}>{resumen.enviosActivos}</Text>
                  </View>
                ) : null}
              </View>
              <View style={styles.fila}>
                <View style={styles.datoFila}>
                  <Text style={styles.datoEtiqueta}>Salida prevista</Text>
                  <Text style={styles.datoValor}>{salidaTexto}</Text>
                </View>
                <View style={styles.datoFila}>
                  <Text style={styles.datoEtiqueta}>Ruta</Text>
                  <Text style={styles.datoValor} numberOfLines={1}>{localidadVisible(viaje.origen)} → {localidadVisible(viaje.destino)}</Text>
                </View>
                <View style={styles.datoFila}>
                  <Text style={styles.datoEtiqueta}>Estado de publicación</Text>
                  <Text style={styles.datoValor}>
                    {viaje.estado === 'completo'
                      ? 'Sin lugares disponibles'
                      : viaje.estado === 'publicado'
                        ? 'Publicado'
                        : etiquetaEtapa(etapa)}
                  </Text>
                </View>
              </View>
              <View style={styles.accionesResumen}>
                <BotonAccion
                  label="Asientos"
                  variante="contorno"
                  onPress={() => onAdministrarAsientos(viaje)}
                  leadingIcon={<Icono nombre="grid" tamano={14} color={colors.primaryDark} />}
                  style={styles.accion}
                  labelStyle={styles.accionTexto}
                  disabled={operacionesCerradas}
                />
                {!operacionesCerradas && solicitudesAceptadas.length === 0 ? (
                  <BotonAccion
                    label="Cancelar viaje"
                    variante="peligro"
                    onPress={() => onCancelarViaje(viaje)}
                    leadingIcon={<Icono nombre="x-circle" tamano={14} color={colors.danger} />}
                    style={styles.accion}
                    labelStyle={styles.accionTexto}
                  />
                ) : !operacionesCerradas && solicitudesAceptadas.length > 0 ? (
                  <BotonAccion
                    label="Finalizar viaje"
                    variante="principal"
                    onPress={() => onAbrirSeguimiento(viaje.id, true)}
                    leadingIcon={<Icono nombre="check-circle" tamano={14} color={colors.onPrimary} />}
                    style={styles.accion}
                    labelStyle={styles.accionTexto}
                  />
                ) : null}
              </View>
            </View>
          ) : null}

          {!cargando && pestaña === 'pasajeros' ? (
            <View style={styles.seccion}>
              <Text style={styles.seccionTitulo}>Reservas y pasajeros</Text>
              <Text style={styles.seccionAyuda}>Solicitudes y reservas confirmadas de este recorrido, junto con sus puntos de encuentro.</Text>
              {solicitudesAvisables.length ? (
                <View style={styles.avisoMasivo}>
                  <View style={styles.avisoMasivoCabecera}>
                    <View style={styles.avisoMasivoIcono}>
                      <Icono nombre="send" tamano={17} color={colors.primaryDark} />
                    </View>
                    <View style={styles.avisoMasivoTitulos}>
                      <Text style={styles.avisoMasivoTitulo}>Avisar a varios pasajeros</Text>
                      <Text style={styles.avisoMasivoAyuda}>
                        Podés incluir solicitudes pendientes y confirmadas. El mensaje llegará por separado al chat privado de cada persona.
                      </Text>
                    </View>
                  </View>
                  <View style={styles.avisoMasivoAcciones}>
                    <Text style={styles.avisoMasivoSeleccionados}>
                      {cantidadSeleccionadasAviso} de {solicitudesAvisables.length} seleccionados
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      onPress={alternarTodasLasSolicitudesAviso}
                      disabled={enviandoAviso}
                      style={styles.avisoMasivoSeleccionar}
                    >
                      <Text style={styles.avisoMasivoSeleccionarTexto}>
                        {todasLasSolicitudesAvisablesSeleccionadas ? 'Quitar todos' : 'Seleccionar todos'}
                      </Text>
                    </Pressable>
                  </View>
                  <TextInput
                    value={textoAviso}
                    onChangeText={valor => {
                      setTextoAviso(valor);
                      idLoteAvisoRef.current = null;
                      setResultadoAviso(null);
                    }}
                    placeholder="Ej. Salimos a las 08:00. Nos encontramos en la terminal."
                    placeholderTextColor={colors.textMuted}
                    multiline
                    maxLength={1000}
                    editable={!enviandoAviso}
                    textAlignVertical="top"
                    accessibilityLabel="Mensaje para varios pasajeros"
                    style={[styles.campo, styles.avisoMasivoCampo]}
                  />
                  <BotonAccion
                    label={enviandoAviso
                      ? `Enviando a ${cantidadSeleccionadasAviso}…`
                      : cantidadSeleccionadasAviso === 0
                        ? 'Seleccioná pasajeros'
                        : `Enviar a ${cantidadSeleccionadasAviso} ${cantidadSeleccionadasAviso === 1 ? 'pasajero' : 'pasajeros'}`}
                    variante="principal"
                    disabled={enviandoAviso || !textoAviso.trim() || cantidadSeleccionadasAviso === 0}
                    cargando={enviandoAviso}
                    onPress={() => { void enviarAvisoPasajeros(); }}
                    leadingIcon={<Icono nombre="send" tamano={15} color={colors.onPrimary} />}
                    style={styles.avisoMasivoBoton}
                    labelStyle={styles.avisoMasivoBotonTexto}
                  />
                  {resultadoAviso ? (
                    <Text accessibilityLiveRegion="polite" style={styles.avisoMasivoResultado}>
                      {resultadoAviso}
                    </Text>
                  ) : null}
                </View>
              ) : null}
              {solicitudes.length ? solicitudes.map(solicitud => {
                const nombres = nombresSolicitud(solicitud);
                const pendiente = solicitud.estado === 'pendiente';
                const aceptada = solicitud.estado === 'aceptada';
                const clave = 'reserva:' + solicitud.id;
                const punto = puntosEditados[solicitud.id] ?? solicitud.punto_encuentro ?? '';
                return (
                  <View key={solicitud.id} style={styles.fila}>
                    <View style={styles.filaCabecera}>
                      <Text style={styles.filaTitulo}>{solicitud.pasajero_nombre || nombres[0]}</Text>
                      {(aceptada || pendiente) ? (
                        <Pressable
                          accessibilityRole="checkbox"
                          accessibilityLabel={`Incluir a ${solicitud.pasajero_nombre || nombres[0]} en el aviso para varios pasajeros`}
                          accessibilityState={{ checked: solicitudesSeleccionadasAvisoSet.has(solicitud.id) }}
                          onPress={() => alternarSeleccionAviso(solicitud.id)}
                          disabled={enviandoAviso}
                          style={styles.avisoMasivoCheck}
                        >
                          <Icono
                            nombre={solicitudesSeleccionadasAvisoSet.has(solicitud.id) ? 'check-circle' : 'circle'}
                            tamano={19}
                            color={solicitudesSeleccionadasAvisoSet.has(solicitud.id) ? colors.primaryAction : colors.textMuted}
                          />
                        </Pressable>
                      ) : null}
                      <View style={[
                        styles.etiquetaEstado,
                        aceptada && styles.etiquetaAceptada,
                        pendiente && styles.etiquetaPendiente,
                        solicitud.estado === 'rechazada' && styles.etiquetaRechazada,
                      ]}>
                        <Text style={[
                          styles.etiquetaEstadoTexto,
                          aceptada && styles.etiquetaAceptadaTexto,
                          pendiente && styles.etiquetaPendienteTexto,
                          solicitud.estado === 'rechazada' && styles.etiquetaRechazadaTexto,
                        ]}>{textoEstadoReserva(solicitud.estado)}</Text>
                      </View>
                    </View>
                    <Text style={styles.filaDetalle}>
                      {solicitud.cantidad_asientos} {solicitud.cantidad_asientos === 1 ? 'lugar' : 'lugares'}
                      {' · '}{metodoPagoLegible(solicitud.metodo_pago)}
                    </Text>
                    {nombres.map((nombre, indice) => (
                      <Text key={solicitud.id + ':persona:' + indice} style={styles.pasajeroNombre}>
                        {indice + 1}. {nombre}
                      </Text>
                    ))}
                    {aceptada ? (
                      <View style={styles.seccion}>
                        <View style={styles.separador} />
                        <Text style={styles.campoEtiqueta}>Punto de encuentro</Text>
                        <View style={styles.campoFila}>
                          <TextInput
                            value={punto}
                            onChangeText={valor => setPuntosEditados(actuales => ({ ...actuales, [solicitud.id]: valor }))}
                            placeholder="Ej. Terminal de ómnibus"
                            placeholderTextColor={colors.textMuted}
                            editable={!operacionesCerradas}
                            maxLength={180}
                            style={[styles.campo, styles.campoExpandido]}
                          />
                          <BotonAccion
                            label="Guardar"
                            variante="secundario"
                            disabled={!punto.trim() || punto.trim() === (solicitud.punto_encuentro ?? '').trim() || operacionesCerradas}
                            cargando={Boolean(acciones['punto:' + solicitud.id])}
                            onPress={() => guardarPuntoEncuentro(solicitud)}
                            style={styles.accionPequena}
                            labelStyle={styles.accionPequenaTexto}
                          />
                        </View>
                        {solicitud.punto_encuentro ? (
                          <Text style={styles.filaDetalle}>Punto guardado: {solicitud.punto_encuentro}</Text>
                        ) : null}
                      </View>
                    ) : null}
                    {pendiente && !operacionesCerradas ? (
                      <View style={styles.accionesFila}>
                        <BotonAccion
                          label="Aceptar"
                          variante="principal"
                          cargando={Boolean(acciones[clave])}
                          onPress={() => decidirSolicitud(solicitud.id, 'aceptar')}
                          style={styles.accion}
                          labelStyle={styles.accionTexto}
                        />
                        <BotonAccion
                          label="Rechazar"
                          variante="peligro"
                          disabled={Boolean(acciones[clave])}
                          onPress={() => decidirSolicitud(solicitud.id, 'rechazar')}
                          style={styles.accion}
                          labelStyle={styles.accionTexto}
                        />
                      </View>
                    ) : null}
                  </View>
                );
              }) : (
                <View style={styles.vacio}>
                  <Icono nombre="users" tamano={20} color={colors.textMuted} />
                  <Text style={styles.vacioTitulo}>Todavía no hay solicitudes</Text>
                  <Text style={styles.vacioTexto}>Cuando alguien reserve este viaje, sus datos y estado aparecerán acá.</Text>
                </View>
              )}
            </View>
          ) : null}

          <PanelCobrosCentroOperaciones
            visible={!cargando && pestaña === 'cobros'}
            viaje={viaje}
            etapa={etapa}
            onAbrirSeguimiento={onAbrirSeguimiento}
            cobrosCargados={cobrosCargados}
            cobrosConfirmados={cobrosConfirmados}
            cobrosEnOtrasMonedas={cobrosEnOtrasMonedas}
            monedaViaje={monedaViaje}
            cobrosPorSolicitud={cobrosPorSolicitud}
            pagosQrPorAsiento={pagosQrPorAsiento}
            pagosQrCargados={pagosQrCargados}
            solicitudesAceptadas={solicitudesAceptadas}
            resumen={resumen}
            totalCobrado={totalCobrado}
            totalComprometido={totalComprometido}
            totalPendiente={totalPendiente}
            cargandoCobros={cargandoCobros}
            errorCobros={errorCobros}
            onReintentar={cargarCobros}
          />


          <PanelParadasCentroOperaciones
            visible={!cargando && pestaña === 'paradas'}
            paradas={paradas}
            operacionesCerradas={operacionesCerradas}
            acciones={acciones}
            nuevaParada={nuevaParada}
            onCambiarNuevaParada={setNuevaParada}
            onActualizarParada={actualizarParada}
            onAgregarParada={agregarParada}
          />


          <PanelEnviosCentroOperaciones
            visible={!cargando && pestaña === 'envios'}
            viaje={viaje}
            envios={envios}
            cargandoEnvios={cargandoEnvios}
            hayMasEnvios={hayMasEnvios}
            acciones={acciones}
            onActualizarEnvio={actualizarEnvio}
            onCargarMas={cargarEnvios}
          />


          <PanelUbicacionCentroOperaciones
            visible={!cargando && pestaña === 'gps'}
            viaje={viaje}
            etapa={etapa}
            seguimiento={seguimiento}
            etiquetaAccionOperativa={etiquetaAccionOperativa}
            onAbrirSeguimiento={onAbrirSeguimiento}
          />


          {pestaña === 'resumen' && !cargando ? (
            <View style={styles.pie}>
              <BotonAccion
                label={etiquetaAccionOperativa}
                variante="principal"
                disabled={etapa === 'cancelado'}
                onPress={() => onAbrirSeguimiento(viaje.id)}
                leadingIcon={<Icono nombre="navigation" tamano={16} color={colors.onPrimary} />}
                style={styles.pieBoton}
                labelStyle={styles.pieTexto}
              />
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
