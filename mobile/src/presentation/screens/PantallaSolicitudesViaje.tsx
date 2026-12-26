// Archivo: mobile/src/presentation/screens/PantallaSolicitudesViaje.tsx
/** Publicación y seguimiento de alertas de viaje para pasajeros y conductores. */
import { localidadVisible } from '../../core/utils/localidad';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertaBuscarAutoSvg } from '../components/AlertaBuscarAutoSvg';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Check, Copy, List } from 'lucide-react-native';
import * as Clipboard from 'expo-clipboard';
import { SafeAreaView } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import * as Haptics from 'expo-haptics';
import DateTimePicker from '@react-native-community/datetimepicker';

import { colors, dimensions, radius, spacing, typography } from '../../core/theme/theme';
import type { LocalidadArgentina } from '../../modules/localidades';
import type { Evento } from '../../modules/eventos';
import { sameRoute } from '../../core/utils/localidad';
import { buildWhatsAppMessage } from '../../core/utils/MensajeAlertaRutaWhatsapp';
import { crearUrlCortaViajeCompartido } from '../../core/utils/enlacesViajesCompartidos';

import type { BorradorAlertaRuta } from '../navigation/TiposNavegacion';
import { useIdioma } from '../context/IdiomaContext';
import { BotonAccion } from '../components/BotonAccion';
import { EstadoVacio } from '../components/EstadoVacio';
import { ErrorBanner } from '../components/errors/BannerError';
import { Icono } from '../components/Icono';
import { Encabezado } from '../components/Encabezado';
import type { SeleccionFechas } from '../components/CalendarPicker';
import { HojaInferior } from '../components/HojaInferior';
import { SelectorLocalidad } from '../components/LocalidadAutocomplete';
import { FormularioRutaCompartido } from '../components/inicio/FormularioRutaCompartido';

import { styles as estilosInicio } from '../styles/PantallaInicio.styles';
import { busqueda as estilosBusqueda } from '../styles/BusquedaPasajero.styles';

import { useServiciosSolicitudesViaje } from '../hooks/useServiciosSolicitudesViaje';
import { useLocalidadesRecientes } from '../hooks/useLocalidadesRecientes';
import { abrirCompositorWhatsapp } from '../utils/AbrirCompositorWhatsapp';
import {
  agruparAlertasPorDemanda,
  filtrarAlertasPorBusquedaYFecha,
  type GrupoAlertasDemanda,
} from '../utils/SolicitudesViaje.utils';

type EstadoAlerta = 'activa' | 'cancelada' | 'vencida' | 'cerrada';
type CampoFechaFiltro = 'desde' | 'hasta';

interface AlertaRuta {
  id: string;
  origen: string;
  destino: string;
  fecha_salida: string;
  hora_salida?: string | null;
  cantidad_pasajeros?: number;
  estado: EstadoAlerta | string;
  creado?: string;
  pasajero_nombre?: string | null;
  evento_id?: string | null;
  evento_nombre?: string | null;
  evento_ubicacion?: string | null;
  codigo_compartir?: string | null;
}

interface Props {
  onVolver: () => void;
  esConductor: boolean;
  borradorInicial?: BorradorAlertaRuta;
}

function partesFechaCordoba(valor: string): {
  year: string;
  month: string;
  day: string;
} {
  const fecha = new Date(valor);

  if (Number.isNaN(fecha.getTime())) {
    return { year: '', month: '', day: '' };
  }

  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Argentina/Cordoba',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(fecha);

  return {
    year: partes.find(parte => parte.type === 'year')?.value ?? '',
    month: partes.find(parte => parte.type === 'month')?.value ?? '',
    day: partes.find(parte => parte.type === 'day')?.value ?? '',
  };
}

function fechaActualCordoba(): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Argentina/Cordoba',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const anio = partes.find(parte => parte.type === 'year')?.value ?? '';
  const mes = partes.find(parte => parte.type === 'month')?.value ?? '';
  const dia = partes.find(parte => parte.type === 'day')?.value ?? '';

  return anio && mes && dia ? `${anio}-${mes}-${dia}` : '';
}

function fechaDeAlerta(valor: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/u.test(valor)) {
    const [anio, mes, dia] = valor.split('-').map(Number);

    return new Date(anio, mes - 1, dia).toLocaleDateString('es-AR', {
      weekday: 'short',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).replace(/\./g, '');
  }

  const fecha = new Date(valor);

  if (Number.isNaN(fecha.getTime())) {
    return 'Fecha a confirmar';
  }

  return fecha.toLocaleDateString('es-AR', {
    timeZone: 'America/Argentina/Cordoba',
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).replace(/\./g, '');
}

function fechaSoloDia(valor: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/u.test(valor)) {
    return valor;
  }

  const partes = partesFechaCordoba(valor);

  return partes.year && partes.month && partes.day
    ? `${partes.year}-${partes.month}-${partes.day}`
    : '';
}

function localidadParaRepetir(valor: string): LocalidadArgentina {
  const partes = valor.split(',').map(parte => parte.trim()).filter(Boolean);
  const nombre = partes[0] ?? valor;

  return {
    id: `alerta-repetida-${valor}`,
    nombre,
    provincia: partes.slice(1).join(', '),
    etiqueta: valor,
  };
}

/** TODO: conectar /v/{codigo} con el resolver público y el deep link de alertas. */
function enlaceAlerta(codigo: string | null | undefined): string {
  const config = Constants.expoConfig?.extra?.appLinks as {
    domain?: string;
  } | undefined;

  const dominio = config?.domain?.trim() || 'ruta-compartida.onrender.com';
  const identificador = codigo?.trim() || 'CODIGO_PENDIENTE';

  return crearUrlCortaViajeCompartido(dominio, identificador)
    ?? `https://ruta-compartida.onrender.com/v/${encodeURIComponent(identificador)}?ref=wa`;
}

function etiquetaEstado(estado: string, vencida: boolean): string {
  if (estado === 'cancelada') return 'Cancelada';
  if (estado === 'vencida' || estado === 'cerrada' || vencida) return 'Vencida';

  return 'Buscando conductor';
}

function estadoVisual(
  estado: string,
  vencida: boolean,
): 'activa' | 'cancelada' | 'vencida' {
  if (estado === 'cancelada') return 'cancelada';
  if (estado === 'vencida' || estado === 'cerrada' || vencida) return 'vencida';

  return 'activa';
}

function fechaParaSelectorHora(hora: string): Date {
  const valor = new Date();
  const [horas, minutos] = hora.split(':').map(Number);

  if (Number.isInteger(horas) && Number.isInteger(minutos)) {
    valor.setHours(horas, minutos, 0, 0);
  }

  return valor;
}

function fechaDesdeClave(valor: string): Date {
  const [anio, mes, dia] = valor.split('-').map(Number);

  return new Date(anio, mes - 1, dia, 12, 0, 0, 0);
}

function claveDesdeFecha(valor: Date): string {
  const anio = valor.getFullYear();
  const mes = String(valor.getMonth() + 1).padStart(2, '0');
  const dia = String(valor.getDate()).padStart(2, '0');

  return `${anio}-${mes}-${dia}`;
}

function etiquetaFechaFiltro(valor: string): string {
  if (!valor) return 'Cualquier fecha';

  return fechaDesdeClave(valor).toLocaleDateString('es-AR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).replace(/[.,]/g, '');
}

function etiquetaDiaDemanda(valor: string): string {
  return fechaDesdeClave(valor).toLocaleDateString('es-AR', {
    timeZone: 'America/Argentina/Cordoba',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  }).replace(/[.,]/g, '');
}

function fechaCreacionAlerta(valor?: string | null): string {
  if (!valor) return 'Fecha de solicitud no disponible';

  const fecha = new Date(valor);

  if (Number.isNaN(fecha.getTime())) {
    return 'Fecha de solicitud no disponible';
  }

  return new Intl.DateTimeFormat('es-AR', {
    timeZone: 'America/Argentina/Cordoba',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(fecha).replace(/[.,]/g, '');
}

export function SolicitudesViajeScreen({
  onVolver,
  esConductor,
  borradorInicial,
}: Props) {
  const servicios = useServiciosSolicitudesViaje();
  const { t } = useIdioma();

  const {
    localidades: localidadesRecientes,
    registrar: registrarLocalidad,
  } = useLocalidadesRecientes();

  const montadaRef = useRef(true);
  const publicandoRef = useRef(false);

  const [alertas, setAlertas] = useState<AlertaRuta[]>([]);
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [publicando, setPublicando] = useState(false);
  const [cancelandoId, setCancelandoId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resumenCopiado, setResumenCopiado] = useState(false);
  const animacionAvisoCopiado = useRef(new Animated.Value(0)).current;
  const animacionCheck = useRef(new Animated.Value(0.5)).current;
  const temporizadorCopiadoRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [fechaDesdeFiltro, setFechaDesdeFiltro] = useState('');
  const [fechaHastaFiltro, setFechaHastaFiltro] = useState('');
  const [campoFechaFiltro, setCampoFechaFiltro] = useState<CampoFechaFiltro | null>(null);
  const [fechaTemporalFiltro, setFechaTemporalFiltro] = useState(new Date());
  const [grupoSeleccionado, setGrupoSeleccionado] =
    useState<GrupoAlertasDemanda<AlertaRuta> | null>(null);

  const [formularioAbierto, setFormularioAbierto] = useState(!esConductor);
  const [mensajeConfirmacion, setMensajeConfirmacion] = useState<AlertaRuta | null>(null);
  const [compartiendo, setCompartiendo] = useState(false);
  const [localidadEditando, setLocalidadEditando] =
    useState<'origen' | 'destino' | null>(null);

  // Datos del formulario compartido con Buscar viajes.
  const [origen, setOrigen] = useState<LocalidadArgentina | null>(null);
  const [destino, setDestino] = useState<LocalidadArgentina | null>(null);
  const [fecha, setFecha] = useState('');
  const [pasajeros, setPasajeros] = useState('1');
  const [hora, setHora] = useState('');
  const [mostrarSelectorHoraExacta, setMostrarSelectorHoraExacta] = useState(false);
  const [horaTemporal, setHoraTemporal] = useState(new Date());
  const [eventoElegido, setEventoElegido] = useState<Evento | null>(null);
  const animacionEventoSeleccionado = useRef(new Animated.Value(0)).current;
  const [busquedaEvento, setBusquedaEvento] = useState('');
  const [mostrarEventos, setMostrarEventos] = useState(false);
  const eventoSelectorRef = useRef<React.ComponentRef<typeof View>>(null);
  const animacionHorarioSeleccionado = useRef(new Animated.Value(0)).current;
  const [faltantes, setFaltantes] = useState<string[]>([]);

  // Valores de animación compartidos con el formulario de Buscar viajes.
  const [alturaFlujoRuta, setAlturaFlujoRuta] = useState(84);
  const desplazamientoRechazoRuta = useRef(new Animated.Value(0)).current;
  const animacionOrigenRuta = useRef(new Animated.Value(0)).current;
  const animacionDestinoRuta = useRef(new Animated.Value(0)).current;
  const progresoContornoOrigen = useRef(new Animated.Value(0)).current;
  const progresoRellenoOrigen = useRef(new Animated.Value(0)).current;
  const progresoFlujoRuta = useRef(new Animated.Value(0)).current;
  const progresoContornoDestino = useRef(new Animated.Value(0)).current;
  const progresoRellenoDestino = useRef(new Animated.Value(0)).current;
  const progresoAlturaRuta = useRef(new Animated.Value(0)).current;
  const progresoDestinoActivado = useRef(new Animated.Value(0)).current;
  const progresoConfirmacionOrigen = useRef(new Animated.Value(0)).current;
  const progresoConfirmacionDestino = useRef(new Animated.Value(0)).current;
  const intercambio = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    montadaRef.current = true;

    return () => {
      montadaRef.current = false;
    };
  }, []);

  // Aplica los datos provenientes de Buscar viajes, incluso si la pantalla
  // ya estaba montada cuando llega una nueva solicitud de navegación.
  useEffect(() => {
    if (esConductor || !borradorInicial) return;

    setOrigen(borradorInicial.origen);
    setDestino(borradorInicial.destino);
    setFecha(borradorInicial.fecha);
    setHora(borradorInicial.hora);
    setPasajeros(borradorInicial.pasajeros || '1');
    setHoraTemporal(fechaParaSelectorHora(borradorInicial.hora));

    setEventoElegido(borradorInicial.evento);
    setBusquedaEvento('');
    setMostrarEventos(false);
    setMostrarSelectorHoraExacta(false);

    setFormularioAbierto(true);
    setMensajeConfirmacion(null);
    setLocalidadEditando(null);
    setFaltantes([]);
    setError(null);
  }, [borradorInicial, esConductor]);

  useEffect(() => {
    return () => {
      if (temporizadorCopiadoRef.current) {
        clearTimeout(temporizadorCopiadoRef.current);
      }
    };
  }, []);

  // Si solo hay origen, la línea del recorrido llega hasta el punto medio.
  useEffect(() => {
    progresoContornoOrigen.setValue(origen ? 1 : 0);
    progresoRellenoOrigen.setValue(origen ? 1 : 0);
    progresoConfirmacionOrigen.setValue(origen ? 1 : 0);

    progresoContornoDestino.setValue(destino ? 1 : 0);
    progresoRellenoDestino.setValue(destino ? 1 : 0);
    progresoConfirmacionDestino.setValue(destino ? 1 : 0);
    progresoDestinoActivado.setValue(destino ? 1 : 0);

    const alturaObjetivoRuta = destino ? 1 : origen ? 0.5 : 0;
    progresoAlturaRuta.setValue(alturaObjetivoRuta);
  }, [
    origen,
    destino,
    progresoContornoOrigen,
    progresoRellenoOrigen,
    progresoConfirmacionOrigen,
    progresoContornoDestino,
    progresoRellenoDestino,
    progresoConfirmacionDestino,
    progresoDestinoActivado,
    progresoAlturaRuta,
  ]);

  useEffect(() => {
    if (!eventoElegido) {
      animacionEventoSeleccionado.setValue(0);
      return;
    }

    animacionEventoSeleccionado.setValue(0);

    const animacion = Animated.timing(animacionEventoSeleccionado, {
      toValue: 1,
      duration: 150,
      easing: Easing.inOut(Easing.ease),
      useNativeDriver: false,
    });

    animacion.start();

    return () => animacion.stop();
  }, [eventoElegido, animacionEventoSeleccionado]);

  const cargar = useCallback(async (
    tipo: 'inicial' | 'refresco' = 'inicial',
  ) => {
    if (!montadaRef.current) return;

    if (tipo === 'refresco') setRefrescando(true);
    else setCargando(true);

    setError(null);

    try {
      const respuesta = await servicios.obtenerAlertas(
        esConductor ? 'conductor' : 'pasajero',
      );

      if (!montadaRef.current) return;

      const items = respuesta.solicitudes as AlertaRuta[];
      setAlertas(items);
    } catch (causa) {
      if (montadaRef.current) {
        setError(
          causa instanceof Error
            ? causa.message
            : 'No pudimos cargar las alertas.',
        );
      }
    } finally {
      if (montadaRef.current) {
        setCargando(false);
        setRefrescando(false);
      }
    }
  }, [esConductor, servicios]);

  useEffect(() => {
    if (!hora) {
      animacionHorarioSeleccionado.setValue(0);
      return;
    }

    animacionHorarioSeleccionado.setValue(0);

    const animacion = Animated.timing(animacionHorarioSeleccionado, {
      toValue: 1,
      duration: 150,
      easing: Easing.inOut(Easing.ease),
      useNativeDriver: false,
    });

    animacion.start();

    return () => animacion.stop();
  }, [hora, animacionHorarioSeleccionado]);

  useEffect(() => {
    void cargar('inicial');

    if (esConductor) return;

    let vigente = true;

    void servicios.listarEventos()
      .then(items => {
        if (vigente) setEventos(items);
      })
      .catch(() => {
        if (vigente) setEventos([]);
      });

    return () => {
      vigente = false;
    };
  }, [cargar, esConductor, servicios]);

  const mostrarToastEnlaceCopiado = () => {
    // Reinicia el temporizador si se vuelve a copiar.
    if (temporizadorCopiadoRef.current) {
      clearTimeout(temporizadorCopiadoRef.current);
    }

    setResumenCopiado(true);

    // La animación del contenedor se mantiene independiente del check.
    animacionAvisoCopiado.stopAnimation();

    // Solo el check vuelve a su tamaño inicial y crece.
    animacionCheck.stopAnimation();
    animacionCheck.setValue(0.5);

    Animated.timing(animacionAvisoCopiado, {
      toValue: 1,
      duration: 220,
      useNativeDriver: true,
    }).start();

    Animated.spring(animacionCheck, {
      toValue: 1,
      friction: 5,
      tension: 140,
      useNativeDriver: true,
    }).start();

    temporizadorCopiadoRef.current = setTimeout(() => {
      Animated.timing(animacionAvisoCopiado, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) {
          setResumenCopiado(false);
        }
      });
    }, 2500);
  };

  const eventosFiltrados = useMemo(() => {
    const consulta = busquedaEvento.trim().toLocaleLowerCase('es-AR');

    if (!consulta) return eventos.slice(0, 8);

    return eventos.filter(evento =>
      `${evento.nombre} ${evento.ubicacion}`
        .toLocaleLowerCase('es-AR')
        .includes(consulta),
    ).slice(0, 8);
  }, [busquedaEvento, eventos]);

  const alertasFiltradas = useMemo(() => {
    if (!esConductor) return [];

    return filtrarAlertasPorBusquedaYFecha(
      alertas,
      busqueda,
      fechaDesdeFiltro,
      fechaHastaFiltro,
    );
  }, [alertas, busqueda, esConductor, fechaDesdeFiltro, fechaHastaFiltro]);

  const gruposAlertas = useMemo(
    () => agruparAlertasPorDemanda(alertasFiltradas),
    [alertasFiltradas],
  );

  const abrirSelectorFechaFiltro = (campo: CampoFechaFiltro) => {
    const actual = campo === 'desde' ? fechaDesdeFiltro : fechaHastaFiltro;

    setFechaTemporalFiltro(actual ? fechaDesdeClave(actual) : new Date());
    setCampoFechaFiltro(campo);
  };

  const confirmarFechaFiltro = () => {
    if (!campoFechaFiltro) return;

    const seleccion = claveDesdeFecha(fechaTemporalFiltro);

    if (campoFechaFiltro === 'desde') {
      setFechaDesdeFiltro(seleccion);

      if (fechaHastaFiltro && seleccion > fechaHastaFiltro) {
        setFechaHastaFiltro(seleccion);
      }
    } else {
      setFechaHastaFiltro(seleccion);

      if (fechaDesdeFiltro && seleccion < fechaDesdeFiltro) {
        setFechaDesdeFiltro(seleccion);
      }
    }

    setCampoFechaFiltro(null);
  };

  const limpiarFiltrosAlertas = () => {
    setBusqueda('');
    setFechaDesdeFiltro('');
    setFechaHastaFiltro('');
  };

  const faltantesFormulario = useCallback((): string[] => {
    const faltan: string[] = [];

    if (!origen) faltan.push('origen');
    if (!destino) faltan.push('destino');
    if (!fecha) faltan.push('fecha de salida');

    if (
      origen
      && destino
      && sameRoute(origen.etiqueta, destino.etiqueta)
    ) {
      faltan.push('un destino distinto del origen');
    }

    return faltan;
  }, [origen, destino, fecha]);

  const horaEsValida = useCallback(() => {
    if (hora && !/^(?:[01]\d|2[0-3]):[0-5]\d$/u.test(hora)) {
      return false;
    }

    if (!fecha) return true;
    if (fecha < fechaActualCordoba()) return false;
    if (!hora) return true;

    // Córdoba utiliza UTC-03:00; así la validación no depende de la zona del dispositivo.
    const salida = new Date(`${fecha}T${hora}:00-03:00`);

    return !Number.isNaN(salida.getTime()) && salida.getTime() > Date.now();
  }, [fecha, hora]);

  const formularioCompleto = Boolean(origen && destino && fecha)
    && !(origen && destino && sameRoute(origen.etiqueta, destino.etiqueta))
    && horaEsValida();

  const limpiarFormulario = useCallback(() => {
    setOrigen(null);
    setDestino(null);
    setFecha('');
    setPasajeros('1');
    setHora('');
    setMostrarSelectorHoraExacta(false);
    setHoraTemporal(fechaParaSelectorHora(''));
    setEventoElegido(null);
    setBusquedaEvento('');
    setMostrarEventos(false);
    setFaltantes([]);
    setError(null);
  }, []);

  const publicar = useCallback(async () => {
    if (publicandoRef.current) return;

    const faltan = faltantesFormulario();

    if (faltan.length > 0) {
      setFaltantes(faltan);
      setError(`Completá ${faltan.join(', ')} para publicar la alerta.`);
      return;
    }

    if (!horaEsValida()) {
      setError('Ingresá una hora válida y futura o dejá el horario vacío.');
      return;
    }

    if (!origen || !destino || !fecha) return;

    publicandoRef.current = true;
    setPublicando(true);
    setError(null);
    setFaltantes([]);

    try {
      const creada = await servicios.crearAlerta({
        origen: origen.etiqueta,
        destino: destino.etiqueta,
        fecha_salida: fecha,
        hora_salida: hora || null,
        cantidad_pasajeros: Number(pasajeros),
        origen_latitud: origen.latitud ?? null,
        origen_longitud: origen.longitud ?? null,
        destino_latitud: destino.latitud ?? null,
        destino_longitud: destino.longitud ?? null,
        evento_id: eventoElegido?.id ?? null,
      }) as AlertaRuta;

      if (!montadaRef.current) return;

      setMensajeConfirmacion(creada);
      setFormularioAbierto(false);
      limpiarFormulario();

      await cargar('refresco');
    } catch (causa) {
      if (montadaRef.current) {
        setError(
          causa instanceof Error
            ? causa.message
            : 'No pudimos publicar la alerta.',
        );
      }
    } finally {
      publicandoRef.current = false;

      if (montadaRef.current) {
        setPublicando(false);
      }
    }
  }, [
    faltantesFormulario,
    horaEsValida,
    origen,
    destino,
    fecha,
    hora,
    pasajeros,
    servicios,
    eventoElegido,
    limpiarFormulario,
    cargar,
  ]);

  const repetirAlerta = useCallback((alerta: AlertaRuta) => {
    setOrigen(localidadParaRepetir(alerta.origen));
    setDestino(localidadParaRepetir(alerta.destino));
    setFecha(fechaSoloDia(alerta.fecha_salida));
    setHora(alerta.hora_salida ?? '');
    setHoraTemporal(fechaParaSelectorHora(alerta.hora_salida ?? ''));
    setPasajeros(
      String(Math.max(1, Math.min(4, alerta.cantidad_pasajeros ?? 1))),
    );

    const evento = eventos.find(item => item.id === alerta.evento_id)
      ?? (alerta.evento_id && alerta.evento_nombre ? {
        id: alerta.evento_id,
        nombre: alerta.evento_nombre,
        ubicacion: alerta.evento_ubicacion ?? '',
        descripcion: '',
      } : null);

    setEventoElegido(evento);
    setMostrarSelectorHoraExacta(false);
    setBusquedaEvento('');
    setMostrarEventos(false);

    setFormularioAbierto(true);
    setError(null);
    setFaltantes([]);
  }, [eventos]);

  const cancelarAlerta = useCallback((alerta: AlertaRuta) => {
    Alert.alert(
      'Cancelar alerta',
      `¿Querés cancelar la alerta ${localidadVisible(alerta.origen)} → ${localidadVisible(alerta.destino)}? Los conductores dejarán de verla.`,
      [
        { text: 'Volver', style: 'cancel' },
        {
          text: 'Cancelar alerta',
          style: 'destructive',
          onPress: () => {
            setCancelandoId(alerta.id);
            setError(null);

            void servicios.cancelarAlerta(alerta.id)
              .then(() => cargar('refresco'))
              .catch(causa => {
                setError(
                  causa instanceof Error
                    ? causa.message
                    : 'No pudimos cancelar la alerta.',
                );
              })
              .finally(() => {
                if (montadaRef.current) setCancelandoId(null);
              });
          },
        },
      ],
    );
  }, [servicios, cargar]);

  const compartirAlerta = useCallback(async (alerta: AlertaRuta) => {
    setCompartiendo(true);

    try {
      await abrirCompositorWhatsapp(
        buildWhatsAppMessage({
          origin: alerta.origen,
          destination: alerta.destino,
          event: alerta.evento_nombre,
          date: fechaSoloDia(alerta.fecha_salida),
          time: alerta.hora_salida,
          seats: alerta.cantidad_pasajeros ?? 1,
          link: enlaceAlerta(alerta.codigo_compartir),
        }),
        'Busco viaje · Ruta Compartida',
      );
    } catch (causa) {
      setError(
        causa instanceof Error
          ? causa.message
          : 'No pudimos abrir WhatsApp.',
      );
    } finally {
      setCompartiendo(false);
    }
  }, []);

  const intercambiarRuta = useCallback(() => {
    setOrigen(destino);
    setDestino(origen);
    setError(null);
    setFaltantes([]);
  }, [origen, destino]);

  const onChangeFecha = useCallback((seleccion: SeleccionFechas) => {
    setFecha(seleccion.fecha || seleccion.desde || '');
    setError(null);
    setFaltantes(actual => actual.filter(item => item !== 'fecha de salida'));
  }, []);

  const seleccionarLocalidadAlerta = useCallback((
    localidad: LocalidadArgentina | null,
    objetivo: 'origen' | 'destino',
  ) => {
    setError(null);

    if (!localidad) {
      if (objetivo === 'origen') setOrigen(null);
      else setDestino(null);

      setFaltantes([]);
      return;
    }

    const localidadContraria = objetivo === 'origen' ? destino : origen;

    if (
      localidadContraria
      && sameRoute(localidad.etiqueta, localidadContraria.etiqueta)
    ) {
      setError('Elegí localidades distintas para el origen y el destino.');
      return;
    }

    if (objetivo === 'origen') setOrigen(localidad);
    else setDestino(localidad);

    void Haptics.selectionAsync().catch(() => undefined);
    void registrarLocalidad(localidad).catch(() => undefined);

    setFaltantes([]);
    setLocalidadEditando(
      objetivo === 'origen' && !destino ? 'destino' : null,
    );
  }, [destino, origen, registrarLocalidad]);
  const hayContenidoParaLimpiar =
    Boolean(origen || destino || fecha || hora || eventoElegido || busquedaEvento) ||
    Number(pasajeros) !== 1;

  const contenidoHorario = (
    <View style={estilosAlerta.bloqueOpcional}>
      <View style={estilosAlerta.filaOpcionalCabecera}>
        <Text style={estilosAlerta.etiqueta}>
          HORARIO <Text style={estilosAlerta.opcional}>· OPCIONAL</Text>
        </Text>

        {hora && !mostrarSelectorHoraExacta ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Quitar horario"
            onPress={() => {
              setHora('');
              setHoraTemporal(fechaParaSelectorHora(''));
              setError(null);
            }}
            style={estilosAlerta.quitarHora}
          >
            <Icono nombre="x" tamano={15} color={colors.textMuted} />
            <Text style={estilosAlerta.quitarHoraTexto}>Quitar</Text>
          </Pressable>
        ) : null}
      </View>

      {mostrarSelectorHoraExacta ? (
        <View style={estilosAlerta.selectorHoraNativo}>
          <DateTimePicker
            value={horaTemporal}
            mode="time"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            is24Hour
            locale="en_GB"
            onChange={(_evento, seleccion) => {
              if (Platform.OS === 'ios') {
                if (seleccion) setHoraTemporal(seleccion);
                return;
              }

              setMostrarSelectorHoraExacta(false);

              if (!seleccion) return;

              const hh = String(seleccion.getHours()).padStart(2, '0');
              const mm = String(seleccion.getMinutes()).padStart(2, '0');

              setHora(`${hh}:${mm}`);
              setHoraTemporal(seleccion);
              setError(null);
            }}
          />

          {Platform.OS === 'ios' ? (
            <View style={estilosAlerta.accionesAlerta}>
              <BotonAccion
                label="Cancelar"
                onPress={() => setMostrarSelectorHoraExacta(false)}
                variante="secundario"
              />

              <BotonAccion
                label="Confirmar"
                onPress={() => {
                  const hh = String(horaTemporal.getHours()).padStart(2, '0');
                  const mm = String(horaTemporal.getMinutes()).padStart(2, '0');

                  setHora(`${hh}:${mm}`);
                  setMostrarSelectorHoraExacta(false);
                  setError(null);
                }}
                variante="principal"
              />
            </View>
          ) : null}
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            hora
              ? `Horario seleccionado: ${hora}. Cambiar`
              : 'Elegir horario'
          }
          onPress={() => {
            setHoraTemporal(fechaParaSelectorHora(hora));
            setMostrarSelectorHoraExacta(true);
          }}
          style={[
            estilosAlerta.campoHorario,
            {
              backgroundColor: 'transparent',
              borderColor: 'transparent',
            },
          ]}
        >
          <Animated.View
            pointerEvents="none"
            style={[
              estilosAlerta.fondoHorarioAnimado,
              {
                backgroundColor: animacionHorarioSeleccionado.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['#FFFFFF', '#FFFAF5'],
                }),
                borderColor: animacionHorarioSeleccionado.interpolate({
                  inputRange: [0, 1],
                  outputRange: [colors.border, '#F0E6DE'],
                }),
              },
              hora ? estilosAlerta.fondoHorarioAnimadoSeleccionado : null,
            ]}
          />

          <View
            style={[
              estilosAlerta.iconoHorario,
              hora ? estilosAlerta.iconoHorarioSeleccionado : null,
            ]}
          >
            <Icono
              nombre="clock"
              tamano={16}
              color={hora ? '#EA580C' : colors.primaryDark}
            />
          </View>

          <Text
            style={[
              estilosAlerta.horaElegidaTexto,
              hora ? estilosAlerta.horaElegidaTextoSeleccionada : null,
            ]}
          >
            {hora ? `${hora} hs` : 'Elegir horario'}
          </Text>

          <Icono
            nombre="chevron-right"
            tamano={16}
            color={colors.textMuted}
          />
        </Pressable>
      )}

      {fecha && hora && !horaEsValida() ? (
        <Text style={estilosAlerta.errorHorario}>
          Elegí una hora futura o quitá el horario.
        </Text>
      ) : null}
    </View>
  );

  const contenidoEvento = (
    <View ref={eventoSelectorRef} style={estilosAlerta.bloqueOpcional}>
      <Text style={estilosAlerta.etiqueta}>
        EVENTO <Text style={estilosAlerta.opcional}>· OPCIONAL</Text>
      </Text>

      {eventoElegido ? (
        <Animated.View
          style={[
            estilosAlerta.eventoSeleccionado,
            {
              backgroundColor: animacionEventoSeleccionado.interpolate({
                inputRange: [0, 1],
                outputRange: ['#FFFFFF', '#FFFAF5'],
              }),
              borderColor: animacionEventoSeleccionado.interpolate({
                inputRange: [0, 1],
                outputRange: [colors.border, '#F0E6DE'],
              }),
            },
          ]}
        >
          <View style={estilosAlerta.iconoEventoSeleccionado}>
            <Icono nombre="ticket" tamano={18} color="#EA580C" />
          </View>

          <View style={estilosAlerta.eventoTexto}>
            <Text
              numberOfLines={1}
              style={estilosAlerta.eventoNombreSeleccionado}
            >
              {eventoElegido.nombre}
            </Text>

            <Text
              numberOfLines={1}
              style={estilosAlerta.eventoUbicacion}
            >
              {eventoElegido.ubicacion}
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Quitar evento"
            accessibilityHint="Quita el evento seleccionado del destino."
            hitSlop={6}
            onPress={() => setEventoElegido(null)}
            style={({ pressed }) => [
              estilosAlerta.botonQuitarEvento,
              pressed && estilosAlerta.botonQuitarEventoActivo,
            ]}
          >
            <Icono nombre="x" tamano={17} color={colors.textMuted} />
          </Pressable>
        </Animated.View>
      ) : (
        <View style={estilosAlerta.campoHorario}>
          <View style={estilosAlerta.iconoHorario}>
            <Icono nombre="ticket" tamano={16} color="#EA580C" />
          </View>

          <TextInput
            value={busquedaEvento}
            onChangeText={valor => {
              setBusquedaEvento(valor);
              setMostrarEventos(true);
            }}
            onFocus={() => setMostrarEventos(true)}
            placeholder="Buscá un evento en destino"
            placeholderTextColor={colors.textMuted}
            accessibilityLabel="Buscar evento en destino"
            style={[
              estilosAlerta.inputEvento,
              {
                flex: 1,
                minWidth: 0,
                borderWidth: 0,
                backgroundColor: 'transparent',
                paddingHorizontal: 0,
              },
            ]}
          />

          {busquedaEvento ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Limpiar búsqueda de evento"
              onPress={() => setBusquedaEvento('')}
              style={estilosAlerta.botonIcono}
            >
              <Icono nombre="x" tamano={16} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
      )}

      {mostrarEventos && !eventoElegido && eventosFiltrados.length > 0 ? (
        <View style={estilosAlerta.listaEventos}>
          {eventosFiltrados.map(evento => (
            <Pressable
              key={evento.id}
              accessibilityRole="button"
              accessibilityLabel={`Asociar evento ${evento.nombre}`}
              onPress={() => {
                setEventoElegido(evento);
                setBusquedaEvento('');
                setMostrarEventos(false);
                Keyboard.dismiss();
              }}
              style={estilosAlerta.filaEvento}
            >
              <View style={estilosAlerta.iconoEvento}>
                <Icono nombre="ticket" tamano={15} color={colors.primaryDark} />
              </View>

              <View style={estilosAlerta.eventoTexto}>
                <Text numberOfLines={1} style={estilosAlerta.eventoNombre}>
                  {evento.nombre}
                </Text>
                <Text numberOfLines={1} style={estilosAlerta.eventoUbicacion}>
                  {evento.ubicacion}
                </Text>
              </View>

              <Icono nombre="plus" tamano={16} color={colors.primaryDark} />
            </Pressable>
          ))}
        </View>
      ) : null}

      {mostrarEventos
        && !eventoElegido
        && eventosFiltrados.length === 0
        && busquedaEvento.trim() ? (
          <Text style={estilosAlerta.ayuda}>
            No encontramos ese evento. Podés publicar la alerta sin asociarlo.
          </Text>
        ) : null}
    </View>
  );

  const enlaceVistaPrevia = enlaceAlerta('CODIGO_PENDIENTE');

  const vistaPrevia = buildWhatsAppMessage({
    origin: origen?.etiqueta ?? 'Origen',
    destination: destino?.etiqueta ?? 'Destino',
    event: eventoElegido?.nombre,
    date: fecha || '',
    time: hora,
    seats: Number(pasajeros),
    link: enlaceAlerta('CODIGO_PENDIENTE'),
  });

  // La previsualización no muestra la invitación ni el enlace de publicación.
  const lineasResumenAlerta = vistaPrevia
    .split('\n')
    .filter(linea => !linea.startsWith('Publica tu viaje acá'))
    .map(linea => (
      !fecha.trim() && linea.startsWith('📅 ')
        ? '📅 Cualquier día'
        : linea
    ));

const tituloResumenAlerta = 'BUSCO VIAJE';

  const detalleResumenAlerta = lineasResumenAlerta.slice(1).join('\n');

  const mensajeParaCopiarAlerta = [
    tituloResumenAlerta,
    detalleResumenAlerta,
    `Publica tu viaje acá 👉 ${enlaceVistaPrevia}`,
  ].filter(Boolean).join('\n');

  const copiarResumenAlerta = async () => {
    try {
      await Clipboard.setStringAsync(mensajeParaCopiarAlerta);
      mostrarToastEnlaceCopiado();

      if (temporizadorCopiadoRef.current) {
        clearTimeout(temporizadorCopiadoRef.current);
      }

      animacionAvisoCopiado.stopAnimation();
      animacionAvisoCopiado.setValue(0);
      setResumenCopiado(true);

      Animated.timing(animacionAvisoCopiado, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }).start();

      temporizadorCopiadoRef.current = setTimeout(() => {
        Animated.timing(animacionAvisoCopiado, {
          toValue: 0,
          duration: 180,
          useNativeDriver: true,
        }).start(({ finished }) => {
          if (finished) {
            setResumenCopiado(false);
          }
        });

        temporizadorCopiadoRef.current = null;
      }, 1000);

      void Haptics.selectionAsync().catch(() => undefined);
    } catch {
      setResumenCopiado(false);
    }
  };

  // Evitamos mostrar un enlace ficticio antes de publicar.
  const resumenVistaPrevia = vistaPrevia.replace(
    enlaceVistaPrevia,
    'El enlace para compartir se agregará al publicar.',
  );

  const renderAlerta = (alerta: AlertaRuta) => {
    const vencida = estadoVisual(
      alerta.estado,
      new Date(alerta.fecha_salida).getTime() < Date.now(),
    ) === 'vencida';

    const estado = estadoVisual(alerta.estado, vencida);

    const estiloBadge = estado === 'activa'
      ? estilosAlerta.badge_activa
      : estado === 'cancelada'
        ? estilosAlerta.badge_cancelada
        : estilosAlerta.badge_vencida;

    const estiloTextoBadge = estado === 'activa'
      ? estilosAlerta.badgeTexto_activa
      : estado === 'cancelada'
        ? estilosAlerta.badgeTexto_cancelada
        : estilosAlerta.badgeTexto_vencida;

    const puedeCancelar = estado === 'activa';

    return (
      <View key={alerta.id} style={estilosAlerta.tarjetaAlerta}>
        <View style={estilosAlerta.cabeceraAlerta}>
          <View style={estilosAlerta.iconoRuta}>
            <Icono nombre="map-pin" tamano={17} color={colors.primaryDark} />
          </View>

          <View style={estilosAlerta.titulosAlerta}>
            <Text style={estilosAlerta.rutaAlerta}>
              {localidadVisible(alerta.origen)} → {localidadVisible(alerta.destino)}
            </Text>

            <Text style={estilosAlerta.metaAlerta}>
              {fechaDeAlerta(alerta.fecha_salida)}
              {alerta.hora_salida ? ` · ${alerta.hora_salida}` : ''}
            </Text>
          </View>

          <View style={[estilosAlerta.badgeEstado, estiloBadge]}>
            <Text style={[estilosAlerta.badgeEstadoTexto, estiloTextoBadge]}>
              {etiquetaEstado(alerta.estado, vencida)}
            </Text>
          </View>
        </View>

        {alerta.evento_nombre ? (
          <View style={estilosAlerta.datoAlerta}>
            <Icono nombre="ticket" tamano={15} color={colors.textMuted} />
            <Text numberOfLines={2} style={estilosAlerta.datoAlertaTexto}>
              {alerta.evento_nombre}
            </Text>
          </View>
        ) : null}

        <View style={estilosAlerta.datoAlerta}>
          <Icono nombre="users" tamano={15} color={colors.textMuted} />

          <Text style={estilosAlerta.datoAlertaTexto}>
            {alerta.cantidad_pasajeros ?? 1}{' '}
            {(alerta.cantidad_pasajeros ?? 1) === 1 ? 'lugar' : 'lugares'}
          </Text>

          {esConductor && alerta.pasajero_nombre ? (
            <Text style={estilosAlerta.pasajeroAlerta}>
              · {alerta.pasajero_nombre}
            </Text>
          ) : null}
        </View>

        {!esConductor ? (
          <View style={estilosAlerta.accionesAlerta}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Compartir alerta por WhatsApp"
              onPress={() => {
                void compartirAlerta(alerta);
              }}
              style={estilosAlerta.accionAlerta}
            >
              <Icono nombre="share-2" tamano={16} color={colors.primaryDark} />
              <Text style={estilosAlerta.accionAlertaTexto}>Compartir</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Repetir alerta"
              onPress={() => repetirAlerta(alerta)}
              style={estilosAlerta.accionAlerta}
            >
              <Icono nombre="repeat" tamano={16} color={colors.primaryDark} />
              <Text style={estilosAlerta.accionAlertaTexto}>Repetir</Text>
            </Pressable>

            {puedeCancelar ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cancelar alerta"
                accessibilityState={{ disabled: cancelandoId === alerta.id }}
                disabled={cancelandoId === alerta.id}
                onPress={() => cancelarAlerta(alerta)}
                style={estilosAlerta.accionAlerta}
              >
                {cancelandoId === alerta.id
                  ? <ActivityIndicator size="small" color={colors.danger} />
                  : <Icono nombre="x-circle" tamano={16} color={colors.danger} />}

                <Text style={[
                  estilosAlerta.accionAlertaTexto,
                  { color: colors.danger },
                ]}>
                  Cancelar
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  };

  const ruta = {
    origenSeleccionado: origen,
    destinoSeleccionado: destino,
    rutaRechazada: false,
    origenConfirmadoAnimado: Boolean(origen),
    destinoConfirmadoAnimado: Boolean(destino),
    desplazamientoRechazoRuta,
    animacionOrigenRuta,
    animacionDestinoRuta,
  };

  const animacion = {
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
    intercambio,
  };

  const hayDatosParaLimpiar = Boolean(
    origen
    || destino
    || fecha
    || hora
    || eventoElegido
    || busquedaEvento.trim()
    || pasajeros !== '1',
  );

  return (
    <SafeAreaView
      style={estilosAlerta.pantalla}
      edges={['top', 'left', 'right']}
      onTouchStartCapture={event => {
        if (!mostrarEventos) return;

        const { pageX, pageY } = event.nativeEvent;

        eventoSelectorRef.current?.measureInWindow((x, y, width, height) => {
          const toqueDentroDelSelector =
            pageX >= x &&
            pageX <= x + width &&
            pageY >= y &&
            pageY <= y + height;

          if (!toqueDentroDelSelector) {
            setMostrarEventos(false);
          }
        });
      }}
    >
      <View style={estilosAlerta.contenedor}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refrescando || (cargando && alertas.length > 0)}
              onRefresh={() => {
                void cargar('refresco');
              }}
              tintColor={colors.primary}
            />
          }
          contentContainerStyle={estilosAlerta.contenidoScroll}
        >
          <Encabezado
            titulo="Alertas de viaje"
            subtitulo={esConductor
              ? 'Recorridos solicitados por pasajeros cerca de tu zona.'
              : 'Completá tu recorrido y publicá la alerta'}
            onVolver={onVolver}
          />

          {error ? (
            <ErrorBanner
              mensaje={error}
              accionTitulo="Reintentar"
              onAccion={() => {
                void cargar('refresco');
              }}
            />
          ) : null}

          {!esConductor && formularioAbierto ? (
            <View style={{ gap: spacing.xs, marginTop: -spacing.sm }}>
              <View
                style={[
                  estilosInicio.filaMasFiltros,
                  estilosBusqueda.filaFiltros,
                  {
                    minHeight: 36,
                    marginTop: 0,
                    marginBottom: 0,
                    paddingVertical: 0,
                    justifyContent: 'space-between',
                    alignItems: 'center',
                  },
                ]}
              >
                <View style={estilosAlerta.badgeTipoAlerta}>
                  <AlertaBuscarAutoSvg width={18} height={18} />
                  <Text style={estilosAlerta.badgeTipoAlertaTexto}>
                    Busco viaje
                  </Text>
                </View>

                {hayDatosParaLimpiar ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Limpiar formulario"
                    onPress={() => {
                      Keyboard.dismiss();
                      limpiarFormulario();
                    }}
                    style={({ pressed }) => [
                      estilosInicio.limpiarFiltrosBoton,
                      estilosBusqueda.botonLimpiar,
                      {
                        height: 28,
                        minHeight: 28,
                        paddingVertical: 0,
                      },
                      pressed && estilosInicio.limpiarFiltrosBotonPresionado,
                    ]}
                  >
                    <Text
                      style={[
                        estilosInicio.limpiarFiltrosTexto,
                        estilosBusqueda.textoLimpiar,
                      ]}
                    >
                      {t('home.clear')}
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              <FormularioRutaCompartido
                ruta={ruta}
                animacion={animacion}
                fecha={{
                  fecha,
                  fechaManual: Boolean(fecha),
                  desde: '',
                  hasta: '',
                  calendarResetKey: 0,
                  solicitudAbrirCalendario: 0,
                  onChange: onChangeFecha,
                }}
                pasajeros={{
                  cantidad: pasajeros,
                  onChange: setPasajeros,
                }}
                usandoUbicacion={false}
                onUsarUbicacionActual={() => undefined}
                onEditarOrigen={() => setLocalidadEditando('origen')}
                onEditarDestino={() => setLocalidadEditando('destino')}
                onIntercambiar={intercambiarRuta}
                mostrarUbicacionRapida={false}
                permitirRangoFecha={false}
                varianteFechaPasajeros="busqueda"
                mostrarHorario
                mostrarEvento
                contenidoHorario={contenidoHorario}
                contenidoEvento={contenidoEvento}
                contenidoAcciones={
                  <View style={estilosAlerta.previsualizacion}>
                    <View style={estilosAlerta.previsualizacionTitulo}>
                      <List
                        size={20}
                        color={colors.primaryDark}
                        strokeWidth={2}
                      />

                      <Text style={estilosAlerta.previsualizacionEtiqueta}>
                        Resumen de la alerta
                      </Text>

                      <View style={{ flex: 1 }} />

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Copiar resumen de la alerta y enlace"
                        accessibilityHint="Copia el mensaje completo con el enlace para compartir."
                        hitSlop={8}
                        onPress={() => {
                          void copiarResumenAlerta();
                        }}
                        style={({ pressed }) => [
                          estilosAlerta.botonCopiarResumen,
                          pressed && estilosAlerta.botonCopiarResumenPresionado,
                        ]}
                      >
                        <Copy
                          size={19}
                          color={colors.primaryDark}
                          strokeWidth={2}
                        />
                      </Pressable>
                    </View>

                    <Text style={[
                      estilosAlerta.previsualizacionTexto,
                      { fontWeight: '800' },
                    ]}>
                      {tituloResumenAlerta}
                    </Text>

                    <Text style={estilosAlerta.previsualizacionTexto}>
                      {detalleResumenAlerta}
                    </Text>
                  </View>
                }
              />

              {faltantes.length > 0 ? (
                <View
                  accessibilityRole="alert"
                  style={estilosAlerta.avisoFaltantes}
                >
                  <Icono
                    nombre="list"
                    tamano={20}
                    color={colors.primaryDark}
                  />
                  <Text style={estilosAlerta.avisoFaltantesTexto}>
                    Falta completar: {faltantes.join(', ')}.
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}

          {!esConductor && mensajeConfirmacion ? (
            <View style={estilosAlerta.confirmacion}>
              <View style={estilosAlerta.confirmacionCabecera}>
                <View style={estilosAlerta.confirmacionIcono}>
                  <Icono nombre="check" tamano={19} color={colors.success} />
                </View>

                <View style={estilosAlerta.textosFormulario}>
                  <Text style={estilosAlerta.confirmacionTitulo}>
                    ¡Alerta publicada!
                  </Text>
                  <Text style={estilosAlerta.subtituloFormulario}>
                    ¿Querés compartirla?
                  </Text>
                  <Text
                    numberOfLines={2}
                    style={estilosAlerta.confirmacionRuta}
                  >
                    {mensajeConfirmacion.origen} → {mensajeConfirmacion.destino}
                  </Text>
                </View>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Cerrar confirmación"
                  onPress={() => setMensajeConfirmacion(null)}
                  style={estilosAlerta.botonIcono}
                >
                  <Icono nombre="x" tamano={18} color={colors.textMuted} />
                </Pressable>
              </View>

              <View style={estilosAlerta.accionesAlerta}>
                <BotonAccion
                  label="Compartir por WhatsApp"
                  onPress={() => {
                    void compartirAlerta(mensajeConfirmacion);
                  }}
                  cargando={compartiendo}
                  disabled={compartiendo}
                  variante="secundario"
                  anchoCompleto
                />
              </View>
            </View>
          ) : null}

          {!esConductor && !formularioAbierto && !mensajeConfirmacion ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Crear una nueva alerta"
              onPress={() => setFormularioAbierto(true)}
              style={({ pressed }) => [
                estilosAlerta.botonNuevaAlerta,
                pressed && estilosAlerta.presionado,
              ]}
            >
              <Icono nombre="plus" tamano={17} color={colors.onPrimary} />
              <Text style={estilosAlerta.botonNuevaAlertaTexto}>
                Crear alerta
              </Text>
            </Pressable>
          ) : null}

          {esConductor ? (
            <>
              <View style={estilosAlerta.busquedaConductor}>
                <Icono nombre="search" tamano={18} color={colors.textMuted} />

                <TextInput
                  value={busqueda}
                  onChangeText={setBusqueda}
                  placeholder="Buscar localidad o evento"
                  placeholderTextColor={colors.textMuted}
                  accessibilityLabel="Buscar alertas por localidad o evento"
                  style={estilosAlerta.inputBusqueda}
                />

                {busqueda ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Limpiar búsqueda"
                    onPress={() => setBusqueda('')}
                    style={estilosAlerta.botonLimpiarBusqueda}
                  >
                    <Icono nombre="x" tamano={16} color={colors.textMuted} />
                  </Pressable>
                ) : null}
              </View>

              <View style={estilosAlerta.filtrosFechas}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Filtrar salidas desde: ${etiquetaFechaFiltro(fechaDesdeFiltro)}`}
                  onPress={() => abrirSelectorFechaFiltro('desde')}
                  style={estilosAlerta.filtroFecha}
                >
                  <Text style={estilosAlerta.filtroFechaEtiqueta}>
                    SALIDA DESDE
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={estilosAlerta.filtroFechaValor}
                  >
                    {etiquetaFechaFiltro(fechaDesdeFiltro)}
                  </Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Filtrar salidas hasta: ${etiquetaFechaFiltro(fechaHastaFiltro)}`}
                  onPress={() => abrirSelectorFechaFiltro('hasta')}
                  style={estilosAlerta.filtroFecha}
                >
                  <Text style={estilosAlerta.filtroFechaEtiqueta}>
                    HASTA
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={estilosAlerta.filtroFechaValor}
                  >
                    {etiquetaFechaFiltro(fechaHastaFiltro)}
                  </Text>
                </Pressable>
              </View>

              {(busqueda || fechaDesdeFiltro || fechaHastaFiltro) ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Limpiar filtros de alertas"
                  onPress={limpiarFiltrosAlertas}
                  style={estilosAlerta.limpiarFiltros}
                >
                  <Text style={estilosAlerta.limpiarFiltrosTexto}>
                    Limpiar filtros
                  </Text>
                </Pressable>
              ) : null}

              <View style={estilosAlerta.encabezadoResultados}>
                <Text style={estilosAlerta.seccionTitulo}>
                  Recorridos más solicitados
                </Text>
                <Text style={estilosAlerta.resumenResultados}>
                  {gruposAlertas.length}{' '}
                  {gruposAlertas.length === 1 ? 'recorrido' : 'recorridos'}
                  {' · '}
                  {alertasFiltradas.length}{' '}
                  {alertasFiltradas.length === 1 ? 'alerta' : 'alertas'}
                </Text>
              </View>

              {cargando && alertas.length === 0 ? (
                <ActivityIndicator color={colors.primary} />
              ) : null}

              {!cargando && gruposAlertas.length === 0 ? (
                <EstadoVacio
                  icono="search"
                  titulo={
                    busqueda || fechaDesdeFiltro || fechaHastaFiltro
                      ? 'No hay coincidencias'
                      : 'Todavía no hay alertas'
                  }
                  detalle={
                    busqueda || fechaDesdeFiltro || fechaHastaFiltro
                      ? 'Probá con otra localidad, evento o rango de fechas.'
                      : 'Cuando un pasajero publique un recorrido que coincida con tu zona, va a aparecer acá.'
                  }
                />
              ) : (
                gruposAlertas.map(grupo => (
                  <Pressable
                    key={grupo.clave}
                    accessibilityRole="button"
                    accessibilityLabel={`${grupo.origen} a ${grupo.destino}, ${grupo.cantidadAlertas} alertas. Ver solicitudes individuales.`}
                    accessibilityHint="Abre todas las solicitudes de este recorrido, ordenadas de la más reciente a la más antigua."
                    onPress={() => setGrupoSeleccionado(grupo)}
                    style={({ pressed }) => [
                      estilosAlerta.tarjetaGrupo,
                      pressed && estilosAlerta.tarjetaGrupoPresionada,
                    ]}
                  >
                    <View style={estilosAlerta.cabeceraGrupo}>
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.82}
                        style={estilosAlerta.rutaGrupo}
                      >
                        {grupo.origen} → {grupo.destino}
                      </Text>

                      <View style={estilosAlerta.cantidadGrupo}>
                        <Text style={estilosAlerta.cantidadGrupoTexto}>
                          {grupo.cantidadAlertas}{' '}
                          {grupo.cantidadAlertas === 1 ? 'alerta' : 'alertas'}
                        </Text>
                      </View>
                    </View>

                    {grupo.eventoNombre ? (
                      <View style={estilosAlerta.eventoGrupo}>
                        <Text
                          numberOfLines={1}
                          style={estilosAlerta.eventoGrupoTexto}
                        >
                          {grupo.eventoNombre}
                        </Text>

                        {grupo.eventoUbicacion ? (
                          <Text
                            numberOfLines={1}
                            style={estilosAlerta.ubicacionEventoGrupo}
                          >
                            {grupo.eventoUbicacion}
                          </Text>
                        ) : null}
                      </View>
                    ) : null}

                    {grupo.diasSolicitados.length > 0 ? (
                      <View style={estilosAlerta.demandaGrupo}>
                        <Text style={estilosAlerta.demandaGrupoEtiqueta}>
                          DÍAS Y HORARIOS MÁS PEDIDOS
                        </Text>

                        {grupo.diasSolicitados.slice(0, 2).map(dia => (
                          <View key={dia.fecha} style={estilosAlerta.diaDemanda}>
                            <Text style={estilosAlerta.diaDemandaTitulo}>
                              {etiquetaDiaDemanda(dia.fecha)} · {dia.cantidad}{' '}
                              {dia.cantidad === 1 ? 'alerta' : 'alertas'}
                            </Text>

                            <Text
                              numberOfLines={2}
                              style={estilosAlerta.diaDemandaHorarios}
                            >
                              {dia.horarios.slice(0, 3).map(horario => (
                                horario.hora === 'Sin horario'
                                  ? 'Sin horario'
                                  : `${horario.hora}${horario.cantidad > 1 ? ` ×${horario.cantidad}` : ''}`
                              )).join('  ·  ')}
                            </Text>
                          </View>
                        ))}
                      </View>
                    ) : null}

                    <View style={estilosAlerta.pieGrupo}>
                      <Text style={estilosAlerta.verAlertasGrupo}>
                        Ver todas las alertas
                      </Text>
                      <Icono
                        nombre="chevron-right"
                        tamano={17}
                        color={colors.primaryDark}
                      />
                    </View>
                  </Pressable>
                ))
              )}
            </>
          ) : (
            <>
              {alertas.length > 0 && !formularioAbierto ? (
                <>
                  <Text style={estilosAlerta.seccionTitulo}>Tus alertas</Text>
                  {alertas.map(renderAlerta)}
                </>
              ) : null}

              {cargando && alertas.length === 0 && !formularioAbierto ? (
                <View style={estilosAlerta.cargando}>
                  <ActivityIndicator color={colors.primary} />
                  <Text style={estilosAlerta.ayuda}>
                    Cargando tus alertas…
                  </Text>
                </View>
              ) : null}

              {!cargando && alertas.length === 0 && !formularioAbierto ? (
                <EstadoVacio
                  icono="map-pin"
                  titulo="Todavía no tenés alertas"
                  detalle="Publicá un recorrido para que los conductores puedan verlo."
                />
              ) : null}
            </>
          )}
        </ScrollView>

        {!esConductor && formularioAbierto ? (
          <View style={estilosAlerta.footerPublicar}>
            {resumenCopiado ? (
              <Animated.View
                pointerEvents="none"
                accessibilityRole="alert"
                style={[
                  estilosAlerta.contenedorToastCopiado,
                  {
                    opacity: animacionAvisoCopiado,
                    transform: [
                      {
                        translateY: animacionAvisoCopiado.interpolate({
                          inputRange: [0, 1],
                          outputRange: [16, 0],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <View style={estilosAlerta.avisoCopiado}>
                  <Animated.View
                    style={{
                      transform: [{ scale: animacionCheck }],
                    }}
                  >
                    <Check
                      size={18}
                      color="#4ADE80"
                      strokeWidth={2.8}
                    />
                  </Animated.View>

                  <Text style={estilosAlerta.avisoCopiadoTexto}>
                    Mensaje copiado
                  </Text>
                </View>
              </Animated.View>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Publicar alerta"
              accessibilityHint={
                formularioCompleto
                  ? 'Publica el recorrido que completaste.'
                  : 'Elegí origen, destino y fecha.'
              }
              accessibilityState={{
                disabled: !formularioCompleto || publicando,
                busy: publicando,
              }}
              disabled={!formularioCompleto || publicando}
              onPress={() => {
                void publicar();
              }}
              style={({ pressed }) => [
                estilosAlerta.botonPublicar,
                (!formularioCompleto || publicando)
                  && estilosAlerta.botonPublicarInactivo,
                pressed
                  && formularioCompleto
                  && estilosAlerta.presionado,
              ]}
            >
              {publicando
                ? <ActivityIndicator color={colors.onPrimary} />
                : (
                  <Text style={estilosAlerta.botonPublicarTexto}>
                    Publicar alerta
                  </Text>
                )}
            </Pressable>
          </View>
        ) : null}
      </View>

      <Modal
        visible={localidadEditando !== null}
        transparent
        animationType="none"
        onRequestClose={() => setLocalidadEditando(null)}
      >
        <View style={estilosAlerta.fondoModal}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar selector de localidad"
            onPress={() => setLocalidadEditando(null)}
            style={StyleSheet.absoluteFill}
          />

          <HojaInferior
            visible={localidadEditando !== null}
            onCerrar={() => setLocalidadEditando(null)}
            style={estilosAlerta.hojaLocalidad}
          >
            <View style={estilosAlerta.modalTituloFila}>
              <Text style={estilosAlerta.modalTitulo}>
                {localidadEditando === 'origen'
                  ? 'Elegí el origen'
                  : 'Elegí el destino'}
              </Text>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cerrar selector"
                onPress={() => setLocalidadEditando(null)}
                style={estilosAlerta.botonIcono}
              >
                <Icono nombre="x" tamano={20} color={colors.textMuted} />
              </Pressable>
            </View>

            <SelectorLocalidad
              key={localidadEditando ?? 'origen'}
              placeholder={
                localidadEditando === 'origen'
                  ? '¿Desde dónde salís?'
                  : '¿A dónde querés ir?'
              }
              target={localidadEditando ?? 'origen'}
              value={localidadEditando === 'origen' ? origen : destino}
              onSeleccionar={seleccionarLocalidadAlerta}
              localidadesExcluir={
                localidadEditando === 'origen'
                  ? (destino ? [destino.etiqueta] : [])
                  : (origen ? [origen.etiqueta] : [])
              }
              mostrarIcono
              enfocarAlAbrir
              sugerenciasIniciales={localidadesRecientes}
              onSiguiente={() => {
                if (localidadEditando === 'origen' && origen) {
                  setLocalidadEditando('destino');
                } else if (localidadEditando === 'destino' && destino) {
                  setLocalidadEditando(null);
                }
              }}
            />
          </HojaInferior>
        </View>
      </Modal>

      <Modal
        visible={campoFechaFiltro !== null}
        transparent
        animationType="none"
        onRequestClose={() => setCampoFechaFiltro(null)}
      >
        <View style={estilosAlerta.fondoModal}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar selector de fecha"
            onPress={() => setCampoFechaFiltro(null)}
            style={StyleSheet.absoluteFill}
          />

          <HojaInferior
            visible={campoFechaFiltro !== null}
            onCerrar={() => setCampoFechaFiltro(null)}
            style={estilosAlerta.hojaFiltroFecha}
          >
            <Text style={estilosAlerta.tituloModalFecha}>
              {campoFechaFiltro === 'desde'
                ? 'Salidas desde'
                : 'Salidas hasta'}
            </Text>

            <DateTimePicker
              value={fechaTemporalFiltro}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'calendar'}
              locale="es-AR"
              minimumDate={
                campoFechaFiltro === 'hasta' && fechaDesdeFiltro
                  ? fechaDesdeClave(fechaDesdeFiltro)
                  : undefined
              }
              maximumDate={
                campoFechaFiltro === 'desde' && fechaHastaFiltro
                  ? fechaDesdeClave(fechaHastaFiltro)
                  : undefined
              }
              onChange={(_evento, seleccion) => {
                if (seleccion) setFechaTemporalFiltro(seleccion);
              }}
            />

            <View style={estilosAlerta.accionesFiltroFecha}>
              <BotonAccion
                label="Cancelar"
                onPress={() => setCampoFechaFiltro(null)}
                variante="secundario"
              />
              <BotonAccion
                label="Aplicar"
                onPress={confirmarFechaFiltro}
                variante="principal"
              />
            </View>
          </HojaInferior>
        </View>
      </Modal>

      <Modal
        visible={grupoSeleccionado !== null}
        transparent
        animationType="none"
        onRequestClose={() => setGrupoSeleccionado(null)}
      >
        <View style={estilosAlerta.fondoModal}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar detalle de alertas"
            onPress={() => setGrupoSeleccionado(null)}
            style={StyleSheet.absoluteFill}
          />

          <HojaInferior
            visible={grupoSeleccionado !== null}
            onCerrar={() => setGrupoSeleccionado(null)}
            style={estilosAlerta.hojaDetalleAlertas}
          >
            {grupoSeleccionado ? (
              <>
                <View style={estilosAlerta.cabeceraDetalleAlertas}>
                  <View style={estilosAlerta.textosDetalleAlertas}>
                    <Text style={estilosAlerta.tituloDetalleAlertas}>
                      Solicitudes recibidas
                    </Text>

                    <Text
                      numberOfLines={1}
                      style={estilosAlerta.rutaDetalleAlertas}
                    >
                      {grupoSeleccionado.origen} → {grupoSeleccionado.destino}
                    </Text>

                    {grupoSeleccionado.eventoNombre ? (
                      <Text
                        numberOfLines={1}
                        style={estilosAlerta.eventoDetalleAlertas}
                      >
                        {grupoSeleccionado.eventoNombre}
                      </Text>
                    ) : null}
                  </View>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Cerrar detalle"
                    onPress={() => setGrupoSeleccionado(null)}
                    style={estilosAlerta.botonIcono}
                  >
                    <Icono nombre="x" tamano={19} color={colors.textMuted} />
                  </Pressable>
                </View>

                <Text style={estilosAlerta.totalDetalleAlertas}>
                  {grupoSeleccionado.cantidadAlertas}{' '}
                  {grupoSeleccionado.cantidadAlertas === 1
                    ? 'alerta'
                    : 'alertas'}
                </Text>

                <ScrollView
                  style={estilosAlerta.listaDetalleAlertas}
                  contentContainerStyle={estilosAlerta.listaDetalleAlertasContenido}
                  showsVerticalScrollIndicator={false}
                >
                  {grupoSeleccionado.alertas.map(alerta => (
                    <View
                      key={alerta.id}
                      style={estilosAlerta.filaDetalleAlerta}
                    >
                      <View style={estilosAlerta.cabeceraFilaDetalle}>
                        <Text
                          numberOfLines={1}
                          style={estilosAlerta.nombrePasajeroDetalle}
                        >
                          {alerta.pasajero_nombre?.trim() || 'Pasajero'}
                        </Text>

                        <Text style={estilosAlerta.cantidadPasajerosDetalle}>
                          {alerta.cantidad_pasajeros ?? 1}{' '}
                          {(alerta.cantidad_pasajeros ?? 1) === 1
                            ? 'lugar'
                            : 'lugares'}
                        </Text>
                      </View>

                      <Text style={estilosAlerta.fechaCreacionDetalle}>
                        Solicitó · {fechaCreacionAlerta(alerta.creado)}
                      </Text>

                      <Text style={estilosAlerta.salidaDetalle}>
                        Salida · {fechaDeAlerta(alerta.fecha_salida)}
                        {alerta.hora_salida
                          ? ` · ${alerta.hora_salida}`
                          : ' · Horario flexible'}
                      </Text>
                    </View>
                  ))}
                </ScrollView>
              </>
            ) : null}
          </HojaInferior>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const estilosAlerta = StyleSheet.create({
  pantalla: {
    flex: 1,
    backgroundColor: colors.background,
  },
  contenedor: {
    flex: 1,
    paddingHorizontal: spacing.lg,
  },
  contenidoScroll: {
    flexGrow: 1,
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    gap: spacing.md,
  },

  // Campos opcionales compactos.
  bloqueOpcional: {
    marginTop: spacing.xs,
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    gap: spacing.xs,
  },
  filaOpcionalCabecera: {
    minHeight: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  etiqueta: {
    color: colors.textMuted,
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '800',
    letterSpacing: 0.65,
  },
  opcional: {
    color: colors.textMuted,
    fontWeight: '500',
    letterSpacing: 0.2,
  },
  campoHorario: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  iconoHorario: {
    width: 31,
    height: 31,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
  },
  horaElegidaTexto: {
    flex: 1,
    color: colors.ink,
    fontSize: 13,
    fontWeight: '700',
  },
  selectorHoraNativo: {
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xs,
  },
  quitarHora: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: spacing.xs,
  },
  quitarHoraTexto: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  errorHorario: {
    color: colors.danger,
    fontSize: 12,
    lineHeight: 17,
  },
  eventoSeleccionado: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: 12,
    borderWidth: 1.5,
    backgroundColor: '#FFF7ED',
    borderColor: '#EA580C',
    boxShadow: '0px 0px 0px 3px rgba(234, 88, 12, 0.05)',
  },
  eventoTexto: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  eventoNombre: {
    color: colors.ink,
    fontSize: 13,
    fontWeight: '800',
  },
  eventoUbicacion: {
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 15,
  },
  campoEvento: {
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  inputEvento: {
    flex: 1,
    color: colors.ink,
    minHeight: 46,
    fontSize: 13,
  },
  listaEventos: {
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  filaEvento: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  iconoEvento: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
    backgroundColor: colors.primarySoft,
  },
  ayuda: {
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 15,
  },

  // Avisos y botones.
  avisoFaltantes: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.dangerBg,
  },
  avisoFaltantesTexto: {
    flex: 1,
    color: colors.danger,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '700',
  },
  botonPublicar: {
    minHeight: dimensions.buttonHeight,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.primaryAction,
  },
  botonPublicarInactivo: {
    opacity: 0.45,
  },
  footerPublicar: {
    paddingTop: spacing.sm,
    paddingBottom: spacing.lg,
    gap: spacing.xs,
    backgroundColor: colors.background,
  },
  ayudaPublicar: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
    textAlign: 'center',
  },
  botonPublicarTexto: {
    color: colors.onPrimary,
    fontSize: 15,
    fontWeight: '800',
  },
  botonNuevaAlerta: {
    minHeight: dimensions.buttonHeight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.primaryAction,
  },
  botonNuevaAlertaTexto: {
    color: colors.onPrimary,
    fontSize: 15,
    fontWeight: '800',
  },
  presionado: {
    opacity: 0.78,
    transform: [{ scale: 0.99 }],
  },
  botonIcono: {
    width: dimensions.touchTarget,
    height: dimensions.touchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Confirmación de publicación.
  confirmacion: {
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.successBg,
    borderWidth: 1,
    borderColor: colors.successSoftBorder,
    gap: spacing.md,
  },
  confirmacionCabecera: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  confirmacionIcono: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  textosFormulario: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  confirmacionTitulo: {
    color: colors.success,
    fontSize: 16,
    fontWeight: '800',
  },
  subtituloFormulario: {
    ...typography.caption,
    color: colors.textMuted,
  },
  confirmacionRuta: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
  },
  accionesAlerta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    alignItems: 'center',
  },

  // Listado de alertas para conductores.
  busquedaConductor: {
    minHeight: dimensions.controlHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  inputBusqueda: {
    flex: 1,
    minHeight: dimensions.controlHeight,
    color: colors.ink,
    fontSize: 14,
  },
  botonLimpiarBusqueda: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  filtrosFechas: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  filtroFecha: {
    flex: 1,
    minWidth: 0,
    minHeight: 56,
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  filtroFechaEtiqueta: {
    color: colors.textMuted,
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  filtroFechaValor: {
    color: colors.ink,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
  },
  limpiarFiltros: {
    alignSelf: 'flex-end',
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.xs,
  },
  limpiarFiltrosTexto: {
    color: colors.primaryDark,
    fontSize: 12,
    fontWeight: '800',
  },
  encabezadoResultados: {
    gap: 2,
    marginTop: spacing.xs,
  },
  seccionTitulo: {
    color: colors.ink,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '800',
    marginTop: spacing.xs,
  },
  resumenResultados: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
  },
  tarjetaGrupo: {
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    gap: spacing.sm,
  },
  tarjetaGrupoPresionada: {
    opacity: 0.84,
    transform: [{ scale: 0.995 }],
  },
  cabeceraGrupo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  rutaGrupo: {
    flex: 1,
    minWidth: 0,
    color: colors.ink,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '800',
  },
  cantidadGrupo: {
    flexShrink: 0,
    minHeight: 29,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
  },
  cantidadGrupoTexto: {
    color: colors.primaryDark,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '800',
  },
  eventoGrupo: {
    gap: 1,
    paddingTop: 2,
  },
  eventoGrupoTexto: {
    color: colors.primaryDark,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '800',
  },
  ubicacionEventoGrupo: {
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 15,
  },
  demandaGrupo: {
    gap: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  demandaGrupoEtiqueta: {
    color: colors.textMuted,
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.6,
    fontWeight: '800',
  },
  diaDemanda: {
    gap: 2,
  },
  diaDemandaTitulo: {
    color: colors.ink,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '700',
  },
  diaDemandaHorarios: {
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 16,
  },
  pieGrupo: {
    minHeight: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: spacing.xs,
  },
  verAlertasGrupo: {
    color: colors.primaryDark,
    fontSize: 12,
    fontWeight: '800',
  },
  cargando: {
    minHeight: 120,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },

  // Alertas individuales del pasajero.
  tarjetaAlerta: {
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    gap: spacing.sm,
  },
  cabeceraAlerta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  iconoRuta: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
    backgroundColor: colors.primarySoft,
  },
  titulosAlerta: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  rutaAlerta: {
    color: colors.ink,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '800',
  },
  metaAlerta: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
    textTransform: 'capitalize',
  },
  badgeEstado: {
    minHeight: 28,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  badge_activa: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primarySoftBorder,
  },
  badge_cancelada: {
    backgroundColor: colors.dangerBg,
    borderColor: colors.dangerBorder,
  },
  badge_vencida: {
    backgroundColor: colors.neutralSoftBg,
    borderColor: colors.border,
  },
  badgeEstadoTexto: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '800',
  },
  badgeTexto_activa: {
    color: colors.primaryDark,
  },
  badgeTexto_cancelada: {
    color: colors.danger,
  },
  badgeTexto_vencida: {
    color: colors.textMuted,
  },
  datoAlerta: {
    minHeight: 25,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  datoAlertaTexto: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
    flexShrink: 1,
  },
  pasajeroAlerta: {
    color: colors.ink,
    fontSize: 12,
    fontWeight: '700',
  },
  accionAlerta: {
    minHeight: dimensions.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.background,
  },
  accionAlertaTexto: {
    color: colors.primaryDark,
    fontSize: 12,
    fontWeight: '800',
  },

  // Modales.
  fondoModal: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: colors.overlayDialog,
  },
  hojaLocalidad: {
    maxHeight: '82%',
    minHeight: 360,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.sheetBackground,
  },
  modalTituloFila: {
    minHeight: dimensions.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  modalTitulo: {
    color: colors.ink,
    fontSize: 18,
    fontWeight: '800',
  },
  hojaFiltroFecha: {
    maxHeight: '72%',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    backgroundColor: colors.sheetBackground,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  },
  tituloModalFecha: {
    color: colors.ink,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '800',
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.sm,
  },
  accionesFiltroFecha: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
    paddingTop: spacing.sm,
  },
  hojaDetalleAlertas: {
    maxHeight: '82%',
    minHeight: 300,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    backgroundColor: colors.sheetBackground,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  },
  cabeceraDetalleAlertas: {
    minHeight: 66,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  textosDetalleAlertas: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  tituloDetalleAlertas: {
    color: colors.ink,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '800',
  },
  rutaDetalleAlertas: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
  },
  eventoDetalleAlertas: {
    color: colors.primaryDark,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
  },
  totalDetalleAlertas: {
    color: colors.textMuted,
    fontSize: 12,
    lineHeight: 17,
    paddingBottom: spacing.xs,
  },
  listaDetalleAlertas: {
    maxHeight: 480,
  },
  listaDetalleAlertasContenido: {
    gap: spacing.sm,
    paddingBottom: spacing.md,
  },
  filaDetalleAlerta: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    gap: 4,
  },
  cabeceraFilaDetalle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  nombrePasajeroDetalle: {
    flex: 1,
    minWidth: 0,
    color: colors.ink,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '800',
  },
  cantidadPasajerosDetalle: {
    color: colors.primaryDark,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '800',
  },
  fechaCreacionDetalle: {
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 16,
  },
  salidaDetalle: {
    color: colors.ink,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
  },
  previsualizacion: {
    marginTop: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: '#E2E5E9',
    backgroundColor: '#F0F1F3',
    gap: spacing.xs,
  },

  previsualizacionTitulo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.xs,
  },

  previsualizacionTexto: {
    color: colors.ink,
    fontSize: 13,
    lineHeight: 22,
  },
  previsualizacionEtiqueta: {
    color: colors.ink,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
    letterSpacing: 0,
  },
  botonCopiarResumen: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: '#E5E6E8',
  },

  botonCopiarResumenPresionado: {
    opacity: 0.65,
    transform: [{ scale: 0.94 }],
  },
  confirmacionCopiadoTexto: {
    color: colors.success,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '700',
    marginTop: spacing.xs,
  },
  contenedorToastCopiado: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 90,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000,
    elevation: 10,
  },

  avisoCopiado: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: 12,
    backgroundColor: '#262626ff',
  },

  avisoCopiadoTexto: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  iconoEventoSeleccionado: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: '#FFEDD5',
  },

  eventoNombreSeleccionado: {
    color: colors.ink,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  botonQuitarEvento: {
    width: dimensions.touchTarget,
    height: dimensions.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: 'transparent',
  },

  botonQuitarEventoActivo: {
    backgroundColor: 'rgba(51, 65, 85, 0.10)',
  },
  fondoHorarioAnimado: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderWidth: 1,
    borderRadius: radius.md,
  },

  fondoHorarioAnimadoSeleccionado: {
    boxShadow: '0px 0px 0px 3px rgba(234, 88, 12, 0.05)',
  },

  iconoHorarioSeleccionado: {
    backgroundColor: '#FFEDD5',
    borderRadius: 9,
  },

  horaElegidaTextoSeleccionada: {
    fontWeight: '600',
  },
  badgeTipoAlerta: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: '#F0D9C5',
    backgroundColor: '#FFF7ED',
  },

  badgeTipoAlertaTexto: {
    color: '#9A4A0B',
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '600',
  },
});