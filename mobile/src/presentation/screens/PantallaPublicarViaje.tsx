// Archivo: mobile/src/presentation/screens/PantallaPublicarViaje.tsx
/** Coordina las pantallas completas para crear y publicar viajes. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import Constants from 'expo-constants';
import { colors, radius, spacing } from '../../core/theme/design-system';
import { crearDeepLinkViajesCompartidos, crearUrlWebViajesCompartidos } from '../../core/utils/enlacesViajesCompartidos';
import { combinarNombresEventosWhatsapp } from '../../core/utils/MensajeCompartirViajeWhatsapp';
import type { ViajeDto, VehiculoConductorDto } from '../../data/datasources/ViajesApi';
import { decodificarPolyline, type RutaAlternativaPublicacionDto } from '../../modules/viajes';
import type { LocalidadArgentina } from '../../modules/localidades';
import { normalizarLocalidad } from '../../core/utils/localidad';
import { CalendarPicker } from '../components/CalendarPicker';
import { Encabezado } from '../components/Encabezado';
import { ScreenContainer } from '../components/ScreenContainer';
import { BotonPrincipal } from '../components/BotonPrincipal';
import { Icono } from '../components/Icono';
import { SkeletonVehiculos } from '../components/SkeletonContenido';
import { TarjetaViajePublicado } from '../components/publicacion/TarjetaViajePublicado';
import { PasoRutaPublicacion } from '../components/publicacion/PasoRutaPublicacion';
import { PasoVehiculoPrecioPublicacion } from '../components/publicacion/PasoVehiculoPrecioPublicacion';
import { PasoCondicionesViajePublicacion } from '../components/publicacion/PasoCondicionesViajePublicacion';
import { MapaAlternativasPublicacion } from '../components/publicacion/MapaAlternativasPublicacion';
import { ParadasSugeridasPublicacion } from '../components/publicacion/ParadasSugeridasPublicacion';
import { MisVehiculosScreen } from './PantallaMisVehiculos';
import { ModalesPublicacion } from '../components/publicacion/ModalesPublicacion';
import { useServiciosPublicarViaje } from '../hooks/useServiciosPublicarViaje';
import { useConfiguracionMonedaPublicacion } from '../hooks/useConfiguracionMonedaPublicacion';
import { useReferenciaPrecioPublicacion } from '../hooks/useReferenciaPrecioPublicacion';
import { useEventosPublicacion } from '../hooks/useEventosPublicacion';
import { usePublicarViaje } from '../hooks/usePublicarViaje';
import { useProgramacionPublicacion } from '../hooks/useProgramacionPublicacion';
import { useConfiguracionVehiculoPublicacion } from '../hooks/useConfiguracionVehiculoPublicacion';
import { useDetallesAdicionalesPublicacion } from '../hooks/useDetallesAdicionalesPublicacion';
import { useCompartirViajePublicado } from '../hooks/useCompartirViajePublicado';
import { useRutaPublicacion, type ExtremoRuta } from '../hooks/useRutaPublicacion';
import type { MetodoPagoViaje } from '../utils/ConstruirSolicitudPublicarViaje';
import { sugerirParadasSobreRecorrido } from '../utils/SugerirParadasRecorridoPublicacion';
import { resolverVehiculoSeleccionado, vehiculoDisponibleParaPublicar } from '../utils/ResolverVehiculoSeleccionado';
import { validarRutaPublicacion } from '../utils/ValidarPublicacionViaje';
import { styles } from '../styles/PantallaPublicarViaje.styles';

type PantallaPublicacion = 'origen' | 'destino' | 'alternativas' | 'paradas' | 'fechas' | 'vehiculo' | 'condiciones';

interface Props {
  onVolver: () => void;
  onPublicado: () => void;
}

function fechaLocalActual(): string {
  const fecha = new Date();
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return anio + '-' + mes + '-' + dia;
}

function etiquetaFecha(fecha: string): string {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  if (!partes) return fecha;
  const date = new Date(Number(partes[1]), Number(partes[2]) - 1, Number(partes[3]), 12);
  return date.toLocaleDateString('es-AR', {
    weekday: 'short', day: 'numeric', month: 'short',
  }).replace('.', '');
}

export function PublicarViajeScreen({ onVolver, onPublicado }: Props) {
  const servicios = useServiciosPublicarViaje();
  const moneda = useConfiguracionMonedaPublicacion(servicios.obtenerConfiguracionMoneda);
  const programacion = useProgramacionPublicacion();
  const vehiculo = useConfiguracionVehiculoPublicacion();
  const {
    fechaDia,
    fechasSeleccionadas,
    setFechasSeleccionadas,
    horaSalida,
    horaSelectorVisible,
    setHoraSelectorVisible,
    horaTemporal,
    setHoraTemporal,
    abrirSelectorHora,
    confirmarHora,
  } = programacion;
  const ruta = useRutaPublicacion();
  const [direccionOrigen, setDireccionOrigen] = useState('');
  const [direccionDestino, setDireccionDestino] = useState('');
  const {
    origenTipo,
    destinoTipo,
    origenLocalidad,
    destinoLocalidad,
    origenEvento,
    destinoEvento,
  } = ruta;
  const nombreOrigen = origenTipo === 'evento'
    ? origenEvento?.ubicacion || origenEvento?.nombre || ''
    : origenLocalidad?.etiqueta || origenLocalidad?.nombre || '';
  const nombreDestino = destinoTipo === 'evento'
    ? destinoEvento?.ubicacion || destinoEvento?.nombre || ''
    : destinoLocalidad?.etiqueta || destinoLocalidad?.nombre || '';
  const nombreOrigenParaRuta = origenTipo === 'lugar' && origenLocalidad && direccionOrigen.trim()
    ? `${direccionOrigen.trim()}, ${origenLocalidad.etiqueta || origenLocalidad.nombre}, Argentina`
    : nombreOrigen;
  const nombreDestinoParaRuta = destinoTipo === 'lugar' && destinoLocalidad && direccionDestino.trim()
    ? `${direccionDestino.trim()}, ${destinoLocalidad.etiqueta || destinoLocalidad.nombre}, Argentina`
    : nombreDestino;
  const idOrigenPrecio = origenTipo === 'evento' ? origenEvento?.id : origenLocalidad?.id;
  const idDestinoPrecio = destinoTipo === 'evento' ? destinoEvento?.id : destinoLocalidad?.id;

  const {
    tipoVehiculo,
    setTipoVehiculo,
    vehiculoId,
    setVehiculoId,
    asientos,
    setAsientos,
    asientosNoDisponibles,
    setAsientosNoDisponibles,
    asientosOcupadosConductor,
    setAsientosOcupadosConductor,
    precio,
    setPrecio,
    metodosPagoSeleccionados,
    alternarMetodoPago: alternarMetodoPagoBorrador,
  } = vehiculo;

  const { precioReferencia, consultandoPrecioReferencia } = useReferenciaPrecioPublicacion({
    origenId: idOrigenPrecio,
    destinoId: idDestinoPrecio,
    origen: nombreOrigen,
    destino: nombreDestino,
    habilitada: Boolean(
      nombreOrigen && nombreDestino && moneda.configuracion
      && vehiculo.vehiculoId && Number(vehiculo.asientos) > 0,
    ),
    monedaCodigo: moneda.configuracion?.codigo ?? 'ARS',
    capacidadPasajeros: vehiculo.vehiculoId ? Number(vehiculo.asientos) : null,
    buscarViajes: servicios.buscarViajes,
  });

  const [vehiculosConductor, setVehiculosConductor] = useState<VehiculoConductorDto[]>([]);
  const [cargandoVehiculos, setCargandoVehiculos] = useState(true);
  const [errorVehiculos, setErrorVehiculos] = useState<string | null>(null);
  const [selectorVehiculosAbierto, setSelectorVehiculosAbierto] = useState(false);
  const [viajePublicado, setViajePublicado] = useState<ViajeDto | null>(null);
  const [cantidadViajesPublicados, setCantidadViajesPublicados] = useState(1);
  const [pantallaActual, setPantallaActual] = useState<PantallaPublicacion>('origen');
  const [rutasAlternativas, setRutasAlternativas] = useState<RutaAlternativaPublicacionDto[]>([]);
  const [rutaSeleccionadaId, setRutaSeleccionadaId] = useState<string | null>(null);
  const [rutaPolyline, setRutaPolyline] = useState<string | null>(null);
  const [coordenadasRuta, setCoordenadasRuta] = useState<{
    origenLatitud: number;
    origenLongitud: number;
    destinoLatitud: number;
    destinoLongitud: number;
  } | null>(null);
  const [rutasCargando, setRutasCargando] = useState(false);
  const [errorRutas, setErrorRutas] = useState<string | null>(null);
  const [reservaAutomatica, setReservaAutomatica] = useState(false);
  const [errorOrigen, setErrorOrigen] = useState('');
  const [errorDestino, setErrorDestino] = useState('');
  const [errorDireccionOrigen, setErrorDireccionOrigen] = useState('');
  const [errorDireccionDestino, setErrorDireccionDestino] = useState('');
  const [aviso, setAviso] = useState<{ titulo: string; mensaje: string; tipo: 'advertencia' | 'error' }>({ titulo: '', mensaje: '', tipo: 'advertencia' });
  const [avisoVisible, setAvisoVisible] = useState(false);
  const [tecladoVisible, setTecladoVisible] = useState(false);
  const montadoRef = useRef(false);
  const versionCargaVehiculosRef = useRef(0);
  const vehiculoSeleccionadoRef = useRef<string | null>(null);
  const scrollPublicacionRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const mostrarAviso = useCallback((
    titulo: string,
    mensaje: string,
    tipo: 'advertencia' | 'error' = 'advertencia',
  ) => {
    setAviso({ titulo, mensaje, tipo });
    setAvisoVisible(true);
  }, []);

  const cargarVehiculosConductor = useCallback(async () => {
    const version = ++versionCargaVehiculosRef.current;
    if (montadoRef.current) {
      setCargandoVehiculos(true);
      setErrorVehiculos(null);
    }
    try {
      const lista = await servicios.listarVehiculosConductor();
      if (!montadoRef.current || version !== versionCargaVehiculosRef.current) return;
      const activos = lista.filter(item => item.estado === 'activo');
      setVehiculosConductor(activos);
      const seleccionado = resolverVehiculoSeleccionado(activos, vehiculoSeleccionadoRef.current);
      const seleccionadoId = seleccionado?.id ?? null;
      vehiculoSeleccionadoRef.current = seleccionadoId;
      setVehiculoId(seleccionadoId);
      if (seleccionado) {
        setTipoVehiculo(seleccionado.tipo_vehiculo);
        setAsientos(String(seleccionado.asientos_pasajeros ?? 4));
      }
    } catch (error) {
      if (!montadoRef.current || version !== versionCargaVehiculosRef.current) return;
      setErrorVehiculos(error instanceof Error ? error.message : 'No se pudieron cargar tus vehículos.');
      setVehiculosConductor([]);
      vehiculoSeleccionadoRef.current = null;
      setVehiculoId(null);
    } finally {
      if (montadoRef.current && version === versionCargaVehiculosRef.current) {
        setCargandoVehiculos(false);
      }
    }
  }, [servicios, setVehiculoId, setTipoVehiculo, setAsientos]);

  useEffect(() => {
    montadoRef.current = true;
    void cargarVehiculosConductor();
    return () => {
      montadoRef.current = false;
      versionCargaVehiculosRef.current += 1;
    };
  }, [cargarVehiculosConductor]);

  useEffect(() => {
    const mostrar = Keyboard.addListener('keyboardDidShow', () => setTecladoVisible(true));
    const ocultar = Keyboard.addListener('keyboardDidHide', () => setTecladoVisible(false));
    return () => {
      mostrar.remove();
      ocultar.remove();
    };
  }, []);

  useEffect(() => {
    scrollPublicacionRef.current?.scrollTo({ y: 0, animated: false });
  }, [pantallaActual]);

  const detalles = useDetallesAdicionalesPublicacion(mostrarAviso);
  const {
    descripcion,
    setDescripcion,
    paradasViaje,
    aceptaPaquetes,
    setAceptaPaquetes,
    aceptaMascotas,
    setAceptaMascotas,
    condicionesMascotas,
    setCondicionesMascotas,
    aceptaEquipaje,
    setAceptaEquipaje,
    aceptaBebes,
    setAceptaBebes,
    condicionesBebes,
    setCondicionesBebes,
  } = detalles;

  const {
    posterRef,
    compartiendo,
    compartir: compartirAfiche,
    compartirEnlace,
  } = useCompartirViajePublicado((titulo, mensaje) => mostrarAviso(titulo, mensaje, 'error'));

  const dominioEnlaces = (
    Constants.expoConfig?.extra?.appLinks as { domain?: string } | undefined
  )?.domain?.trim() ?? '';
  const enlaceViajePublicado = useMemo(() => {
    if (!viajePublicado?.id) return null;
    return crearUrlWebViajesCompartidos(dominioEnlaces, [viajePublicado.id])
      ?? crearDeepLinkViajesCompartidos([viajePublicado.id]);
  }, [dominioEnlaces, viajePublicado?.id]);

  const selectorEventos = useEventosPublicacion({
    servicios,
    mostrarAviso,
    onSeleccionar: (extremo, evento) => {
      setErrorOrigen('');
      setErrorDestino('');
      if (extremo === 'origen') {
        setDireccionOrigen('');
        setErrorDireccionOrigen('');
      } else {
        setDireccionDestino('');
        setErrorDireccionDestino('');
      }
      ruta.seleccionarEvento(extremo, evento);
      setRutaPolyline(null);
      setCoordenadasRuta(null);
      setRutaSeleccionadaId(null);
      setRutasAlternativas([]);
    },
  });

  const {
    guardando,
    erroresCampos,
    actualizarErrores,
    validarPaso,
    publicar,
  } = usePublicarViaje({
    datos: {
      fechaDia,
      fechasSeleccionadas,
      horaSalida,
      origenTipo,
      destinoTipo,
      origenLocalidad,
      destinoLocalidad,
      origenEvento,
      destinoEvento,
      origenDireccion: direccionOrigen,
      destinoDireccion: direccionDestino,
      coordenadasRuta,
      tipoVehiculo,
      vehiculoId,
      asientos,
      asientosNoDisponibles,
      asientosOcupadosConductor,
      precio,
      monedaCodigo: moneda.configuracion?.codigo,
      monedaDecimales: moneda.configuracion?.decimales ?? 2,
      descripcion,
      aceptaPaquetes,
      aceptaEquipaje,
      aceptaMascotas,
      condicionesMascotas,
      aceptaBebes,
      condicionesBebes,
      metodosPagoSeleccionados,
      paradas: paradasViaje,
      reservaAutomatica,
      rutaPolyline,
    },
    publicarViaje: servicios.publicarViaje,
    publicarViajes: servicios.publicarViajes,
    onPublicado: (viaje, cantidad = 1) => {
      setCantidadViajesPublicados(cantidad);
      setViajePublicado(viaje);
    },
    onError: (titulo, mensaje) => mostrarAviso(titulo, mensaje, 'error'),
    onPasoConError: paso => setPantallaActual(paso === 1 ? 'fechas' : paso === 2 ? 'vehiculo' : 'condiciones'),
  });

  const seleccionarVehiculoRegistrado = (id: string) => {
    const seleccionado = vehiculosConductor.find(item => item.id === id);
    if (!seleccionado || !vehiculoDisponibleParaPublicar(seleccionado)) return;
    vehiculoSeleccionadoRef.current = id;
    actualizarErrores(actuales => ({ ...actuales, vehiculo: '' }));
    setVehiculoId(id);
    setTipoVehiculo(seleccionado.tipo_vehiculo);
    setAsientos(String(seleccionado.asientos_pasajeros ?? 1));
    setAsientosNoDisponibles([]);
    setAsientosOcupadosConductor([]);
    setSelectorVehiculosAbierto(false);
  };

  const actualizarVehiculoFlota = useCallback((vehiculoActualizado?: VehiculoConductorDto) => {
    if (!vehiculoActualizado) {
      void cargarVehiculosConductor();
      return;
    }
    const restantes = vehiculosConductor.filter(item => item.id !== vehiculoActualizado.id);
    const siguientes = vehiculoActualizado.estado === 'activo'
      ? [...restantes, vehiculoActualizado]
      : restantes;
    setVehiculosConductor(siguientes);
    const seleccionado = resolverVehiculoSeleccionado(siguientes, vehiculoSeleccionadoRef.current);
    const seleccionadoId = seleccionado?.id ?? null;
    vehiculoSeleccionadoRef.current = seleccionadoId;
    setVehiculoId(seleccionadoId);
    if (seleccionado) {
      setTipoVehiculo(seleccionado.tipo_vehiculo);
      setAsientos(String(seleccionado.asientos_pasajeros ?? 1));
    }
  }, [cargarVehiculosConductor, setTipoVehiculo, setVehiculoId, setAsientos, vehiculosConductor]);

  const seleccionarLocalidad = (extremo: ExtremoRuta, localidad: LocalidadArgentina, direccion: string) => {
    ruta.seleccionarLocalidad(extremo, localidad);
    setErrorOrigen('');
    setErrorDestino('');
    if (extremo === 'origen') {
      setDireccionOrigen(direccion);
      setErrorDireccionOrigen('');
    } else {
      setDireccionDestino(direccion);
      setErrorDireccionDestino('');
    }
    setRutaPolyline(null);
    setCoordenadasRuta(null);
    setRutaSeleccionadaId(null);
    setRutasAlternativas([]);
  };

  const alternarMetodoPago = (metodo: MetodoPagoViaje) => {
    actualizarErrores(actuales => ({ ...actuales, pago: '' }));
    alternarMetodoPagoBorrador(metodo);
  };

  const consultarAlternativas = async () => {
    setRutasCargando(true);
    setErrorRutas(null);
    setRutasAlternativas([]);
    setRutaSeleccionadaId(null);
    setRutaPolyline(null);
    setCoordenadasRuta(null);
    try {
      const respuesta = await servicios.obtenerRutasAlternativas({
        origen: {
          nombre: nombreOrigenParaRuta,
          latitud: origenTipo === 'lugar' ? origenLocalidad?.latitud : undefined,
          longitud: origenTipo === 'lugar' ? origenLocalidad?.longitud : undefined,
        },
        destino: {
          nombre: nombreDestinoParaRuta,
          latitud: destinoTipo === 'lugar' ? destinoLocalidad?.latitud : undefined,
          longitud: destinoTipo === 'lugar' ? destinoLocalidad?.longitud : undefined,
        },
      });
      if (!respuesta.length) throw new Error('Google Maps no devolvió recorridos para estos puntos.');
      setRutasAlternativas(respuesta);
      setRutaSeleccionadaId(null);
      setRutaPolyline(null);
    } catch (error) {
      setErrorRutas(error instanceof Error ? error.message : 'No se pudieron calcular los recorridos.');
    } finally {
      setRutasCargando(false);
    }
  };

  const avanzarAAlternativas = async () => {
    const errores: Record<string, string> = {};
    if (origenTipo === 'lugar' ? !origenLocalidad : !origenEvento) {
      errores.origen = origenTipo === 'lugar'
        ? 'Elegí una localidad de origen.'
        : 'Seleccioná el evento de salida.';
    }
    if (destinoTipo === 'lugar' ? !destinoLocalidad : !destinoEvento) {
      errores.destino = destinoTipo === 'lugar'
        ? 'Elegí una localidad de destino.'
        : 'Seleccioná el evento de llegada.';
    }
    if (origenTipo === 'lugar' && origenLocalidad && !direccionOrigen.trim()) {
      errores.origenDireccion = 'Elegí el punto exacto en el mapa.';
    }
    if (destinoTipo === 'lugar' && destinoLocalidad && !direccionDestino.trim()) {
      errores.destinoDireccion = 'Elegí el punto exacto en el mapa.';
    }
    if (!Object.keys(errores).length
      && normalizarLocalidad(nombreOrigen) === normalizarLocalidad(nombreDestino)
      && normalizarLocalidad(direccionOrigen) === normalizarLocalidad(direccionDestino)) {
      errores.origen = 'El origen y el destino deben ser distintos.';
      errores.destino = 'El origen y el destino deben ser distintos.';
    }
    setErrorOrigen(errores.origen ?? '');
    setErrorDestino(errores.destino ?? '');
    setErrorDireccionOrigen(errores.origenDireccion ?? '');
    setErrorDireccionDestino(errores.destinoDireccion ?? '');
    if (Object.keys(errores).length) return;
    Keyboard.dismiss();
    setPantallaActual('alternativas');
    await consultarAlternativas();
  };

  const seleccionarRuta = (id: string) => {
    const seleccionada = rutasAlternativas.find(item => item.id === id);
    if (!seleccionada) return;
    setRutaSeleccionadaId(id);
    setRutaPolyline(seleccionada.polyline);
    try {
      const puntos = decodificarPolyline(seleccionada.polyline);
      const origenLatitud = origenTipo === 'lugar' ? origenLocalidad?.latitud : puntos[0]?.latitude;
      const origenLongitud = origenTipo === 'lugar' ? origenLocalidad?.longitud : puntos[0]?.longitude;
      const destinoLatitud = destinoTipo === 'lugar' ? destinoLocalidad?.latitud : puntos[puntos.length - 1]?.latitude;
      const destinoLongitud = destinoTipo === 'lugar' ? destinoLocalidad?.longitud : puntos[puntos.length - 1]?.longitude;
      setCoordenadasRuta(
        origenLatitud !== undefined && origenLongitud !== undefined
        && destinoLatitud !== undefined && destinoLongitud !== undefined
          ? { origenLatitud, origenLongitud, destinoLatitud, destinoLongitud }
          : null,
      );
    } catch {
      setCoordenadasRuta(null);
    }
  };

  const sugerenciasParadas = useMemo(
    () => rutaPolyline
      ? sugerirParadasSobreRecorrido(rutaPolyline, nombreOrigen || 'Origen', nombreDestino || 'Destino')
      : [],
    [rutaPolyline, nombreOrigen, nombreDestino],
  );

  const alternarParada = (nombre: string) => {
    const clave = normalizarLocalidad(nombre);
    const indiceExistente = paradasViaje.findIndex(item => normalizarLocalidad(item) === clave);
    if (indiceExistente >= 0) {
      detalles.eliminarParada(indiceExistente);
      return;
    }
    detalles.agregarParadaNombre(nombre);
  };

  const volverPantallaAnterior = () => {
    Keyboard.dismiss();
    switch (pantallaActual) {
      case 'origen': onVolver(); return;
      case 'destino': setPantallaActual('origen'); return;
      case 'alternativas': setPantallaActual('destino'); return;
      case 'paradas': setPantallaActual('alternativas'); return;
      case 'fechas': setPantallaActual('paradas'); return;
      case 'vehiculo': setPantallaActual('fechas'); return;
      case 'condiciones': setPantallaActual('vehiculo'); return;
    }
  };

  const continuarDesdeFechas = () => {
    if (!validarPaso(1)) return;
    setPantallaActual('vehiculo');
  };

  const erroresTemporalesRuta = validarRutaPublicacion({
    fechaDia,
    horaSalida,
    origenTipo,
    destinoTipo,
    origenLocalidad,
    destinoLocalidad,
    origenEvento,
    destinoEvento,
    origenDireccion: direccionOrigen,
    destinoDireccion: direccionDestino,
  });
  const fechaErronea = erroresCampos.fecha || erroresTemporalesRuta.fecha;
  const horaErronea = erroresCampos.hora || erroresTemporalesRuta.hora;

  const compartirViaje = () => compartirAfiche();
  const compartirEnlaceViaje = () => {
    if (!enlaceViajePublicado) {
      mostrarAviso('Enlace no disponible', 'Configurá el dominio público de la aplicación para compartir este viaje.', 'error');
      return;
    }
    void compartirEnlace(
      enlaceViajePublicado,
      combinarNombresEventosWhatsapp(
        viajePublicado?.origen_tipo === 'evento' ? viajePublicado.origen : null,
        viajePublicado?.destino_tipo === 'evento' ? viajePublicado.destino : null,
      ),
    );
  };

  const cerrarTarjetaCompartir = () => {
    setViajePublicado(null);
    onPublicado();
  };

  const titulos: Record<PantallaPublicacion, { titulo: string; subtitulo?: string }> = {
    origen: { titulo: 'Ingresá tu punto de partida' },
    destino: { titulo: 'Ingresá tu destino' },
    alternativas: { titulo: '¿Cuál es tu recorrido?', subtitulo: 'Elegí el recorrido que vas a hacer.' },
    paradas: { titulo: 'Paradas (opcional)', subtitulo: 'Elegí las localidades por las que vas a pasar.' },
    fechas: { titulo: '¿Cuándo viajás?', subtitulo: 'Elegí los días y la hora de salida.' },
    vehiculo: { titulo: 'Vehículo y precio', subtitulo: 'Elegí el vehículo, los asientos y el precio.' },
    condiciones: { titulo: 'Condiciones del viaje', subtitulo: 'Indicá qué podés transportar.' },
  };

  const botonDeshabilitado = pantallaActual === 'alternativas'
    ? rutasCargando || !rutaSeleccionadaId
    : pantallaActual === 'fechas'
      ? fechasSeleccionadas.length === 0 || Boolean(fechaErronea || horaErronea)
      : pantallaActual === 'vehiculo'
        ? guardando || !moneda.configuracion || cargandoVehiculos
          || !vehiculoId || !vehiculosConductor.some(item => item.id === vehiculoId)
        : pantallaActual === 'condiciones'
          ? guardando
          : pantallaActual === 'origen'
            ? !nombreOrigen || (origenTipo === 'lugar' && !direccionOrigen.trim())
            : pantallaActual === 'destino'
              ? !nombreDestino || (destinoTipo === 'lugar' && !direccionDestino.trim())
              : false;

  const tituloBoton = pantallaActual === 'origen' || pantallaActual === 'destino'
    ? 'Continuar'
    : pantallaActual === 'alternativas'
      ? 'Continuar'
      : pantallaActual === 'paradas'
        ? 'Elegir fechas'
        : pantallaActual === 'fechas'
          ? 'Continuar'
          : pantallaActual === 'vehiculo'
            ? 'Continuar'
            : guardando ? 'Publicando…'
              : 'Publicar ' + (fechasSeleccionadas.length > 1
                ? fechasSeleccionadas.length + ' viajes'
                : 'viaje');

  const continuar = () => {
    if (pantallaActual === 'origen') {
      Keyboard.dismiss();
      setPantallaActual('destino');
      return;
    }
    if (pantallaActual === 'destino') {
      void avanzarAAlternativas();
      return;
    }
    if (pantallaActual === 'alternativas') {
      if (rutaSeleccionadaId && rutaPolyline) setPantallaActual('paradas');
      return;
    }
    if (pantallaActual === 'paradas') {
      setPantallaActual('fechas');
      return;
    }
    if (pantallaActual === 'fechas') {
      continuarDesdeFechas();
      return;
    }
    if (pantallaActual === 'vehiculo') {
      if (validarPaso(2)) setPantallaActual('condiciones');
      return;
    }
    if (pantallaActual === 'condiciones') {
      if (validarPaso(3)) void publicar();
    }
  };

  const seleccionarFechasCalendario = (seleccion: { fecha: string; fechas?: string[] }) => {
    const fechas = seleccion.fechas ?? (seleccion.fecha ? [seleccion.fecha] : []);
    if (fechas.length > 31) {
      mostrarAviso('Demasiadas fechas', 'Podés publicar hasta 31 viajes en una misma operación.');
      setFechasSeleccionadas(fechas.slice(0, 31));
      return;
    }
    setFechasSeleccionadas(fechas);
    actualizarErrores(actuales => ({ ...actuales, fecha: '' }));
  };

  return (
    <ScreenContainer edges={['top', 'left', 'right', 'bottom']} sinPaddingInferior={false}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          ref={scrollPublicacionRef}
          contentContainerStyle={styles.contenido}
          automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
          nestedScrollEnabled
          keyboardShouldPersistTaps="always"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
        >
          <Encabezado
            titulo={titulos[pantallaActual].titulo}
            subtitulo={titulos[pantallaActual].subtitulo}
            onVolver={volverPantallaAnterior}
          />
          {pantallaActual === 'origen' ? (
            <PasoRutaPublicacion
              extremo="origen"
              localidad={origenLocalidad}
              direccion={direccionOrigen}
              evento={origenEvento}
              error={errorOrigen || erroresCampos.origen || erroresCampos.origenDireccion || errorDireccionOrigen}
              onSeleccionarLocalidad={seleccionarLocalidad}
              onAbrirEventos={() => {
                selectorEventos.buscarInline('origen', '');
                selectorEventos.abrirSelector('origen');
              }}
              buscarUbicaciones={servicios.buscarUbicacionesPublicacion}
              obtenerDetalleUbicacion={servicios.obtenerDetalleUbicacionPublicacion}
              obtenerUbicacionPorCoordenadas={servicios.obtenerUbicacionPorCoordenadasPublicacion}
            />
          ) : null}

          {pantallaActual === 'destino' ? (
            <PasoRutaPublicacion
              extremo="destino"
              localidad={destinoLocalidad}
              direccion={direccionDestino}
              evento={destinoEvento}
              error={errorDestino || erroresCampos.destino || erroresCampos.destinoDireccion || errorDireccionDestino}
              onSeleccionarLocalidad={seleccionarLocalidad}
              onAbrirEventos={() => {
                selectorEventos.buscarInline('destino', '');
                selectorEventos.abrirSelector('destino');
              }}
              buscarUbicaciones={servicios.buscarUbicacionesPublicacion}
              obtenerDetalleUbicacion={servicios.obtenerDetalleUbicacionPublicacion}
              obtenerUbicacionPorCoordenadas={servicios.obtenerUbicacionPorCoordenadasPublicacion}
            />
          ) : null}

          {pantallaActual === 'alternativas' ? (
            <>
              {rutasCargando ? (
                <View style={styles.panelFlotaPublicacion}>
                  <Text style={styles.estadoRutas}>Buscando recorridos en Google Maps…</Text>
                  <SkeletonVehiculos cantidad={1} />
                </View>
              ) : errorRutas ? (
                <View style={styles.errorRutas}>
                  <Icono nombre="map" tamano={22} color={colors.textMuted} />
                  <Text style={styles.estadoRutas}>{errorRutas}</Text>
                  <BotonPrincipal
                    titulo="Reintentar"
                    onPress={() => { void consultarAlternativas(); }}
                    variante="texto"
                    compacto
                  />
                </View>
              ) : (
                <MapaAlternativasPublicacion
                  rutas={rutasAlternativas}
                  seleccionadaId={rutaSeleccionadaId}
                  onSeleccionar={seleccionarRuta}
                />
              )}
            </>
          ) : null}

          {pantallaActual === 'paradas' ? (
            <ParadasSugeridasPublicacion
              sugerencias={sugerenciasParadas}
              seleccionadas={paradasViaje}
              onAlternar={alternarParada}
              onAgregar={detalles.agregarParadaNombre}
              onEliminar={detalles.eliminarParada}
            />
          ) : null}

          {pantallaActual === 'fechas' ? (
            <View style={styles.seccionFechas}>
              <CalendarPicker
                fecha={fechaDia}
                fechas={fechasSeleccionadas}
                seleccionMultiple
                permitirRango={false}
                minDate={fechaLocalActual()}
                placeholder="Elegí uno o varios días"
                onChange={seleccionarFechasCalendario}
              />
              {fechasSeleccionadas.length ? (
                <View style={styles.fechasElegidas}>
                  <View style={styles.fechasChips}>
                    {fechasSeleccionadas.map(fecha => (
                      <View key={fecha} style={styles.fechaChip}>
                        <Text style={styles.fechaChipTexto}>{etiquetaFecha(fecha)}</Text>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={'Quitar fecha ' + etiquetaFecha(fecha)}
                          onPress={() => setFechasSeleccionadas(fechasSeleccionadas.filter(item => item !== fecha))}
                          hitSlop={6}
                        >
                          <Icono nombre="x" tamano={13} color={colors.primaryDark} />
                        </Pressable>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}
              <View style={styles.horaBloque}>
                <View style={styles.programacionCabeceraHora}>
                  <Icono nombre="clock" tamano={18} color={colors.primaryDark} />
                  <Text style={styles.programacionTitulo}>Hora de salida</Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={'Hora de salida: ' + horaSalida}
                  onPress={abrirSelectorHora}
                  style={styles.selectorHora}
                >
                  <Text style={styles.horaTexto}>{horaSalida} hs</Text>
                  <Icono nombre="chevron-right" tamano={19} color={colors.textMuted} />
                </Pressable>
              </View>
              {fechaErronea ? <Text style={styles.errorCampo}>{fechaErronea}</Text> : null}
              {horaErronea ? <Text style={styles.errorCampo}>{horaErronea}</Text> : null}
            </View>
          ) : null}

          {pantallaActual === 'vehiculo' ? (
            <>
              {!moneda.configuracion ? (
                <View style={styles.panelFlotaPublicacion}>
                  <Text style={styles.estadoRutas}>
                    {moneda.cargando
                      ? 'Estamos verificando la moneda habilitada para nuevas publicaciones…'
                      : moneda.error}
                  </Text>
                  {moneda.error ? (
                    <BotonPrincipal titulo="Reintentar" onPress={moneda.reintentar} secundario compacto />
                  ) : null}
                </View>
              ) : null}

              {cargandoVehiculos ? (
                <View style={styles.panelFlotaPublicacion}>
                  <SkeletonVehiculos cantidad={2} />
                </View>
              ) : moneda.configuracion ? (
                <PasoVehiculoPrecioPublicacion
                  vehiculoSeleccionado={vehiculosConductor.find(item => item.id === vehiculoId) ?? null}
                  onAbrirSelectorVehiculos={() => {
                    Keyboard.dismiss();
                    setSelectorVehiculosAbierto(true);
                  }}
                  errorVehiculo={erroresCampos.vehiculo}
                  errorVehiculos={errorVehiculos}
                  onReintentarVehiculos={() => { void cargarVehiculosConductor(); }}
                  asientosNoDisponibles={asientosNoDisponibles}
                  onAsientosNoDisponiblesChange={setAsientosNoDisponibles}
                  asientosOcupadosConductor={asientosOcupadosConductor}
                  onAsientosOcupadosConductorChange={setAsientosOcupadosConductor}
                  precio={precio}
                  monedaCodigo={moneda.configuracion.codigo}
                  monedaDecimales={Math.min(2, moneda.configuracion.decimales)}
                  errorPrecio={erroresCampos.precio}
                  errorAsientos={erroresCampos.asientos}
                  onPrecioChange={valor => {
                    setPrecio(valor);
                    actualizarErrores(actuales => ({ ...actuales, precio: '' }));
                  }}
                  consultandoPrecioReferencia={consultandoPrecioReferencia}
                  precioReferencia={precioReferencia}
                  reservaAutomatica={reservaAutomatica}
                  onReservaAutomaticaChange={setReservaAutomatica}
                  metodosPagoSeleccionados={metodosPagoSeleccionados}
                  errorPago={erroresCampos.pago}
                  onAlternarMetodoPago={alternarMetodoPago}
                  deshabilitado={guardando}
                />
              ) : null}
            </>
          ) : null}

          {pantallaActual === 'condiciones' ? (
            <PasoCondicionesViajePublicacion
              descripcion={descripcion}
              onDescripcionChange={setDescripcion}
              paradas={paradasViaje}
              nuevaParada={detalles.nuevaParada}
              onNuevaParadaChange={detalles.setNuevaParada}
              onAgregarParada={detalles.agregarParada}
              onEliminarParada={detalles.eliminarParada}
              aceptaPaquetes={aceptaPaquetes}
              onAceptaPaquetesChange={setAceptaPaquetes}
              aceptaEquipaje={aceptaEquipaje}
              onAceptaEquipajeChange={setAceptaEquipaje}
              aceptaMascotas={aceptaMascotas}
              onAceptaMascotasChange={setAceptaMascotas}
              condicionesMascotas={condicionesMascotas}
              errorMascotas={erroresCampos.mascotas}
              onCondicionesMascotasChange={valor => {
                setCondicionesMascotas(valor);
                actualizarErrores(actuales => ({ ...actuales, mascotas: '' }));
              }}
              aceptaBebes={aceptaBebes}
              onAceptaBebesChange={setAceptaBebes}
              condicionesBebes={condicionesBebes}
              errorBebes={erroresCampos.bebes}
              onCondicionesBebesChange={valor => {
                setCondicionesBebes(valor);
                actualizarErrores(actuales => ({ ...actuales, bebes: '' }));
              }}
              deshabilitado={guardando}
              mostrarEditorRecorrido
              mostrarParadas={false}
            />
          ) : null}

        </ScrollView>

        {!tecladoVisible ? (
          <View style={styles.footerAcciones}>
            <BotonPrincipal
              titulo={tituloBoton}
              onPress={continuar}
              cargando={guardando || (rutasCargando && pantallaActual === 'alternativas')}
              deshabilitado={botonDeshabilitado}
              style={styles.botonContinuar}
            />
          </View>
        ) : null}
      </KeyboardAvoidingView>

      <Modal
        visible={selectorVehiculosAbierto}
        animationType="none"
        presentationStyle="fullScreen"
        onRequestClose={() => setSelectorVehiculosAbierto(false)}
      >
        <MisVehiculosScreen
          onVolver={() => setSelectorVehiculosAbierto(false)}
          puedeAsociar
          modoSeleccion
          onSeleccionarVehiculo={vehiculoElegido => seleccionarVehiculoRegistrado(vehiculoElegido.id)}
          onFlotaCambiada={actualizarVehiculoFlota}
        />
      </Modal>

      <TarjetaViajePublicado
        viaje={viajePublicado}
        cantidadViajes={cantidadViajesPublicados}
        posterRef={posterRef}
        compartiendo={compartiendo}
        enlace={enlaceViajePublicado}
        onCompartir={compartirViaje}
        onCompartirEnlace={compartirEnlaceViaje}
        onCerrar={cerrarTarjetaCompartir}
      />

      <ModalesPublicacion
        eventos={selectorEventos}
        horaVisible={horaSelectorVisible}
        hora={horaTemporal}
        onCambiarHora={setHoraTemporal}
        onConfirmarHora={hora => {
          confirmarHora(hora);
          actualizarErrores(actuales => ({ ...actuales, hora: '' }));
        }}
        onCerrarHora={() => setHoraSelectorVisible(false)}
        buscarUbicaciones={servicios.buscarUbicacionesPublicacion}
        obtenerDetalleUbicacion={servicios.obtenerDetalleUbicacionPublicacion}
        obtenerUbicacionPorCoordenadas={servicios.obtenerUbicacionPorCoordenadasPublicacion}
        avisoVisible={avisoVisible}
        aviso={aviso}
        onCerrarAviso={() => setAvisoVisible(false)}
      />
    </ScreenContainer>
  );
}
