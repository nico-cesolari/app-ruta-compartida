// Archivo: mobile/src/presentation/hooks/useCobroViaje.ts
// ¿Para qué sirve? Coordina la experiencia de cobro del viaje desde la presentación.
// ¿Qué hace? Gestiona la visibilidad del QR, selección de pasajeros y confirmaciones recibidas del backend.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Share } from 'react-native';
import * as Haptics from 'expo-haptics';
import { formatearPrecio } from '../../core/utils/formato';
import type {
  ResultadoQrCobro,
  ResultadoConfirmacionCobro,
  ResultadoQrPago,
  ResultadoEstadoPagoQr,
  RespuestaPagosQrViajeDto,
} from '../../modules/viajes';
import type { SolicitudDto } from '../../modules/reservas';
import {
  construirPasajerosCobro,
  prepararEstadosPago,
  type EstadoPagoPasajero,
  type PasajeroCobro,
} from '../../modules/viajes';

type ModoSeleccionPasajeros = 'todos' | 'uno' | 'elegir';
type Alertar = (titulo: string, mensaje: string) => void;

interface ServiciosCobroViaje {
  generarQrCobroViaje: (viajeId: string) => Promise<ResultadoQrCobro>;
  obtenerSolicitudes: (viajeId: string) => Promise<SolicitudDto[]>;
  confirmarPagoPasajero: (viajeId: string, pasajeroId: string) => Promise<ResultadoConfirmacionCobro>;
  crearQrCobroPasajero?: (viajeId: string, pasajeroId: string) => Promise<ResultadoQrPago>;
  obtenerEstadoPagoQr?: (pagoId: string) => Promise<ResultadoEstadoPagoQr>;
  listarPagosQrViaje?: (viajeId: string) => Promise<RespuestaPagosQrViajeDto>;
}

interface UseCobroViajeParams {
  viajeId: string;
  precioPorAsiento: number;
  viajesApi: ServiciosCobroViaje;
  ocupado: boolean;
  alCambiarOcupado: (ocupado: boolean) => void;
  alertar: Alertar;
  alCambiarError: (mensaje: string | null) => void;
}

function construirMensajeCobro(
  saludo: string,
  importe: string,
  qr: ResultadoQrCobro,
): string {
  const lineas = [
    saludo,
    'Importe de referencia: ' + importe + '.',
  ];
  if (qr.link_cobro) lineas.push('Link de Mercado Pago: ' + qr.link_cobro);
  if (qr.alias_cobro) lineas.push('Alias / CBU / CVU del conductor: ' + qr.alias_cobro);
  lineas.push(
    'Antes de transferir, verificá que el nombre del destinatario que muestra tu banco coincida con el conductor.',
    'El pago se confirma cuando el conductor comprueba el ingreso.',
  );
  return lineas.join('\n');
}

/** Expone el estado y las acciones necesarias para administrar el cobro por pasajero. */
export function useCobroViaje({
  viajeId,
  precioPorAsiento,
  viajesApi,
  ocupado,
  alCambiarOcupado,
  alertar,
  alCambiarError,
}: UseCobroViajeParams) {
  const [qr, setQr] = useState<ResultadoQrCobro | null>(null);
  const [visible, setVisible] = useState(false);
  const [solicitudes, setSolicitudes] = useState<SolicitudDto[]>([]);
  const [estadosPago, setEstadosPago] = useState<Record<string, EstadoPagoPasajero>>({});
  const [qrPorPasajero, setQrPorPasajero] = useState<Record<string, ResultadoQrPago>>({});
  const [pasajeroQrActivoId, setPasajeroQrActivoId] = useState<string | null>(null);
  const [generandoQrPasajeros, setGenerandoQrPasajeros] = useState<Record<string, boolean>>({});
  const pagosEnConsultaRef = useRef(new Set<string>());
  const [seleccion, setSeleccion] = useState<string[]>([]);
  const [modoSeleccion, setModoSeleccion] = useState<ModoSeleccionPasajeros>('todos');
  const generandoRef = useRef(false);
  const compartiendoRef = useRef(new Set<string>());
  const confirmacionesEnCursoRef = useRef(new Set<string>());
  const [compartiendoPasajeros, setCompartiendoPasajeros] = useState<Record<string, boolean>>({});

  const pasajeros = useMemo(() => construirPasajerosCobro(solicitudes), [solicitudes]);
  const pasajerosNoPagados = useMemo(
    () => pasajeros.filter(pasajero => estadosPago[pasajero.id] !== 'pagado'),
    [pasajeros, estadosPago],
  );
  const idsPagando = useMemo(
    () => pasajeros.filter(pasajero => estadosPago[pasajero.id] === 'pagando').map(pasajero => pasajero.id),
    [pasajeros, estadosPago],
  );

  // Cierra el panel y limpia el estado temporal del cobro.
  const cerrar = useCallback(() => {
    setVisible(false);
    setQr(null);
    setPasajeroQrActivoId(null);
    setSolicitudes([]);
    setSeleccion([]);
    setModoSeleccion('todos');
  }, []);

  // Solicita el QR y el estado confirmado de pagos antes de mostrar el panel.
  const generar = useCallback(async (opciones: { permitirOcupado?: boolean } = {}) => {
    // Al finalizar un viaje, la misma pantalla todavía puede conservar ocupado=true
    // durante este render. Permitimos únicamente esa generación encadenada del QR.
    if ((ocupado && !opciones.permitirOcupado) || visible || generandoRef.current) return;
    generandoRef.current = true;
    alCambiarOcupado(true);
    alCambiarError(null);
    try {
      const [respuestaQr, solicitudesObtenidas, pagosQrViaje] = await Promise.all([
        viajesApi.generarQrCobroViaje(viajeId),
        viajesApi.obtenerSolicitudes(viajeId),
        viajesApi.listarPagosQrViaje
          ? viajesApi.listarPagosQrViaje(viajeId)
          : Promise.resolve({ viaje_id: viajeId, pagos: [] }),
      ]);
      const enlaceValido = typeof respuestaQr.link_cobro === 'string'
        && /^https:\/\//i.test(respuestaQr.link_cobro);
      const matrizQr = respuestaQr.qr_matriz;
      const matrizValida = Array.isArray(matrizQr) && matrizQr.length > 0
        && matrizQr.every(fila => Array.isArray(fila)
          && fila.length === matrizQr.length
          && fila.every(celda => typeof celda === 'boolean'));
      const qrDinamico = respuestaQr.tipo_cobro === 'mercadopago_qr_dinamico';
      const qrListo = qrDinamico || (enlaceValido && matrizValida);
      const aliasTransferencia = String(respuestaQr.alias_cobro || '').trim();
      if (!qrListo && !aliasTransferencia) {
        throw new Error('Conectá Mercado Pago o configurá un alias de transferencia para recibir pagos.');
      }
      const respuestaCobro = qrListo
        ? respuestaQr
        : { ...respuestaQr, link_cobro: null, qr_svg: null, qr_matriz: null };
      const aceptadas = solicitudesObtenidas.filter(solicitud => solicitud.estado === 'aceptada');
      const pasajerosActuales = construirPasajerosCobro(aceptadas);
      const nuevosEstados = prepararEstadosPago(
        pasajerosActuales,
        respuestaQr.estados_pago ?? {},
        estadosPago,
      );
      const qrsRecuperados: Record<string, ResultadoQrPago> = {};
      for (const pago of pagosQrViaje.pagos ?? []) {
        const pasajeroKey = pago.asiento_numero === 1
          ? pago.solicitud_id
          : pago.solicitud_id + ':asiento:' + pago.asiento_numero;
        if (pago.estado === 'pendiente' && pago.qr_matriz?.length) {
          qrsRecuperados[pasajeroKey] = {
            pago_id: pago.id,
            viaje_id: pagosQrViaje.viaje_id,
            solicitud_id: pago.solicitud_id,
            pasajero_id: pago.pasajero_id,
            asiento_numero: pago.asiento_numero,
            importe: precioPorAsiento,
            moneda_codigo: respuestaQr.moneda_codigo ?? 'ARS',
            moneda_simbolo: respuestaQr.moneda_simbolo ?? '$',
            moneda_decimales: respuestaQr.moneda_decimales ?? 2,
            qr_data: '',
            qr_matriz: pago.qr_matriz,
            estado: pago.estado,
            expira_en: Number(pago.expira_en ?? 0),
            nota: 'QR individual pendiente de confirmación automática.',
          };
        }
      }
      setQrPorPasajero(actuales => ({ ...actuales, ...qrsRecuperados }));
      setQr(respuestaCobro);
      setSolicitudes(aceptadas);
      setEstadosPago(nuevosEstados);
      setSeleccion(pasajerosActuales
        .filter(pasajero => nuevosEstados[pasajero.id] !== 'pagado')
        .map(pasajero => pasajero.id));
      setModoSeleccion('todos');
      setVisible(true);
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    } catch (error) {
      const detalle = error && typeof error === 'object' && 'message' in error
        ? String((error as { message?: unknown }).message ?? '')
        : error instanceof Error ? error.message : String(error ?? '');
      const mensaje = detalle.trim()
        || 'No se recibió un detalle del servidor. Revisá la conexión y la configuración del método de cobro.';
      if (__DEV__) console.error('[CobroViaje] Falló la generación del QR:', error);
      alCambiarError(mensaje);
      alertar('No se pudo preparar el cobro', mensaje);
    } finally {
      generandoRef.current = false;
      alCambiarOcupado(false);
    }
  }, [ocupado, visible, alCambiarOcupado, alCambiarError, viajesApi, viajeId, estadosPago, alertar]);

  // Comparte el enlace general y convierte los fallos nativos en un mensaje recuperable.
  const compartirLink = useCallback(async () => {
    if (!qr || !visible) return;
    try {
      const importeReferencia = formatearPrecio(
        precioPorAsiento,
        qr.moneda_codigo || 'ARS',
        qr.moneda_decimales ?? 2,
      );
      await Share.share({
        title: 'Datos de cobro del viaje · Ruta Compartida',
        message: construirMensajeCobro(
          'Te comparto los datos para pagar tu parte del viaje.',
          importeReferencia,
          qr,
        ),
        ...(qr.link_cobro ? { url: qr.link_cobro } : {}),
      });
    } catch (error) {
      const mensaje = error instanceof Error && error.message.trim()
        ? error.message
        : 'No se pudo abrir el menú para compartir. Revisá el dispositivo e intentá nuevamente.';
      alertar('No se pudo compartir el enlace', mensaje);
    }
  }, [qr, visible, alertar]);

  // Comparte o reenvía el enlace. El estado local nunca sustituye la confirmación del backend.
  const compartirPasajero = useCallback(async (pasajero: PasajeroCobro) => {
    if (!qr || !visible || qr.tipo_cobro === 'mercadopago_qr_dinamico'
      || estadosPago[pasajero.id] === 'pagado'
      || compartiendoRef.current.has(pasajero.id)) return;

    compartiendoRef.current.add(pasajero.id);
    setCompartiendoPasajeros(actuales => ({ ...actuales, [pasajero.id]: true }));
    try {
      const nombre = pasajero.nombre || 'Hola';
      const importeReferencia = formatearPrecio(
        precioPorAsiento,
        qr.moneda_codigo || 'ARS',
        qr.moneda_decimales ?? 2,
      );
      const resultado = await Share.share({
        title: 'Tu parte del viaje · Ruta Compartida',
        message: construirMensajeCobro(
          nombre + ', estos son los datos para pagar tu parte del viaje.',
          importeReferencia,
          qr,
        ),
        ...(qr.link_cobro ? { url: qr.link_cobro } : {}),
      });
      if (resultado.action === Share.sharedAction) {
        // Estado temporal de enlace preparado: no representa una notificación entregada ni un pago acreditado.
        setEstadosPago(actuales => ({ ...actuales, [pasajero.id]: 'pagando' }));
        setSeleccion(actual => actual.includes(pasajero.id) ? actual : [...actual, pasajero.id]);
      }
    } catch (error) {
      const mensaje = error instanceof Error && error.message.trim()
        ? error.message
        : 'No se pudo abrir el menú para compartir. Revisá el dispositivo e intentá nuevamente.';
      alertar('No se pudo compartir el cobro', mensaje);
    } finally {
      compartiendoRef.current.delete(pasajero.id);
      setCompartiendoPasajeros(actuales => {
        const siguientes = { ...actuales };
        delete siguientes[pasajero.id];
        return siguientes;
      });
    }
  }, [qr, visible, estadosPago, precioPorAsiento, alertar]);

  // Pide al backend confirmar el pago y solo actualiza la interfaz ante una respuesta pagada.
  const confirmarPago = useCallback(async (pasajeroId: string) => {
    if (
      qr?.tipo_cobro === 'mercadopago_qr_dinamico'
      && qrPorPasajero[pasajeroId]?.estado === 'pendiente'
    ) return;
    if (estadosPago[pasajeroId] !== 'pagando' || confirmacionesEnCursoRef.current.has(pasajeroId)) return;
    confirmacionesEnCursoRef.current.add(pasajeroId);
    try {
      const confirmacion = await viajesApi.confirmarPagoPasajero(viajeId, pasajeroId);
      if (confirmacion.estado !== 'pagado') {
        throw new Error('El servidor no confirmó el pago. Volvé a intentarlo.');
      }
      setEstadosPago(actuales => ({ ...actuales, [pasajeroId]: 'pagado' }));
      setSeleccion(actuales => actuales.filter(id => id !== pasajeroId));
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    } catch (error) {
      alertar(
        'No se pudo confirmar el pago',
        error instanceof Error ? error.message : 'Revisá la conexión y volvé a intentar.',
      );
    } finally {
      confirmacionesEnCursoRef.current.delete(pasajeroId);
    }
  }, [estadosPago, viajesApi, viajeId, alertar, qr, qrPorPasajero]);

  useEffect(() => {
    if (!visible || !viajesApi.obtenerEstadoPagoQr) return;
    const pendientes = Object.entries(qrPorPasajero).filter(([, pago]) => pago.estado === 'pendiente');
    if (!pendientes.length) return;
    let vigente = true;
    const consultarPendientes = async () => {
      await Promise.all(pendientes.map(async ([pasajeroId, pago]) => {
        if (pagosEnConsultaRef.current.has(pago.pago_id)) return;
        pagosEnConsultaRef.current.add(pago.pago_id);
        try {
          const resultado = await viajesApi.obtenerEstadoPagoQr?.(pago.pago_id);
          if (!vigente || !resultado) return;
          setQrPorPasajero(actuales => ({
            ...actuales,
            [pasajeroId]: {
              ...actuales[pasajeroId],
              estado: resultado.estado,
              comprobante_id: resultado.comprobante_id ?? null,
            },
          }));
          if (resultado.estado === 'pagado') {
            setEstadosPago(actuales => ({ ...actuales, [pasajeroId]: 'pagado' }));
            setSeleccion(actuales => actuales.filter(id => id !== pasajeroId));
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
          } else if (resultado.estado === 'reintegrado') {
            setEstadosPago(actuales => ({ ...actuales, [pasajeroId]: 'reintegrado' }));
          } else if (resultado.estado === 'vencido' || resultado.estado === 'cancelado') {
            setEstadosPago(actuales => ({ ...actuales, [pasajeroId]: 'pendiente' }));
          } else if (resultado.estado === 'requiere_revision' || resultado.estado === 'pago_duplicado') {
            setEstadosPago(actuales => ({ ...actuales, [pasajeroId]: 'pagando' }));
          }
        } catch {
          // Una indisponibilidad de red nunca cambia el estado local a pagado.
        } finally {
          pagosEnConsultaRef.current.delete(pago.pago_id);
        }
      }));
    };
    const timer = setInterval(() => { void consultarPendientes(); }, 4500);
    return () => {
      vigente = false;
      clearInterval(timer);
    };
  }, [visible, qrPorPasajero, viajesApi]);
  
  const generarQrPasajero = useCallback(async (pasajeroId: string) => {
    if (!viajesApi.crearQrCobroPasajero || !qr || qr.tipo_cobro !== 'mercadopago_qr_dinamico') {
      alertar('Mercado Pago no está conectado', 'El conductor debe vincular su cuenta para generar QR individuales.');
      return;
    }
    if (generandoQrPasajeros[pasajeroId]) return;
    setGenerandoQrPasajeros(actuales => ({ ...actuales, [pasajeroId]: true }));
    alCambiarError(null);
    try {
      const pago = await viajesApi.crearQrCobroPasajero(viajeId, pasajeroId);
      setQrPorPasajero(actuales => ({ ...actuales, [pasajeroId]: pago }));
      setPasajeroQrActivoId(pasajeroId);
      setEstadosPago(actuales => ({ ...actuales, [pasajeroId]: 'pagando' }));
      setSeleccion(actuales => Array.from(new Set([...actuales, pasajeroId])));
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    } catch (error) {
      const mensaje = error instanceof Error && error.message.trim()
        ? error.message
        : 'No se pudo generar el QR individual. Revisá la conexión e intentá nuevamente.';
      alCambiarError(mensaje);
      alertar('No se pudo generar el QR', mensaje);
    } finally {
      setGenerandoQrPasajeros(actuales => ({ ...actuales, [pasajeroId]: false }));
    }
  }, [viajesApi, qr, generandoQrPasajeros, viajeId, alertar, alCambiarError]);

  const mostrarQrPasajero = useCallback((pasajeroId: string) => {
    setPasajeroQrActivoId(pasajeroId);
  }, []);

  // Selecciona el siguiente pasajero pendiente sin modificar pagos ya iniciados.
  const seleccionarUnoPorUno = useCallback(() => {
    const primero = pasajeros.find(pasajero =>
      estadosPago[pasajero.id] === 'pendiente' || estadosPago[pasajero.id] === 'reintegrado',
    );
    setSeleccion(Array.from(new Set([...idsPagando, ...(primero ? [primero.id] : [])])));
    setModoSeleccion('uno');
  }, [pasajeros, estadosPago, idsPagando]);

  // Selecciona a todos los pasajeros cuyo pago todavía no fue confirmado.
  const seleccionarTodos = useCallback(() => {
    setSeleccion(pasajerosNoPagados.map(pasajero => pasajero.id));
    setModoSeleccion('todos');
  }, [pasajerosNoPagados]);

  // Amplía progresivamente la selección de pasajeros pendientes.
  const aumentarSeleccion = useCallback(() => {
    const pendientes = pasajeros.filter(pasajero =>
      estadosPago[pasajero.id] === 'pendiente' || estadosPago[pasajero.id] === 'reintegrado',
    );
    const cantidadActual = pendientes.filter(pasajero => seleccion.includes(pasajero.id)).length;
    const siguienteCantidad = pendientes.length > 0
      ? (cantidadActual >= pendientes.length ? 0 : cantidadActual + 1)
      : 0;
    setSeleccion(Array.from(new Set([
      ...idsPagando,
      ...pendientes.slice(0, siguienteCantidad).map(pasajero => pasajero.id),
    ])));
    setModoSeleccion('elegir');
  }, [pasajeros, estadosPago, seleccion, idsPagando]);

  // Alterna la selección visual de un pasajero que todavía no inició el pago.
  const alternarPasajero = useCallback((pasajero: PasajeroCobro) => {
    if (estadosPago[pasajero.id] !== 'pendiente' && estadosPago[pasajero.id] !== 'reintegrado') return;
    setSeleccion(actual => actual.includes(pasajero.id)
      ? actual.filter(id => id !== pasajero.id)
      : [...actual, pasajero.id]);
    setModoSeleccion('elegir');
  }, [estadosPago]);

  return {
    qr, visible, pasajeros, estadosPago, seleccion, modoSeleccion, compartiendoPasajeros,
    qrPorPasajero, pasajeroQrActivoId, generandoQrPasajeros,
    pasajerosNoPagados, idsPagando,
    cerrar, generar, compartirLink, compartirPasajero, confirmarPago,
    generarQrPasajero, mostrarQrPasajero,
    seleccionarUnoPorUno, seleccionarTodos, aumentarSeleccion, alternarPasajero,
  };
}
