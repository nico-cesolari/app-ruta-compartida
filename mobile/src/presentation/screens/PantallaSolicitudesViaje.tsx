// Archivo: mobile/src/presentation/screens/PantallaSolicitudesViaje.tsx
/** Publicación y seguimiento de alertas de viaje para pasajeros y conductores. */
import { localidadVisible } from '../../core/utils/localidad';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertaBuscarAutoSvg } from '../components/AlertaBuscarAutoSvg';
import { estilosAlerta } from '../styles/PantallaSolicitudesViaje.styles';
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
import * as Haptics from 'expo-haptics';
import DateTimePicker from '@react-native-community/datetimepicker';

import { colors, spacing } from '../../core/theme/theme';
import type { LocalidadArgentina } from '../../modules/localidades';
import type { Evento } from '../../modules/eventos';
import { sameRoute } from '../../core/utils/localidad';
import { limitarCaracteresUnicode } from '../utils/TextoUnicode';
import { buildWhatsAppMessage } from '../../core/utils/MensajeAlertaRutaWhatsapp';

import type { BorradorAlertaRuta } from '../navigation/TiposNavegacion';
import { useIdioma } from '../context/IdiomaContext';
import { BotonAccion } from '../components/BotonAccion';
import { EstadoVacio } from '../components/EstadoVacio';
import { ErrorBanner } from '../components/errors/BannerError';
import { Icono } from '../components/Icono';
import { Encabezado } from '../components/Encabezado';
import type { SeleccionFechas } from '../components/CalendarPicker';
import { HojaInferior } from '../components/HojaInferior';
import { ModalSelectorRutaCompartido } from '../components/inicio/ModalSelectorRutaCompartido';
import { FormularioRutaCompartido } from '../components/inicio/FormularioRutaCompartido';
import { SkeletonAlertasDemanda } from '../components/SkeletonContenido';
import { TarjetaAlertaIndividual } from '../components/alertas/TarjetaAlertaIndividual';
import { TarjetaGrupoAlertasDemanda } from '../components/alertas/TarjetaGrupoAlertasDemanda';
import { ModalDetalleAlertasDemanda } from '../components/alertas/ModalDetalleAlertasDemanda';
import type { AlertaRuta } from '../utils/TiposSolicitudesViaje';

import { styles as estilosInicio } from '../styles/PantallaInicio.styles';
import { busqueda as estilosBusqueda } from '../styles/BusquedaPasajero.styles';

import { useServiciosSolicitudesViaje } from '../hooks/useServiciosSolicitudesViaje';
import { useLocalidadesRecientes } from '../hooks/useLocalidadesRecientes';
import { useUbicacionActualFormularioRuta } from '../hooks/useUbicacionActualFormularioRuta';
import { useServiciosUbicacionActualFormularioRuta } from '../hooks/useServiciosUbicacionActualFormularioRuta';
import { abrirCompositorWhatsapp } from '../utils/AbrirCompositorWhatsapp';
import {
  agruparAlertasPorDemanda,
  filtrarAlertasPorBusquedaYFecha,
  partesFechaCordoba,
  fechaActualCordoba,
  fechaDeAlerta,
  fechaSoloDia,
  localidadParaRepetir,
  enlaceAlerta,
  fechaParaSelectorHora,
  fechaDesdeClave,
  claveDesdeFecha,
  etiquetaFechaFiltro,
  type GrupoAlertasDemanda,
} from '../utils/SolicitudesViaje.utils';

type CampoFechaFiltro = 'desde' | 'hasta';

interface Props {
  onVolver: () => void;
  esConductor: boolean;
  borradorInicial?: BorradorAlertaRuta;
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
  const serviciosUbicacionActual = useServiciosUbicacionActualFormularioRuta();
  const ubicacionActual = useUbicacionActualFormularioRuta({
    servicios: serviciosUbicacionActual,
    localidadContraria: destino,
    onSeleccionarOrigen: localidad => {
      setOrigen(localidad);
      setLocalidadEditando(null);
      setFaltantes([]);
      setError(null);
    },
    onError: () => setLocalidadEditando('origen'),
  });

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
    setLocalidadEditando(null);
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
              setBusquedaEvento(limitarCaracteresUnicode(valor, 120));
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
            <View style={{ gap: spacing.xs, marginTop: -spacing.lg }}>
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
                usandoUbicacion={ubicacionActual.usandoUbicacion}
                onUsarUbicacionActual={() => { void ubicacionActual.usarUbicacionActual(); }}
                onEditarOrigen={() => setLocalidadEditando('origen')}
                onEditarDestino={() => setLocalidadEditando('destino')}
                onIntercambiar={intercambiarRuta}
                mostrarUbicacionRapida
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
                  onChangeText={valor => setBusqueda(limitarCaracteresUnicode(valor, 100))}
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
                <SkeletonAlertasDemanda cantidad={3} modo="grupos" />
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
                  <TarjetaGrupoAlertasDemanda key={grupo.clave} grupo={grupo} onPress={setGrupoSeleccionado} />
                ))
              )}
            </>
          ) : (
            <>
              {alertas.length > 0 && !formularioAbierto ? (
                <>
                  <Text style={estilosAlerta.seccionTitulo}>Tus alertas</Text>
                  {alertas.map(alerta => (
                    <TarjetaAlertaIndividual
                      key={alerta.id}
                      alerta={alerta}
                      esConductor={esConductor}
                      cancelando={cancelandoId === alerta.id}
                      onCompartir={seleccionada => { void compartirAlerta(seleccionada); }}
                      onRepetir={repetirAlerta}
                      onCancelar={cancelarAlerta}
                    />
                  ))}
                </>
              ) : null}

              {cargando && alertas.length === 0 && !formularioAbierto ? (
                <SkeletonAlertasDemanda cantidad={3} modo="personales" />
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

      <ModalSelectorRutaCompartido
        localidadEditando={localidadEditando}
        setLocalidadEditando={setLocalidadEditando}
        origenSeleccionado={origen}
        destinoSeleccionado={destino}
        onSeleccionarLocalidad={(extremo, localidad) => seleccionarLocalidadAlerta(localidad, extremo)}
        sugerenciasIniciales={localidadesRecientes}
        usandoUbicacion={ubicacionActual.usandoUbicacion}
        usarUbicacionActual={ubicacionActual.usarUbicacionActual}
        errorUbicacion={ubicacionActual.errorUbicacion}
        setErrorUbicacion={ubicacionActual.setErrorUbicacion}
        ubicacionUsuario={ubicacionActual.ubicacionUsuario}
        desplazamientoRechazoRuta={desplazamientoRechazoRuta}
      />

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

      <ModalDetalleAlertasDemanda
        grupo={grupoSeleccionado}
        onCerrar={() => setGrupoSeleccionado(null)}
      />
    </SafeAreaView>
  );
}

