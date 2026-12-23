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
import {
  calcularTotalCobrado,
  calcularTotalComprometido,
  prepararDestinatariosAvisoMasivo,
  resolverEtapaOperativa,
  resumirCentroOperaciones,
  resumirCobrosPorMoneda,
  indexarPagosQrPorAsiento,
  textoEstadoPagoQr,
  type EtapaOperativaViaje,
} from '../utils/CentroOperacionesViaje.utils';

type PestañaOperacion = 'resumen' | 'pasajeros' | 'cobros' | 'paradas' | 'envios' | 'gps';

interface Props {
  viaje: ViajeDto;
  onAbrirSeguimiento: (viajeId: string, permitirFinalizarSinSeguimiento?: boolean) => void;
  onAdministrarAsientos: (viaje: ViajeDto) => void;
  onCancelarViaje: (viaje: ViajeDto) => void;
  activaPantalla?: boolean;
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

function etiquetaEtapa(etapa: EtapaOperativaViaje): string {
  if (etapa === 'programado') return 'Programado';
  if (etapa === 'listo_para_salir') return 'Listo para salir';
  if (etapa === 'en_curso') return 'En curso';
  if (etapa === 'finalizado') return 'Finalizado';
  return 'Cancelado';
}

function textoEstadoReserva(estado: string): string {
  if (estado === 'aceptada') return 'Confirmada';
  if (estado === 'rechazada') return 'Rechazada';
  if (estado === 'cancelada') return 'Cancelada';
  return 'Pendiente';
}

function metodoPagoLegible(metodo?: string | null): string {
  if (metodo === 'mercadopago') return 'Mercado Pago';
  if (metodo === 'transferencia') return 'Transferencia';
  if (metodo === 'efectivo') return 'Efectivo';
  return 'A coordinar';
}

function textoEstadoEnvio(paquete: PackageRequest): string {
  if (paquete.estado === 'pendiente_pago') return 'Seña pendiente';
  if (paquete.estado === 'pendiente') {
    return paquete.estadoPagoSena === 'pendiente_verificacion'
      ? 'Seña en verificación'
      : paquete.estadoPagoSena === 'pagada'
        ? 'Listo para aceptar'
        : 'Esperando seña';
  }
  if (paquete.estado === 'aceptado') return 'En traslado';
  if (paquete.estado === 'entregado') return 'Entregado';
  return 'Cancelado';
}

function nombresSolicitud(solicitud: SolicitudDto): string[] {
  const nombres = (solicitud.pasajeros ?? [])
    .map(pasajero => pasajero.nombre_completo?.trim()
      || [pasajero.nombre, pasajero.apellido].filter(Boolean).join(' ').trim())
    .filter(Boolean);
  return nombres.length ? nombres : [solicitud.pasajero_nombre?.trim() || 'Pasajero'];
}

function errorLegible(error: unknown, alternativa: string): string {
  return error instanceof Error && error.message.trim()
    ? error.message
    : alternativa;
}

export function CentroOperacionesViaje({
  viaje,
  onAbrirSeguimiento,
  onAdministrarAsientos,
  onCancelarViaje,
  activaPantalla = true,
}: Props) {
  const servicios = useServiciosCentroOperaciones();
  // Este panel solo se monta cuando el conductor expande la fila del viaje.
  // Abrirlo directamente evita un segundo toque para llegar a reservas y pasajeros.
  const [expandido, setExpandido] = useState(true);
  const [pestaña, setPestaña] = useState<PestañaOperacion>('resumen');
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

          {!cargando && pestaña === 'cobros' ? (
            <View style={styles.seccion}>
              <Text style={styles.seccionTitulo}>Conciliación de cobros</Text>
              <Text style={styles.seccionAyuda}>
                Las transferencias y el efectivo se registran manualmente cuando verificás el ingreso. Los QR dinámicos conectados a Mercado Pago se concilian con el proveedor antes de marcarse como acreditados; un link o QR estático no confirma un pago por sí solo.
              </Text>
              {cobrosCargados ? (
                <View style={styles.resumenGrid}>
                  <View style={styles.resumenItem}>
                    <Text style={styles.resumenEtiqueta}>Acordado</Text>
                    <Text style={styles.datoValor}>
                      {formatearPrecio(totalComprometido, viaje.moneda_codigo ?? 'ARS', viaje.moneda_decimales ?? 2)}
                    </Text>
                  </View>
                  <View style={styles.resumenItem}>
                    <Text style={styles.resumenEtiqueta}>Confirmado</Text>
                    <Text style={[styles.datoValor, { color: colors.success }]}>
                      {formatearPrecio(totalCobrado, viaje.moneda_codigo ?? 'ARS', viaje.moneda_decimales ?? 2)}
                    </Text>
                  </View>
                  <View style={styles.resumenItem}>
                    <Text style={styles.resumenEtiqueta}>Pendiente</Text>
                    <Text style={[styles.datoValor, { color: totalPendiente > 0 ? colors.warning : colors.success }]}>
                      {formatearPrecio(totalPendiente, viaje.moneda_codigo ?? 'ARS', viaje.moneda_decimales ?? 2)}
                    </Text>
                  </View>
                </View>
              ) : null}
              {cobrosEnOtrasMonedas.length > 0 ? (
                <View
                  accessible
                  accessibilityRole="text"
                  accessibilityLabel={[
                    'Hay cobros acreditados en monedas distintas a ' + monedaViaje + '.',
                    ...cobrosEnOtrasMonedas.map(grupo =>
                      formatearPrecio(grupo.total, grupo.moneda_codigo, grupo.moneda_decimales)
                        + ', ' + grupo.cantidad + (grupo.cantidad === 1 ? ' asiento' : ' asientos'),
                    ),
                    'Estos importes no se convierten ni se descuentan del saldo del viaje.',
                  ].join(' ')}
                  style={styles.aviso}
                >
                  <Text style={styles.avisoTexto}>
                    Hay cobros acreditados en otras monedas. Se muestran por separado y no se convierten ni se descuentan del saldo en {monedaViaje}.
                  </Text>
                  {cobrosEnOtrasMonedas.map(grupo => (
                    <Text key={grupo.moneda_codigo} style={styles.avisoTexto}>
                      {grupo.moneda_codigo}: {formatearPrecio(
                        grupo.total,
                        grupo.moneda_codigo,
                        grupo.moneda_decimales,
                      )} · {grupo.cantidad} {grupo.cantidad === 1 ? 'asiento' : 'asientos'}
                    </Text>
                  ))}
                </View>
              ) : null}
              <View style={styles.datoFila}>
                <Text style={styles.datoEtiqueta}>Asientos con cobro confirmado</Text>
                <Text style={styles.datoValor}>
                  {cobrosCargados ? `${cobrosConfirmados.length} de ${resumen.pasajerosConfirmados}` : 'Sin consultar'}
                </Text>
              </View>
              {cargandoCobros ? (
                <View
                  accessible
                  accessibilityRole="progressbar"
                  accessibilityLabel="Consultando confirmaciones de cobro"
                  accessibilityState={{ busy: true }}
                  accessibilityLiveRegion="polite"
                  style={styles.carga}
                >
                  <ActivityIndicator color={colors.primaryAction} />
                  <Text style={styles.cargaTexto} importantForAccessibility="no">Consultando confirmaciones de cobro…</Text>
                </View>
              ) : null}
              {errorCobros ? (
                <View style={styles.avisoError}>
                  <Text style={styles.avisoErrorTexto}>{errorCobros}</Text>
                  <BotonAccion
                    label="Reintentar consulta"
                    variante="texto"
                    onPress={() => { void cargarCobros(); }}
                    style={styles.avisoAccion}
                    labelStyle={styles.avisoAccionTexto}
                  />
                </View>
              ) : null}
              {solicitudesAceptadas.length ? solicitudesAceptadas.map(solicitud => {
                const pagosSolicitud = cobrosPorSolicitud.get(solicitud.id) ?? [];
                const cantidadPlazas = Math.max(0, Math.floor(Number(solicitud.cantidad_asientos) || 0));
                const nombres = nombresSolicitud(solicitud);
                return (
                  <View key={solicitud.id} style={styles.fila}>
                    <Text style={styles.filaTitulo}>{solicitud.pasajero_nombre || nombres[0]}</Text>
                    <View style={styles.datoFila}>
                      <Text style={styles.datoEtiqueta}>Método informado</Text>
                      <Text style={styles.datoValor}>{metodoPagoLegible(solicitud.metodo_pago)}</Text>
                    </View>
                    <View style={styles.datoFila}>
                      <Text style={styles.datoEtiqueta}>Importe acordado</Text>
                      <Text style={styles.datoValor}>
                        {formatearPrecio(
                          Math.max(0, Number(solicitud.cantidad_asientos) || 0)
                            * Math.max(0, Number(solicitud.precio_por_asiento ?? viaje.precio_por_asiento) || 0),
                          viaje.moneda_codigo ?? 'ARS',
                          viaje.moneda_decimales ?? 2,
                        )}
                      </Text>
                    </View>
                    {Array.from({ length: cantidadPlazas }, (_, indice) => {
                      const numeroAsiento = indice + 1;
                      const pago = pagosSolicitud.find(item => item.asiento_numero === numeroAsiento);
                      const pagoQr = pagosQrPorAsiento.get(`${solicitud.id}:${numeroAsiento}`);
                      const persona = solicitud.pasajeros?.[indice];
                      const nombre = persona?.nombre_completo?.trim()
                        || [persona?.nombre, persona?.apellido].filter(Boolean).join(' ').trim()
                        || nombres[indice]
                        || (indice === 0 ? solicitud.pasajero_nombre || 'Pasajero' : `Acompañante ${numeroAsiento}`);
                      const confirmadoEn = pago ? new Date(pago.confirmado_en) : null;
                      const fechaConfirmacion = confirmadoEn && Number.isFinite(confirmadoEn.getTime())
                        ? formatearFechaHoraRuta(confirmadoEn)
                        : 'Fecha no disponible';
                      return (
                        <View key={solicitud.id + ':cobro:' + numeroAsiento} style={styles.datoFila}>
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={styles.filaDetalle}>Asiento {numeroAsiento} · {nombre}</Text>
                            <Text style={styles.filaDetalle}>
                              {pago?.estado_pago === 'reintegrado'
                                ? `Reintegrado · ${fechaConfirmacion}`
                                : pago?.estado_pago === 'pagado'
                                  ? `Acreditado · ${fechaConfirmacion}`
                                  : pago?.estado_pago === 'pendiente'
                                    ? `Pendiente de confirmación · ${fechaConfirmacion}`
                                    : pago
                                      ? 'Registro sin confirmar'
                                      : pagoQr
                                        ? textoEstadoPagoQr(pagoQr)
                                        : cobrosCargados && pagosQrCargados
                                          ? 'Pendiente de confirmación'
                                          : 'Estado sin consultar'}
                            </Text>
                          </View>
                          <Text style={[styles.datoValor, pago?.estado_pago === 'pagado' ? { color: colors.success } : { color: colors.textMuted }]}>
                            {pago
                              ? formatearPrecio(pago.importe, pago.moneda_codigo, pago.moneda_decimales)
                              : '—'}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                );
              }) : (
                <View style={styles.vacio}>
                  <Icono nombre="credit-card" tamano={20} color={colors.textMuted} />
                  <Text style={styles.vacioTitulo}>Todavía no hay reservas aceptadas</Text>
                  <Text style={styles.vacioTexto}>Los asientos aparecerán cuando confirmes solicitudes.</Text>
                </View>
              )}
              <BotonAccion
                label="Actualizar conciliación"
                variante="contorno"
                cargando={cargandoCobros}
                disabled={cargandoCobros}
                onPress={() => { void cargarCobros(); }}
                leadingIcon={<Icono nombre="refresh-cw" tamano={15} color={colors.primaryDark} />}
                style={styles.pieBoton}
                labelStyle={styles.pieTexto}
              />
              <BotonAccion
                label="Ir al seguimiento para cobrar"
                variante="principal"
                disabled={!solicitudesAceptadas.length || etapa === 'cancelado'}
                onPress={() => onAbrirSeguimiento(viaje.id)}
                leadingIcon={<Icono nombre="grid" tamano={16} color={colors.onPrimary} />}
                style={styles.pieBoton}
                labelStyle={styles.pieTexto}
              />
            </View>
          ) : null}

          {!cargando && pestaña === 'paradas' ? (
            <View style={styles.seccion}>
              <Text style={styles.seccionTitulo}>Puntos de paso del recorrido</Text>
              <Text style={styles.seccionAyuda}>Las paradas adicionales organizan el recorrido y se sincronizan con el seguimiento.</Text>
              {paradas.length ? paradas.map(parada => (
                <View key={parada.id} style={styles.fila}>
                  <View style={styles.filaCabecera}>
                    <Text style={styles.filaTitulo}>{parada.orden}. {parada.nombre}</Text>
                    <View style={[styles.etiquetaEstado, parada.estado === 'completada' && styles.etiquetaAceptada]}>
                      <Text style={[styles.etiquetaEstadoTexto, parada.estado === 'completada' && styles.etiquetaAceptadaTexto]}>
                        {parada.estado === 'completada' ? 'Completada' : 'Pendiente'}
                      </Text>
                    </View>
                  </View>
                  {parada.estado === 'pendiente' ? (
                    <BotonAccion
                      label="Marcar como completada"
                      variante="secundario"
                      disabled={operacionesCerradas}
                      cargando={Boolean(acciones['parada:' + parada.id])}
                      onPress={() => actualizarParada(parada)}
                      style={styles.accionPequena}
                      labelStyle={styles.accionPequenaTexto}
                    />
                  ) : null}
                </View>
              )) : (
                <View style={styles.vacio}>
                  <Icono nombre="map-pin" tamano={20} color={colors.textMuted} />
                  <Text style={styles.vacioTitulo}>Sin paradas adicionales</Text>
                  <Text style={styles.vacioTexto}>Podés agregar puntos de paso para organizar mejor el recorrido.</Text>
                </View>
              )}
              {!operacionesCerradas ? (
                <View style={styles.seccion}>
                  <Text style={styles.campoEtiqueta}>Agregar parada</Text>
                  <View style={styles.campoFila}>
                    <TextInput
                      value={nuevaParada}
                      onChangeText={setNuevaParada}
                      placeholder="Nombre o referencia del lugar"
                      placeholderTextColor={colors.textMuted}
                      maxLength={120}
                      style={[styles.campo, styles.campoExpandido]}
                    />
                    <BotonAccion
                      label="Agregar"
                      variante="principal"
                      disabled={!nuevaParada.trim()}
                      cargando={Boolean(acciones['parada:nueva'])}
                      onPress={agregarParada}
                      style={styles.accionPequena}
                      labelStyle={styles.accionPequenaTexto}
                    />
                  </View>
                </View>
              ) : null}
            </View>
          ) : null}

          {!cargando && pestaña === 'envios' ? (
            <View style={styles.seccion}>
              <Text style={styles.seccionTitulo}>Envíos asociados</Text>
              <Text style={styles.seccionAyuda}>Los paquetes de esta publicación conservan acá su estado de seña y entrega.</Text>
              {cargandoEnvios ? (
                <View
                  accessible
                  accessibilityRole="progressbar"
                  accessibilityLabel="Cargando envíos"
                  accessibilityState={{ busy: true }}
                  accessibilityLiveRegion="polite"
                  style={styles.carga}
                >
                  <ActivityIndicator color={colors.primaryAction} />
                  <Text style={styles.cargaTexto} importantForAccessibility="no">Cargando envíos…</Text>
                </View>
              ) : null}
              {!cargandoEnvios && !Boolean(viaje.acepta_paquetes) ? (
                <View style={styles.vacio}>
                  <Icono nombre="package" tamano={20} color={colors.textMuted} />
                  <Text style={styles.vacioTitulo}>Este viaje no admite envíos</Text>
                  <Text style={styles.vacioTexto}>La publicación está configurada solo para pasajeros.</Text>
                </View>
              ) : null}
              {!cargandoEnvios && Boolean(viaje.acepta_paquetes) && envios.length === 0 ? (
                <View style={styles.vacio}>
                  <Icono nombre="package" tamano={20} color={colors.textMuted} />
                  <Text style={styles.vacioTitulo}>
                    {hayMasEnvios ? 'Todavía no aparecen envíos de este viaje' : 'Todavía no hay envíos'}
                  </Text>
                  <Text style={styles.vacioTexto}>
                    {hayMasEnvios
                      ? 'Hay más solicitudes en el historial para consultar.'
                      : 'Las solicitudes de paquetes para este viaje aparecerán acá.'}
                  </Text>
                </View>
              ) : null}
              {!cargandoEnvios && envios.map(paquete => {
                const puedeAceptar = paquete.estado === 'pendiente' && paquete.estadoPagoSena === 'pagada';
                const puedeEntregar = paquete.estado === 'aceptado';
                return (
                  <View key={paquete.id} style={styles.fila}>
                    <View style={styles.filaCabecera}>
                      <Text style={styles.filaTitulo} numberOfLines={2}>{paquete.descripcion}</Text>
                      <View style={[
                        styles.etiquetaEstado,
                        (paquete.estado === 'aceptado' || paquete.estado === 'entregado') && styles.etiquetaAceptada,
                        (paquete.estado === 'pendiente' || paquete.estado === 'pendiente_pago') && styles.etiquetaPendiente,
                      ]}>
                        <Text style={[
                          styles.etiquetaEstadoTexto,
                          (paquete.estado === 'aceptado' || paquete.estado === 'entregado') && styles.etiquetaAceptadaTexto,
                          (paquete.estado === 'pendiente' || paquete.estado === 'pendiente_pago') && styles.etiquetaPendienteTexto,
                        ]}>{textoEstadoEnvio(paquete)}</Text>
                      </View>
                    </View>
                    <Text style={styles.filaDetalle}>
                      {paquete.tamano.toUpperCase()} · {paquete.pesoKg.toLocaleString('es-AR')} kg · Destinatario: {paquete.destinatario}
                    </Text>
                    {paquete.telefonoDestinatario ? (
                      <Text style={styles.filaDetalle}>Contacto: {paquete.telefonoDestinatario}</Text>
                    ) : null}
                    <Text style={styles.filaDetalle}>
                      Seña: {formatearPrecio(paquete.senaSeguridad, paquete.monedaCodigo ?? 'ARS', paquete.monedaDecimales ?? 2)}
                      {' · '}{paquete.estadoPagoSena === 'pagada'
                        ? 'Confirmada'
                        : paquete.estadoPagoSena === 'pendiente_verificacion'
                          ? 'En verificación'
                          : 'Pendiente'}
                    </Text>
                    {puedeAceptar || puedeEntregar ? (
                      <BotonAccion
                        label={puedeAceptar ? 'Aceptar envío' : 'Marcar entregado'}
                        variante={puedeAceptar ? 'principal' : 'secundario'}
                        cargando={Boolean(acciones['envio:' + paquete.id])}
                        onPress={() => actualizarEnvio(paquete, puedeAceptar ? 'aceptado' : 'entregado')}
                        style={styles.accion}
                        labelStyle={styles.accionTexto}
                      />
                    ) : null}
                  </View>
                );
              })}
              {Boolean(viaje.acepta_paquetes) && hayMasEnvios ? (
                <BotonAccion
                  label="Cargar más envíos"
                  variante="contorno"
                  cargando={cargandoEnvios}
                  disabled={cargandoEnvios}
                  onPress={() => { void cargarEnvios(); }}
                  leadingIcon={<Icono nombre="refresh-cw" tamano={15} color={colors.primaryDark} />}
                  style={styles.pieBoton}
                  labelStyle={styles.pieTexto}
                />
              ) : null}
            </View>
          ) : null}

          {!cargando && pestaña === 'gps' ? (
            <View style={styles.seccion}>
              <Text style={styles.seccionTitulo}>Ubicación en tiempo real</Text>
              <Text style={styles.seccionAyuda}>
                {seguimiento?.activo
                  ? 'Los pasajeros pueden consultar tu ubicación durante el recorrido.'
                  : etapa === 'finalizado'
                    ? 'El seguimiento quedó detenido al finalizar el viaje.'
                    : 'La ubicación se compartirá con los pasajeros cuando actives el seguimiento.'}
              </Text>
              <View style={styles.fila}>
                <View style={styles.datoFila}>
                  <Text style={styles.datoEtiqueta}>Estado de ubicación</Text>
                  <Text style={styles.datoValor}>{seguimiento?.activo ? 'Compartiendo ubicación' : 'Sin seguimiento activo'}</Text>
                </View>
                {seguimiento?.actualizado ? (
                  <View style={styles.datoFila}>
                    <Text style={styles.datoEtiqueta}>Última actualización</Text>
                    <Text style={styles.datoValor}>{formatearFechaHoraRuta(seguimiento.actualizado)}</Text>
                  </View>
                ) : null}
                {seguimiento?.eta_segundos != null ? (
                  <View style={styles.datoFila}>
                    <Text style={styles.datoEtiqueta}>Llegada estimada</Text>
                    <Text style={styles.datoValor}>{Math.max(1, Math.round(seguimiento.eta_segundos / 60))} min</Text>
                  </View>
                ) : null}
                {seguimiento?.distancia_restante_m != null ? (
                  <View style={styles.datoFila}>
                    <Text style={styles.datoEtiqueta}>Distancia restante</Text>
                    <Text style={styles.datoValor}>{(seguimiento.distancia_restante_m / 1000).toLocaleString('es-AR', { maximumFractionDigits: 1 })} km</Text>
                  </View>
                ) : null}
              </View>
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
