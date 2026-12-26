// Archivo: mobile/src/presentation/screens/PantallaPublicarViaje.tsx
/** Coordina el formulario y los pasos para publicar un viaje. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import Constants from 'expo-constants';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, radius, spacing } from '../../core/theme/design-system';
import { crearDeepLinkViajesCompartidos, crearUrlWebViajesCompartidos } from '../../core/utils/enlacesViajesCompartidos';
import { combinarNombresEventosWhatsapp } from '../../core/utils/MensajeCompartirViajeWhatsapp';
import type { ViajeDto, VehiculoConductorDto } from '../../data/datasources/ViajesApi';
import { PasoRutaPublicacion } from '../components/publicacion/PasoRutaPublicacion';
import { IndicadorPasosPublicacion } from '../components/publicacion/IndicadorPasosPublicacion';
import { PasoVehiculoPrecioPublicacion } from '../components/publicacion/PasoVehiculoPrecioPublicacion';
import { PasoCondicionesViajePublicacion } from '../components/publicacion/PasoCondicionesViajePublicacion';
import { PasoResumenPublicacion } from '../components/publicacion/PasoResumenPublicacion';
import { GestionVehiculosConductor } from '../components/GestionVehiculosConductor';
import { Icono } from '../components/Icono';
import { Encabezado } from '../components/Encabezado';
import { ScreenContainer } from '../components/ScreenContainer';
import { TarjetaViajePublicado } from '../components/publicacion/TarjetaViajePublicado';
import { useServiciosPublicarViaje } from '../hooks/useServiciosPublicarViaje';
import { useServiciosVehiculosConductor } from '../hooks/useServiciosVehiculosConductor';
import { useConfiguracionMonedaPublicacion } from '../hooks/useConfiguracionMonedaPublicacion';
import { BotonPrincipal } from '../components/BotonPrincipal';
import { useReferenciaPrecioPublicacion } from '../hooks/useReferenciaPrecioPublicacion';
import { useEventosPublicacion } from '../hooks/useEventosPublicacion';
import { usePublicarViaje } from '../hooks/usePublicarViaje';
import { useProgramacionPublicacion } from '../hooks/useProgramacionPublicacion';
import { useConfiguracionVehiculoPublicacion } from '../hooks/useConfiguracionVehiculoPublicacion';
import { useDetallesAdicionalesPublicacion } from '../hooks/useDetallesAdicionalesPublicacion';
import { useCompartirViajePublicado } from '../hooks/useCompartirViajePublicado';
import { useRutaPublicacion, type ExtremoRuta } from '../hooks/useRutaPublicacion';
import type { MetodoPagoViaje } from '../utils/ConstruirSolicitudPublicarViaje';
import type { LocalidadArgentina } from '../../modules/localidades';
import { AccionesPasoPublicacion } from '../components/publicacion/AccionesPasoPublicacion';
import { ModalesPublicacion } from '../components/publicacion/ModalesPublicacion';
import { resolverVehiculoSeleccionado, vehiculoDisponibleParaPublicar } from '../utils/ResolverVehiculoSeleccionado';
import { styles } from '../styles/PantallaPublicarViaje.styles';
import { validarRutaPublicacion } from '../utils/ValidarPublicacionViaje';


interface Props {
  onVolver: () => void;
  onPublicado: () => void;
}

export function PublicarViajeScreen({ onVolver, onPublicado }: Props) {
  const servicios = useServiciosPublicarViaje();
  const serviciosFlota = useServiciosVehiculosConductor();
  const moneda = useConfiguracionMonedaPublicacion(servicios.obtenerConfiguracionMoneda);
  const programacion = useProgramacionPublicacion();
  const vehiculo = useConfiguracionVehiculoPublicacion();
  const {
    fechaDia,
    setFechaDia,
    horaSalida,
    horaSelectorVisible,
    setHoraSelectorVisible,
    horaTemporal,
    setHoraTemporal,
    abrirSelectorHora,
    confirmarHora,
  } = programacion;
  const ruta = useRutaPublicacion();
  const {
    origenTipo,
    destinoTipo,
    origenLocalidad,
    destinoLocalidad,
    origenEvento,
    destinoEvento,
    intercambiarExtremos,
  } = ruta;
  const { precioReferencia, consultandoPrecioReferencia } = useReferenciaPrecioPublicacion({
    origenId: origenLocalidad?.id,
    destinoId: destinoLocalidad?.id,
    origen: origenLocalidad?.nombre ?? '',
    destino: destinoLocalidad?.nombre ?? '',
    habilitada: origenTipo === 'lugar' && destinoTipo === 'lugar'
      && Boolean(origenLocalidad && destinoLocalidad && moneda.configuracion),
    monedaCodigo: moneda.configuracion?.codigo ?? 'ARS',
    incrementoPrecio: moneda.configuracion?.incrementoPrecio ?? 1,
    buscarViajes: servicios.buscarViajes,
  });
  const {
    tipoVehiculo,
    setTipoVehiculo,
    vehiculoId,
    setVehiculoId,
    asientos,
    setAsientos,
    asientosNoDisponibles,
    setAsientosNoDisponibles,
    precio,
    setPrecio,
    metodosPagoSeleccionados,
    alternarMetodoPago: alternarMetodoPagoBorrador,
  } = vehiculo;
  const [vehiculosConductor, setVehiculosConductor] = useState<VehiculoConductorDto[]>([]);
  const [cargandoVehiculos, setCargandoVehiculos] = useState(true);
  const [errorVehiculos, setErrorVehiculos] = useState<string | null>(null);
  const [gestionFlotaAbierta, setGestionFlotaAbierta] = useState(false);
  const [viajePublicado, setViajePublicado] = useState<ViajeDto | null>(null);
  const [aviso, setAviso] = useState<{ titulo: string; mensaje: string; tipo: 'advertencia' | 'error' }>({ titulo: '', mensaje: '', tipo: 'advertencia' });
  const [avisoVisible, setAvisoVisible] = useState(false);
  const [pasoPublicacion, setPasoPublicacion] = useState<1 | 2 | 3 | 4>(1);
  const [tecladoVisible, setTecladoVisible] = useState(false);
  const montadoRef = useRef(false);
  const versionCargaVehiculosRef = useRef(0);
  const vehiculoSeleccionadoRef = useRef<string | null>(null);

  const cargarVehiculosConductor = useCallback(async () => {
    const version = ++versionCargaVehiculosRef.current;
    if (montadoRef.current) {
      setCargandoVehiculos(true);
      setErrorVehiculos(null);
    }
    try {
      const lista = await servicios.listarVehiculosConductor();
      if (!montadoRef.current || version !== versionCargaVehiculosRef.current) return;
      const activos = lista.filter(vehiculo => vehiculo.estado === 'activo');
      setVehiculosConductor(activos);
      const seleccionado = resolverVehiculoSeleccionado(
        activos,
        vehiculoSeleccionadoRef.current,
      );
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

  const scrollPublicacionRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const campoEnfocadoRef = useRef<number | null>(null);
  const desplazarCampoEnfocado = useCallback((target: number) => {
    campoEnfocadoRef.current = target;
    requestAnimationFrame(() => {
      scrollPublicacionRef.current?.scrollToEnd({ animated: true });
    });
  }, []);

  useEffect(() => {
    const mostrar = Keyboard.addListener('keyboardDidShow', () => {
      const target = campoEnfocadoRef.current;
      if (target !== null) {
        requestAnimationFrame(() => {
          scrollPublicacionRef.current?.scrollToEnd({ animated: true });
        });
      }
    });
    const ocultar = Keyboard.addListener('keyboardDidHide', () => {
      campoEnfocadoRef.current = null;
    });
    return () => {
      mostrar.remove();
      ocultar.remove();
    };
  }, []);

  useEffect(() => {
    scrollPublicacionRef.current?.scrollTo({ y: 0, animated: false });
  }, [pasoPublicacion]);

  const mostrarAviso = (titulo: string, mensaje: string, tipo: 'advertencia' | 'error' = 'advertencia') => {
    setAviso({ titulo, mensaje, tipo });
    setAvisoVisible(true);
  };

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

  const detalles = useDetallesAdicionalesPublicacion(mostrarAviso);
  const {
    descripcion,
    setDescripcion,
    paradasViaje,
    nuevaParada,
    setNuevaParada,
    aceptaPaquetes,
    setAceptaPaquetes,
    aceptaMascotas,
    setAceptaMascotas,
    condicionesMascotas,
    setCondicionesMascotas,
    aceptaBebes,
    setAceptaBebes,
    condicionesBebes,
    setCondicionesBebes,
  } = detalles;
  const agregarParadaInicial = detalles.agregarParada;

  const {
    guardando,
    erroresCampos,
    actualizarErrores,
    validarPaso,
    publicar,
  } = usePublicarViaje({
    datos: {
      fechaDia,
      horaSalida,
      origenTipo,
      destinoTipo,
      origenLocalidad,
      destinoLocalidad,
      origenEvento,
      destinoEvento,
      tipoVehiculo,
      vehiculoId,
      asientos,
      asientosNoDisponibles,
      precio,
      monedaCodigo: moneda.configuracion?.codigo,
      monedaDecimales: moneda.configuracion?.decimales ?? 2,
      descripcion,
      aceptaPaquetes,
      aceptaMascotas,
      condicionesMascotas,
      aceptaBebes,
      condicionesBebes,
      metodosPagoSeleccionados,
      paradas: paradasViaje,
    },
    publicarViaje: servicios.publicarViaje,
    onPublicado: setViajePublicado,
    onError: (titulo, mensaje) => mostrarAviso(titulo, mensaje, 'error'),
    onPasoConError: setPasoPublicacion,
  });

  const avanzarPasoPublicacion = () => {
    if (pasoPublicacion === 4) return;
    if (pasoPublicacion === 2 && !moneda.configuracion) return;
    if (!validarPaso(pasoPublicacion)) return;
    Keyboard.dismiss();
    setPasoPublicacion(actual => actual === 1 ? 2 : actual === 2 ? 3 : 4);
  };

  const selectorEventos = useEventosPublicacion({
    servicios,
    mostrarAviso,
    onSeleccionar: (extremo, evento) => {
      actualizarErrores(actuales => ({ ...actuales, origen: '', destino: '' }));
      ruta.seleccionarEvento(extremo, evento);
    },
  });

  const seleccionarVehiculoRegistrado = (id: string) => {
    const seleccionado = vehiculosConductor.find(vehiculo => vehiculo.id === id);
    if (!seleccionado || !vehiculoDisponibleParaPublicar(seleccionado)) return;
    vehiculoSeleccionadoRef.current = id;
    setVehiculoId(id);
    setTipoVehiculo(seleccionado.tipo_vehiculo);
    setAsientos(String(seleccionado.asientos_pasajeros ?? 4));
  };

  /** Sincroniza la flota y nunca selecciona unidades con patente pendiente. */
  const actualizarVehiculoFlota = useCallback((vehiculoActualizado?: VehiculoConductorDto) => {
    if (!vehiculoActualizado) {
      void cargarVehiculosConductor();
      return;
    }
    const yaEstabaActivo = vehiculosConductor.some(vehiculo => vehiculo.id === vehiculoActualizado.id);
    const restantes = vehiculosConductor.filter(vehiculo => vehiculo.id !== vehiculoActualizado.id);
    const siguientes = vehiculoActualizado.estado === 'activo'
      ? [...restantes, vehiculoActualizado]
      : restantes;
    setVehiculosConductor(siguientes);

    const preferidoId = !yaEstabaActivo || vehiculoActualizado.es_principal
      ? vehiculoActualizado.id
      : vehiculoSeleccionadoRef.current;
    const seleccionado = resolverVehiculoSeleccionado(siguientes, preferidoId);
    const seleccionadoId = seleccionado?.id ?? null;
    vehiculoSeleccionadoRef.current = seleccionadoId;
    setVehiculoId(seleccionadoId);
    if (seleccionado) {
      setTipoVehiculo(seleccionado.tipo_vehiculo);
      setAsientos(String(seleccionado.asientos_pasajeros ?? 4));
    }

    if (seleccionado && (!yaEstabaActivo || vehiculoActualizado.es_principal)) {
      setGestionFlotaAbierta(false);
    }
  }, [cargarVehiculosConductor, setTipoVehiculo, setVehiculoId, setAsientos, vehiculosConductor]);

  const alternarMetodoPago = (metodo: MetodoPagoViaje) => {
    actualizarErrores(actuales => ({ ...actuales, pago: '' }));
    alternarMetodoPagoBorrador(metodo);
  };

  const seleccionarLocalidad = (
    extremo: ExtremoRuta,
    localidad: LocalidadArgentina | null,
  ) => {
    ruta.seleccionarLocalidad(extremo, localidad);
    actualizarErrores(actuales => ({ ...actuales, origen: '', destino: '' }));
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
  });
  const errorFechaVisible = erroresCampos.fecha || erroresTemporalesRuta.fecha;
  const errorHoraVisible = erroresCampos.hora || erroresTemporalesRuta.hora;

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

  return (
    <ScreenContainer>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView
        ref={scrollPublicacionRef}
        contentContainerStyle={styles.contenido}
        automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
        nestedScrollEnabled
        scrollEventThrottle={16}
        keyboardShouldPersistTaps="always"
        keyboardDismissMode="on-drag"
      >
        <Encabezado titulo="Publicar un viaje" subtitulo="Compartí los asientos disponibles de tu recorrido" onVolver={onVolver} />
        <IndicadorPasosPublicacion paso={pasoPublicacion} />
        {pasoPublicacion === 1 && (
          <PasoRutaPublicacion
            fecha={fechaDia}
            errorFecha={errorFechaVisible}
            hora={horaSalida}
            errorHora={errorHoraVisible}
            origenLocalidad={origenLocalidad}
            destinoLocalidad={destinoLocalidad}
            origenEvento={origenEvento}
            destinoEvento={destinoEvento}
            errorOrigen={erroresCampos.origen}
            errorDestino={erroresCampos.destino}
            onCambiarFecha={fecha => {
              setFechaDia(fecha);
              actualizarErrores(actuales => ({ ...actuales, fecha: '' }));
            }}
            onAbrirHora={abrirSelectorHora}
            onSeleccionarLocalidad={seleccionarLocalidad}
            eventos={selectorEventos.eventosInline}
            eventosCargando={selectorEventos.cargandoInline}
            errorEventos={selectorEventos.errorInline}
            onBuscarEventos={selectorEventos.buscarInline}
            onReintentarEventos={selectorEventos.reintentarInline}
            onSeleccionarEvento={selectorEventos.seleccionarEventoInline}
            onAbrirEventos={extremo => {
              selectorEventos.buscarInline(extremo, '');
              selectorEventos.abrirSelector(extremo);
            }}
            onIntercambiar={intercambiarExtremos}
          />
        )}

        {pasoPublicacion === 2 && !moneda.configuracion && (
          <View style={{ padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
            <Text style={{ color: colors.text, fontSize: 13, lineHeight: 19 }}>
              {moneda.cargando
                ? 'Estamos verificando la moneda habilitada para nuevas publicaciones…'
                : moneda.error}
            </Text>
            {moneda.error ? (
              <BotonPrincipal titulo="Reintentar" onPress={moneda.reintentar} secundario compacto style={{ marginTop: spacing.sm }} />
            ) : null}
          </View>
        )}

        {pasoPublicacion === 2 && moneda.configuracion && cargandoVehiculos && (
          <View style={styles.panelFlotaPublicacion}>
            <View style={styles.panelFlotaCabecera}>
              <ActivityIndicator color={colors.primary} />
              <View style={styles.panelFlotaTextos}>
                <Text style={styles.panelFlotaTitulo}>Cargando tus vehículos</Text>
              </View>
            </View>
          </View>
        )}

        {pasoPublicacion === 2 && moneda.configuracion && !cargandoVehiculos && vehiculosConductor.length === 0 && !gestionFlotaAbierta && (
          <View style={styles.panelFlotaPublicacion}>
            <View style={styles.panelFlotaCabecera}>
              <View style={styles.panelFlotaIcono}>
                <Icono nombre="car-front" tamano={21} color={colors.primaryDark} />
              </View>
              <View style={styles.panelFlotaTextos}>
                <Text style={styles.panelFlotaTitulo}>
                  {errorVehiculos ? 'No pudimos cargar tus vehículos' : 'Asociá tu primer vehículo'}
                </Text>
                {errorVehiculos ? <Text style={styles.panelFlotaDetalle}>{errorVehiculos}</Text> : null}
              </View>
            </View>
            {errorVehiculos ? (
              <BotonPrincipal
                titulo="Reintentar carga"
                secundario
                compacto
                onPress={() => { void cargarVehiculosConductor(); }}
              />
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Asociar un vehículo para publicar este viaje"
              accessibilityHint="Abre la administración de vehículos sin cerrar el formulario de publicación."
              onPress={() => setGestionFlotaAbierta(true)}
              style={styles.panelFlotaAccion}
            >
              <Icono nombre="plus" tamano={17} color={colors.onPrimary} />
              <Text style={styles.panelFlotaAccionTexto}>Asociar vehículo ahora</Text>
            </Pressable>
          </View>
        )}

        {pasoPublicacion === 2 && moneda.configuracion && !cargandoVehiculos && vehiculosConductor.length > 0 && !gestionFlotaAbierta && (
          <>
            <PasoVehiculoPrecioPublicacion
              vehiculosRegistrados={vehiculosConductor}
              vehiculoSeleccionadoId={vehiculoId}
              onSeleccionarVehiculo={seleccionarVehiculoRegistrado}
              tipoVehiculo={tipoVehiculo}
              asientos={asientos}
              errorAsientos={erroresCampos.asientos}
              onAsientosChange={valor => {
                setAsientos(valor);
                actualizarErrores(actuales => ({ ...actuales, asientos: '' }));
              }}
              asientosNoDisponibles={asientosNoDisponibles}
              onAsientosNoDisponiblesChange={setAsientosNoDisponibles}
              precio={precio}
              monedaCodigo={moneda.configuracion.codigo}
              monedaNombre={moneda.configuracion.nombre}
              monedaDecimales={moneda.configuracion.decimales}
              incrementoPrecio={moneda.configuracion.incrementoPrecio}
              errorPrecio={erroresCampos.precio}
              onPrecioChange={valor => {
                setPrecio(valor);
                actualizarErrores(actuales => ({ ...actuales, precio: '' }));
              }}
              consultandoPrecioReferencia={consultandoPrecioReferencia}
              precioReferencia={precioReferencia}
              metodosPagoSeleccionados={metodosPagoSeleccionados}
              errorPago={erroresCampos.pago}
              onAlternarMetodoPago={alternarMetodoPago}
              onCampoEnfocado={desplazarCampoEnfocado}
              deshabilitado={guardando}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Administrar vehículos"
              accessibilityHint="Permite asociar otro vehículo o editar los que ya tenés sin salir de la publicación."
              onPress={() => setGestionFlotaAbierta(true)}
              style={styles.panelFlotaFila}
            >
              <View style={styles.panelFlotaIcono}>
                <Icono nombre="car-front" tamano={18} color={colors.primaryDark} />
              </View>
              <View style={styles.panelFlotaTextos}>
                <Text style={styles.panelFlotaTitulo}>¿Necesitás otro vehículo?</Text>
                <Text style={styles.panelFlotaDetalle}>Administrá tu flota sin perder los datos de este viaje.</Text>
              </View>
              <Icono nombre="chevron-right" tamano={18} color={colors.primaryDark} />
            </Pressable>
          </>
        )}

        {pasoPublicacion === 2 && moneda.configuracion && gestionFlotaAbierta && (
          <View style={styles.panelFlotaPublicacion}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Volver a los datos del viaje"
              onPress={() => {
                setGestionFlotaAbierta(false);
                void cargarVehiculosConductor();
              }}
              style={styles.panelFlotaVolver}
            >
              <Icono nombre="chevron-left" tamano={17} color={colors.primaryDark} />
              <Text style={styles.panelFlotaVolverTexto}>Volver a los datos del viaje</Text>
            </Pressable>
            <GestionVehiculosConductor
              servicios={serviciosFlota}
              puedeAsociar={true}
              onFlotaCambiada={actualizarVehiculoFlota}
            />
          </View>
        )}

        {pasoPublicacion === 3 && (
          <PasoCondicionesViajePublicacion
            onCampoEnfocado={desplazarCampoEnfocado}
            descripcion={descripcion}
            onDescripcionChange={setDescripcion}
            paradas={paradasViaje}
            nuevaParada={nuevaParada}
            onNuevaParadaChange={setNuevaParada}
            onAgregarParada={agregarParadaInicial}
            onEliminarParada={detalles.eliminarParada}
            aceptaPaquetes={aceptaPaquetes}
            onAceptaPaquetesChange={setAceptaPaquetes}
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
          />
        )}

        {pasoPublicacion === 4 && moneda.configuracion && vehiculosConductor.find(v => v.id === vehiculoId) ? (
          <View style={{ padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, marginBottom: spacing.md }}>
            <Text style={{ color: colors.textMuted, fontSize: 11, fontWeight: '700' }}>VEHÍCULO SELECCIONADO</Text>
            <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '800', marginTop: 4 }}>
              {vehiculosConductor.find(v => v.id === vehiculoId)?.marca_modelo}
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 2 }}>
              {vehiculosConductor.find(v => v.id === vehiculoId)?.patente}
            </Text>
          </View>
        ) : null}

        {pasoPublicacion === 4 && moneda.configuracion && (
          <PasoResumenPublicacion
            fechaDia={fechaDia} horaSalida={horaSalida}
            origenTipo={origenTipo} destinoTipo={destinoTipo}
            origenLocalidad={origenLocalidad} destinoLocalidad={destinoLocalidad}
            origenEvento={origenEvento} destinoEvento={destinoEvento}
            tipoVehiculo={tipoVehiculo} asientos={asientos}
            asientosNoDisponibles={asientosNoDisponibles}
            precio={precio} monedaCodigo={moneda.configuracion.codigo}
            monedaDecimales={moneda.configuracion.decimales}
            metodosPago={metodosPagoSeleccionados} descripcion={descripcion}
            paradas={paradasViaje} aceptaPaquetes={aceptaPaquetes}
            aceptaMascotas={aceptaMascotas} condicionesMascotas={condicionesMascotas}
            aceptaBebes={aceptaBebes} condicionesBebes={condicionesBebes}
            onEditarRuta={() => setPasoPublicacion(1)}
            onEditarVehiculo={() => setPasoPublicacion(2)}
            onEditarCondiciones={() => setPasoPublicacion(3)}
          />
        )}
      </ScrollView>
        {!(pasoPublicacion === 3 && tecladoVisible) ? (
        <View style={[styles.footerAcciones, pasoPublicacion === 1 && styles.footerAccionesRuta]}>
          {pasoPublicacion === 1 ? (
            <LinearGradient
              colors={['transparent', colors.background]}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              pointerEvents="none"
              style={styles.degradadoFooter}
            />
          ) : null}
          <AccionesPasoPublicacion
            paso={pasoPublicacion}
            guardando={guardando}
            continuarDeshabilitado={(pasoPublicacion === 1 && Boolean(errorFechaVisible || errorHoraVisible)) || (pasoPublicacion === 2 && (!moneda.configuracion || cargandoVehiculos || gestionFlotaAbierta || !vehiculoId || !vehiculosConductor.some(v => v.id === vehiculoId)))}
            onVolver={() => {
              Keyboard.dismiss();
              setPasoPublicacion(actual => actual === 4 ? 3 : actual === 3 ? 2 : 1);
            }}
            onContinuar={pasoPublicacion === 4 ? publicar : avanzarPasoPublicacion}
          />
        </View>
        ) : null}
      </KeyboardAvoidingView>

      <TarjetaViajePublicado
        viaje={viajePublicado}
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
        onConfirmarHora={() => {
          confirmarHora();
          actualizarErrores(actuales => ({ ...actuales, hora: '' }));
        }}
        onCerrarHora={() => setHoraSelectorVisible(false)}
        avisoVisible={avisoVisible}
        aviso={aviso}
        onCerrarAviso={() => setAvisoVisible(false)}
      />
    </ScreenContainer>
  );
}

