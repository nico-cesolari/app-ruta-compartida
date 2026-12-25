// Archivo: mobile/src/presentation/screens/PantallaMisViajes.tsx
/** Presenta los viajes publicados por el conductor y sus acciones disponibles. */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import { ManijaPanelInferior } from '../components/ManijaPanelInferior';
import ViewShot from 'react-native-view-shot';
import { ActivityIndicator, Alert, FlatList, Keyboard, Modal, Platform, Pressable, RefreshControl, ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { colors, spacing } from '../../core/theme/theme';
import { localidadVisible } from '../../core/utils/localidad';
import { Encabezado } from '../components/Encabezado';
import { EstadoVacio } from '../components/EstadoVacio';
import { ErrorBanner } from '../components/errors/BannerError';
import { TarjetaViajeConductor } from '../components/TarjetaViajeConductor';
import { Icono } from '../components/Icono';
import { ScreenContainer } from '../components/ScreenContainer';
import { SkeletonViajesConductor } from '../components/SkeletonContenido';
import { PanelConfirmacionAccion } from '../components/PanelConfirmacionAccion';
import { SelectorAsientos, LeyendaEstadosAsientos } from '../components/SelectorAsientos';
import { SelectorModoGestionAsientos } from '../components/asientos/SelectorModoGestionAsientos';
import { BotonAccion } from '../components/BotonAccion';
import { HojaInferior } from '../components/HojaInferior';
import { useServiciosMisViajes } from '../hooks/useServiciosMisViajes';
import { useGestionMisViajes } from '../hooks/useGestionMisViajes';
import { useDialogosAplicacion } from '../hooks/useDialogosAplicacion';
import { coincideBusquedaRuta, etiquetaGrupoFechaViaje, fechaViajeLegible } from '../utils/MisViajes.utils';
import { styles } from '../styles/MisViajes.styles';
import { limitarCaracteresUnicode } from '../utils/TextoUnicode';
import { AficheViajesCompartidos } from '../components/AficheViajesCompartidos';
import { useCompartirViajePublicado } from '../hooks/useCompartirViajePublicado';
import { useCompartirViajeWhatsapp } from '../hooks/useCompartirViajeWhatsapp';
import { crearEnlaceCompartirViajes } from '../../core/utils/enlacesViajesCompartidos';
import { combinarNombresEventosWhatsapp } from '../../core/utils/MensajeCompartirViajeWhatsapp';
import type { ParadaViajeDto, ViajeDto } from '../../data/datasources/ViajesApi';

interface Props {
  onAbrirSeguimiento: (viajeId: string, permitirFinalizarSinSeguimiento?: boolean) => void;
  onPublicarViaje: () => void;
  /** Refresca los datos cuando el usuario vuelve a esta pestaña cacheada. */
  activaPantalla?: boolean;
  solicitudAbrirAsientos?: number;
  solicitudRestablecerFiltros?: number;
}

/** Margen para viajes que ya salieron pero pueden seguir en curso. */
const MARGEN_EN_CURSO_MS = 12 * 60 * 60 * 1000;

function esVigente(viaje: { estado: string; fecha_salida: string; fecha_salida_local?: string | null }) {
  if (viaje.estado !== 'publicado' && viaje.estado !== 'completo') return false;
  const salida = new Date(viaje.fecha_salida || viaje.fecha_salida_local || '').getTime();
  return !Number.isFinite(salida) || salida >= Date.now() - MARGEN_EN_CURSO_MS;
}

export function MisViajesScreen({
  onAbrirSeguimiento,
  onPublicarViaje,
  activaPantalla = true,
  solicitudAbrirAsientos = 0,
  solicitudRestablecerFiltros = 0,
}: Props) {
  const insets = useSafeAreaInsets();
  const { width: anchoVentana } = useWindowDimensions();
  const anchoAfiche = Math.min(360, Math.max(280, anchoVentana - spacing.md * 2));
  const { notificar, renderToast } = useDialogosAplicacion();
  const [filtroViajes, setFiltroViajes] = useState<'todos' | 'activos' | 'cerrados'>('todos');
  const [busqueda, setBusqueda] = useState('');
  const [busquedaEnfocada, setBusquedaEnfocada] = useState(false);
  const [viajeExpandidoId, setViajeExpandidoId] = useState<string | null>(null);
  const [idsAficheCompartir, setIdsAficheCompartir] = useState<string[]>([]);
  const [modalCompartirVisible, setModalCompartirVisible] = useState(false);
  const [altoAficheCaptura, setAltoAficheCaptura] = useState(0);
  const [paradasAfiche, setParadasAfiche] = useState<ParadaViajeDto[]>([]);
  const [cargandoParadasAfiche, setCargandoParadasAfiche] = useState(false);
  const consultaParadasAficheRef = useRef(0);
  const solicitudesAtajosProcesadasRef = useRef({ asientos: 0 });
  const servicios = useServiciosMisViajes();
  const dominioEnlaces = (
    Constants.expoConfig?.extra?.appLinks as { domain?: string } | undefined
  )?.domain?.trim() ?? '';
  const mostrarErrorCompartir = useCallback((titulo: string, mensaje: string) => {
    Alert.alert(titulo, mensaje);
  }, []);
  const { posterRef, compartiendo, compartir } =
    useCompartirViajePublicado(mostrarErrorCompartir);
  const {
    compartiendoViajeId: viajeWhatsappCompartiendoId,
    compartirViaje: compartirViajeWhatsapp,
  } = useCompartirViajeWhatsapp({
    dominio: dominioEnlaces,
    crearEnlace: servicios.crearEnlaceCompartirViaje,
    mostrarError: mostrarErrorCompartir,
  });
  const {
    viajes,
    viajesOrdenados,
    cargando,
    refrescando,
    cargandoMas,
    hayMas,
    mostrarCargaInicial,
    error,
    cargar,
    cargarMas,
    viajeCancelando,
    setViajeCancelando,
    cancelandoViaje,
    errorCancelacion,
    setErrorCancelacion,
    confirmarCancelacion,
    ejecutarCancelacion,
    viajeAsientos,
    cerrarGestionAsientos,
    cargandoDetalleAsientos,
    errorCargaAsientos,
    reintentarCargaAsientos,
    modoGestionAsientos,
    setModoGestionAsientos,
    asientosNoDisponiblesBorrador,
    setAsientosNoDisponiblesBorrador,
    asientosOcupadosBorrador,
    setAsientosOcupadosBorrador,
    guardandoAsientos,
    errorAsientos,
    setErrorAsientos,
    abrirGestionAsientos,
    guardarGestionAsientos,
  } = useGestionMisViajes({ servicios, activaPantalla });
  const hayCambiosAsientos = useMemo(() => {
    if (!viajeAsientos || cargandoDetalleAsientos) return false;
    const iguales = (a: string[], b: string[]) => {
      if (a.length !== b.length) return false;
      const ordenA = [...a].sort();
      const ordenB = [...b].sort();
      return ordenA.every((id, indice) => id === ordenB[indice]);
    };
    return !iguales(
      asientosNoDisponiblesBorrador,
      viajeAsientos.asientos_no_disponibles ?? [],
    ) || !iguales(
      asientosOcupadosBorrador,
      viajeAsientos.asientos_ocupados_conductor ?? [],
    );
  }, [
    asientosNoDisponiblesBorrador,
    asientosOcupadosBorrador,
    cargandoDetalleAsientos,
    viajeAsientos,
  ]);
  const guardarAsientosConFeedback = async () => {
    const guardado = await guardarGestionAsientos();
    if (guardado) notificar('Los cambios de asientos se guardaron.');
  };
  const viajesFiltradosPorEstado = useMemo(
    () => viajesOrdenados.filter(viaje =>
      filtroViajes === 'todos'
      || (filtroViajes === 'activos' ? esVigente(viaje) : !esVigente(viaje)),
    ),
    [filtroViajes, viajesOrdenados],
  );
  const solicitudFiltrosProcesadaRef = useRef(0);

  useEffect(() => {
    if (
      !activaPantalla
      || solicitudRestablecerFiltros === 0
      || solicitudRestablecerFiltros === solicitudFiltrosProcesadaRef.current
    ) {
      return;
    }

    solicitudFiltrosProcesadaRef.current = solicitudRestablecerFiltros;

    setFiltroViajes('todos');
    setBusqueda('');
    setBusquedaEnfocada(false);
    setViajeExpandidoId(null);
  }, [activaPantalla, solicitudRestablecerFiltros]);
  const viajesFiltrados = useMemo(
    () => viajesFiltradosPorEstado.filter(viaje =>
      coincideBusquedaRuta(
        localidadVisible(viaje.origen),
        localidadVisible(viaje.destino),
        busqueda,
      ),
    ),
    [busqueda, viajesFiltradosPorEstado],
  );
  const tieneBusqueda = Boolean(busqueda.trim());
  const proximoViaje = useMemo(() => {
    const ahora = Date.now();
    return viajesOrdenados.find(viaje => {
      const activo = viaje.estado === 'publicado' || viaje.estado === 'completo';
      const salida = new Date(viaje.fecha_salida || viaje.fecha_salida_local || '').getTime();
      return activo && Number.isFinite(salida) && salida >= ahora;
    }) ?? null;
  }, [viajesOrdenados]);

  useEffect(() => {
    if (
      !activaPantalla
      || !solicitudAbrirAsientos
      || solicitudAbrirAsientos === solicitudesAtajosProcesadasRef.current.asientos
      || cargando
    ) return;
    solicitudesAtajosProcesadasRef.current.asientos = solicitudAbrirAsientos;
    if (!proximoViaje) {
      Alert.alert('No hay un viaje próximo', 'Publicá un viaje o esperá a tener una salida futura para administrar sus asientos.');
      return;
    }
    setFiltroViajes('todos');
    setBusqueda('');
    setViajeExpandidoId(proximoViaje.id);
    abrirGestionAsientos(proximoViaje);
  }, [activaPantalla, solicitudAbrirAsientos, cargando, proximoViaje, abrirGestionAsientos]);

  const abrirAficheCompartir = (viajeId: string) => {
    const viaje = viajes.find(item => item.id === viajeId);
    if (!viaje || viaje.asientos_disponibles <= 0 || (viaje.estado !== 'publicado' && viaje.estado !== 'completo')) return;
    const consulta = ++consultaParadasAficheRef.current;
    setIdsAficheCompartir([viajeId]);
    setParadasAfiche([]);
    setCargandoParadasAfiche(true);
    setAltoAficheCaptura(0);
    setModalCompartirVisible(true);
    void servicios.obtenerParadasViaje(viajeId)
      .then(paradas => {
        if (consultaParadasAficheRef.current === consulta) setParadasAfiche(paradas);
      })
      .catch(() => {
        // El afiche conserva el recorrido principal cuando el endpoint de paradas no está disponible.
        if (consultaParadasAficheRef.current === consulta) setParadasAfiche([]);
      })
      .finally(() => {
        if (consultaParadasAficheRef.current === consulta) setCargandoParadasAfiche(false);
      });
  };


  const viajesParaAfiche = useMemo(
    () => idsAficheCompartir
      .map(id => viajes.find(viaje => viaje.id === id))
      .filter((viaje): viaje is ViajeDto => Boolean(
        viaje && (viaje.estado === 'publicado' || viaje.estado === 'completo'),
      )),
    [idsAficheCompartir, viajes],
  );
  const idsPublicablesAfiche = useMemo(
    () => viajesParaAfiche.map(viaje => viaje.id),
    [viajesParaAfiche],
  );
  const enlaceAfiche = useMemo(
    () => crearEnlaceCompartirViajes(dominioEnlaces, idsPublicablesAfiche),
    [dominioEnlaces, idsPublicablesAfiche],
  );
  const cerrarAficheCompartir = () => {
    if (compartiendo || viajeWhatsappCompartiendoId !== null) return;
    consultaParadasAficheRef.current += 1;
    setModalCompartirVisible(false);
    setIdsAficheCompartir([]);
    setParadasAfiche([]);
    setCargandoParadasAfiche(false);
    setAltoAficheCaptura(0);
  };

  const cantidadActivos = viajes.filter(esVigente).length;
  const cantidadCerrados = viajes.length - cantidadActivos;
  const filtros = [
    { id: 'todos' as const, titulo: 'Todos', cantidad: viajes.length },
    { id: 'activos' as const, titulo: 'Activos', cantidad: cantidadActivos },
    { id: 'cerrados' as const, titulo: 'Cerrados', cantidad: cantidadCerrados },
  ];

  return (
    <ScreenContainer>
      <FlatList
        style={{ flex: 1, minHeight: 0 }}
        data={viajesFiltrados}
        keyExtractor={viaje => viaje.id}
        renderItem={({ item: viaje, index }) => {
          const grupoActual = etiquetaGrupoFechaViaje(viaje.fecha_salida);
          const viajeAnterior = viajesFiltrados[index - 1];
          const grupoAnterior = viajeAnterior
            ? etiquetaGrupoFechaViaje(viajeAnterior.fecha_salida)
            : null;
          return (
            <View>
              {grupoActual !== grupoAnterior ? (
                <Text accessibilityRole="header" style={styles.separadorDia}>
                  {grupoActual}
                </Text>
              ) : null}
              <TarjetaViajeConductor
                viaje={viaje}
                onAbrirSeguimiento={onAbrirSeguimiento}
                onAdministrarAsientos={abrirGestionAsientos}
                onCancelarViaje={confirmarCancelacion}
                activaPantalla={activaPantalla}
                expandida={viajeExpandidoId === viaje.id}
                onAlternarExpandida={() => setViajeExpandidoId(actual => actual === viaje.id ? null : viaje.id)}
                onCompartir={() => abrirAficheCompartir(viaje.id)}
              />
            </View>
          );
        }}
        showsVerticalScrollIndicator={false}
        alwaysBounceVertical={Platform.OS === 'ios'}
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[styles.contenido, { flexGrow: 1, paddingBottom: spacing.xl + 88 + insets.bottom }]}
        refreshControl={<RefreshControl refreshing={refrescando} onRefresh={cargar} tintColor={colors.primary} />}
        initialNumToRender={5}
        maxToRenderPerBatch={5}
        windowSize={7}
        updateCellsBatchingPeriod={50}
        removeClippedSubviews={Platform.OS === 'android'}
        ListHeaderComponent={<>
        <View style={styles.cabeceraListado}>
          <View style={styles.cabeceraListadoTextos}>
            <Encabezado titulo="Mis viajes" subtitulo="Gestioná tus publicaciones, plazas y próximas salidas" />
          </View>
          {viajes.length > 0 ? (
            <BotonAccion
              label="Publicar"
              compacto
              variante="principal"
              accessibilityLabel="Publicar un nuevo viaje"
              accessibilityHint="Abre el formulario para crear otro recorrido."
              onPress={onPublicarViaje}
              leadingIcon={<Icono nombre="plus" tamano={15} color={colors.onPrimary} />}
              style={styles.botonPublicarCabecera}
              labelStyle={styles.botonPublicarCabeceraTexto}
            />
          ) : null}
        </View>
        {proximoViaje ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Abrir seguimiento de tu próxima salida: ${localidadVisible(proximoViaje.origen)} a ${localidadVisible(proximoViaje.destino)}. ${fechaViajeLegible(proximoViaje.fecha_salida)}`}
            accessibilityHint="Abre el detalle y seguimiento del recorrido."
            onPress={() => onAbrirSeguimiento(proximoViaje.id)}
            style={({ pressed }) => [styles.proximaSalida, pressed && styles.proximaSalidaPresionada]}
          >
            <View style={styles.proximaSalidaIcono}>
              <Icono nombre="calendar" tamano={18} color={colors.primaryDark} />
            </View>
            <View style={styles.proximaSalidaTextos}>
              <Text style={styles.proximaSalidaEtiqueta}>PRÓXIMA SALIDA</Text>
              <Text style={styles.proximaSalidaRuta} numberOfLines={2}>
                {localidadVisible(proximoViaje.origen)} → {localidadVisible(proximoViaje.destino)}
              </Text>
              <Text style={styles.proximaSalidaFecha}>{fechaViajeLegible(proximoViaje.fecha_salida)}</Text>
            </View>
            <View style={styles.proximaSalidaAccion}>
              <Icono nombre="navigation" tamano={17} color={colors.primaryDark} />
              <Icono nombre="chevron-right" tamano={16} color={colors.primaryDark} />
            </View>
          </Pressable>
        ) : null}
        {viajes.length > 0 ? (
          <>
          <Text accessibilityRole="header" style={styles.etiquetaSeccion}>Tus publicaciones</Text>
          <ScrollView
            horizontal
            style={styles.filtrosViajesScroll}
            contentContainerStyle={styles.filtrosViajes}
            showsHorizontalScrollIndicator={false}
            accessibilityRole="radiogroup"
            accessibilityLabel="Filtrar mis viajes"
          >
            {filtros.map(filtro => {
              const seleccionado = filtroViajes === filtro.id;
              return (
                <Pressable
                  key={filtro.id}
                  accessibilityRole="radio"
                  accessibilityLabel={filtro.titulo}
                  accessibilityState={{ selected: seleccionado }}
                  onPress={() => {
                    setFiltroViajes(filtro.id);
                    setViajeExpandidoId(null);
                  }}
                  style={({ pressed }) => [
                    styles.filtroViajes,
                    seleccionado && styles.filtroViajesActivo,
                    pressed && styles.filtroViajesPresionado,
                  ]}
                >
                  <Text style={[styles.filtroViajesTexto, seleccionado && styles.filtroViajesTextoActivo]}>
                    {filtro.titulo}
                  </Text>
                  <View style={[styles.filtroViajesContador, seleccionado && styles.filtroViajesContadorActivo]}>
                    <Text style={[styles.filtroViajesContadorTexto, seleccionado && styles.filtroViajesContadorTextoActivo]}>
                      {filtro.cantidad}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
          <Text accessibilityRole="header" style={styles.etiquetaSeccion}>Buscar por recorrido</Text>
          <View style={[styles.busqueda, busquedaEnfocada && styles.busquedaEnfocada]}>
            <Icono nombre="search" tamano={18} color={colors.textMuted} />
            <TextInput
              accessibilityLabel="Buscar viajes por origen o destino"
              accessibilityHint="Filtra los viajes cargados. Cargá más para ampliar la búsqueda al historial."
              value={busqueda}
              onChangeText={valor => {
                setBusqueda(limitarCaracteresUnicode(valor, 80));
                setViajeExpandidoId(null);
              }}
              onFocus={() => setBusquedaEnfocada(true)}
              onBlur={() => setBusquedaEnfocada(false)}
              placeholder="Buscar en los viajes cargados..."
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              onSubmitEditing={() => Keyboard.dismiss()}
              style={styles.busquedaInput}
            />
            {busqueda.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Limpiar búsqueda"
                hitSlop={8}
                onPress={() => {
                  setBusqueda('');
                  setViajeExpandidoId(null);
                }}
                style={({ pressed }) => [styles.busquedaLimpiar, pressed && styles.busquedaLimpiarPresionada]}
              >
                <Icono nombre="x-circle" tamano={19} color={colors.textMuted} />
              </Pressable>
            ) : null}
          </View>
          </>
        ) : null}
        {viajes.length > 0 && (tieneBusqueda || filtroViajes !== 'todos') ? (
          <View
            accessibilityLiveRegion="polite"
            accessibilityRole="text"
            accessibilityLabel={`Mostrando ${viajesFiltrados.length} de ${viajes.length} viajes cargados. ${hayMas ? 'Hay más viajes por cargar.' : 'Historial completo cargado.'} Filtro: ${filtros.find(filtro => filtro.id === filtroViajes)?.titulo ?? 'Todos'}.${tieneBusqueda ? ` Búsqueda: ${busqueda.trim()}.` : ''}`}
            style={styles.resumenResultados}
          >
            <Text style={styles.resultadosBusqueda}>
              {tieneBusqueda
                ? `${viajesFiltrados.length} ${viajesFiltrados.length === 1 ? 'coincidencia' : 'coincidencias'} en los viajes cargados`
                : `${viajesFiltrados.length} de ${viajes.length} viajes cargados`}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Restablecer búsqueda y filtros"
              hitSlop={8}
              onPress={() => {
                setBusqueda('');
                setFiltroViajes('todos');
              }}
              style={styles.limpiarBusquedaResultados}
            >
              <Text style={styles.limpiarBusquedaTexto}>Restablecer</Text>
              <Icono nombre="x" tamano={13} color={colors.primaryDark} />
            </Pressable>
          </View>
        ) : null}

        {error ? <ErrorBanner mensaje={error} accionTitulo="Reintentar" onAccion={cargar} /> : null}
        {mostrarCargaInicial && cargando && viajes.length === 0 && !refrescando ? (
          <SkeletonViajesConductor cantidad={3} />
        ) : null}
        </>}
        ListEmptyComponent={<>
        {!cargando && !viajes.length && !error ? (
          <EstadoVacio
            icono="map"
            titulo="Todavía no publicaste viajes"
            detalle="Publicá tu primer recorrido y empezá a compartir gastos con pasajeros."
            accionTitulo="Publicar viaje"
            onAccion={onPublicarViaje}
          />
        ) : null}

        {!cargando && viajes.length > 0 && viajesFiltrados.length === 0 ? (
          <EstadoVacio
            icono={tieneBusqueda ? 'search' : 'archive'}
            titulo={tieneBusqueda
              ? 'No encontramos viajes'
              : filtroViajes === 'activos' ? 'No tenés viajes activos' : 'Todavía no hay viajes cerrados'}
            detalle={tieneBusqueda
              ? `No hay recorridos que coincidan con "${busqueda.trim()}" entre los viajes cargados. ${hayMas ? 'Cargá más para ampliar la búsqueda al historial.' : 'Probá con otra localidad.'}`
              : filtroViajes === 'activos'
                ? hayMas ? 'No hay viajes activos entre los registros cargados. Cargá más para revisar el historial.' : 'Cuando publiques un recorrido, lo vas a encontrar en esta sección.'
                : hayMas ? 'No hay viajes cerrados entre los registros cargados. Cargá más para revisar el historial.' : 'Los viajes finalizados o cancelados van a aparecer acá.'}
            accionTitulo={tieneBusqueda ? 'Limpiar búsqueda' : 'Mostrar todos'}
            onAccion={() => {
              if (tieneBusqueda) setBusqueda('');
              else setFiltroViajes('todos');
            }}
            accionSecundariaTitulo={tieneBusqueda && filtroViajes !== 'todos' ? 'Restablecer filtros' : undefined}
            onAccionSecundaria={tieneBusqueda && filtroViajes !== 'todos'
              ? () => {
                setBusqueda('');
                setFiltroViajes('todos');
              }
              : undefined}
          />
        ) : null}
        </>}
        ListFooterComponent={<>
        {hayMas ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={cargandoMas ? 'Cargando más viajes' : 'Cargar más viajes'}
            accessibilityState={{ disabled: cargandoMas }}
            disabled={cargandoMas}
            onPress={() => { void cargarMas(); }}
            style={({ pressed }) => [
              styles.cargarMasViajes,
              pressed && !cargandoMas && styles.cargarMasViajesPresionado,
            ]}
          >
            {cargandoMas ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Text style={styles.cargarMasViajesTexto}>Cargar más viajes</Text>
            )}
          </Pressable>
        ) : null}
        </>}
      />
      <Modal
        visible={modalCompartirVisible}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={cerrarAficheCompartir}
      >
        <View style={styles.modalCompartirFondo}>
          <View style={[styles.modalCompartirTarjeta, { paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
            <ManijaPanelInferior />
            <View style={styles.modalCompartirEncabezado}>
              <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                <Text style={styles.modalCompartirTitulo}>{'Compartí este viaje'}</Text>
                <Text style={styles.modalCompartirSubtitulo}>
                  {'Historia vertical 9:16 · Imagen PNG en alta resolución'}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cerrar afiche"
                onPress={cerrarAficheCompartir}
                style={styles.modalCompartirCerrar}
              >
                <Icono nombre="x" tamano={19} color={colors.textMuted} />
              </Pressable>
            </View>
            <ScrollView
              style={{ flexGrow: 0, maxHeight: '66%' }}
              contentContainerStyle={styles.vistaAficheCompartir}
              showsVerticalScrollIndicator={false}
            >
              {cargandoParadasAfiche ? (
                <View style={{ padding: spacing.xl, alignItems: 'center', gap: spacing.sm }}>
                  <ActivityIndicator color={colors.primaryAction} />
                  <Text style={styles.modalCompartirSubtitulo}>Preparando el recorrido y sus paradas…</Text>
                </View>
              ) : viajesParaAfiche.length > 0 && enlaceAfiche ? (
                <ViewShot
                  ref={posterRef}
                  options={{
                    format: 'png',
                    quality: 1,
                    result: 'tmpfile',
                    width: 1080,
                    height: Math.max(1, Math.ceil(altoAficheCaptura * (1080 / anchoAfiche))),
                  }}
                  style={{ width: anchoAfiche }}
                  onLayout={evento => {
                    const alto = Math.ceil(evento.nativeEvent.layout.height);
                    setAltoAficheCaptura(actual => actual === alto ? actual : alto);
                  }}
                >
                  <AficheViajesCompartidos viajes={viajesParaAfiche} paradas={paradasAfiche} enlace={enlaceAfiche} ancho={anchoAfiche} />
                </ViewShot>
              ) : (
                <View style={{ padding: spacing.lg, alignItems: 'center', gap: spacing.sm }}>
                  <Icono nombre="link-2" tamano={24} color={colors.warning} />
                  <Text style={styles.enlaceCompartirError}>
                    {dominioEnlaces
                      ? 'No se encontraron los viajes seleccionados en la lista cargada.'
                      : 'Falta configurar EXPO_PUBLIC_APP_LINK_DOMAIN para generar enlaces públicos.'}
                  </Text>
                </View>
              )}
            </ScrollView>
            {enlaceAfiche ? (
              <>
                <Text style={styles.enlaceCompartirDetalle}>
                  El enlace también se puede compartir por separado como texto clickeable.
                </Text>
                <View style={styles.accionesCompartirAfiche}>
                  <BotonAccion
                    label={compartiendo ? 'Preparando…' : altoAficheCaptura > 0 ? 'Compartir imagen HD' : 'Preparando imagen…'}
                    variante="principal"
                    compacto
                    cargando={compartiendo}
                    disabled={compartiendo || cargandoParadasAfiche || altoAficheCaptura <= 0 || viajesParaAfiche.length === 0}
                    onPress={() => { void compartir(); }}
                    style={styles.accionCompartirAfiche}
                  />
                  <BotonAccion
                    label={viajeWhatsappCompartiendoId ? 'Preparando WhatsApp…' : 'Compartir por WhatsApp'}
                    variante="secundario"
                    compacto
                    cargando={viajeWhatsappCompartiendoId !== null}
                    disabled={compartiendo || viajeWhatsappCompartiendoId !== null || viajesParaAfiche.length === 0}
                    onPress={() => {
                      const viaje = viajesParaAfiche[0];
                      if (!viaje) return;
                      void compartirViajeWhatsapp({
                        id: viaje.id,
                        rol: 'conductor',
                        origen: localidadVisible(viaje.origen_tipo === 'evento' && viaje.origen_evento_ubicacion
                          ? viaje.origen_evento_ubicacion : viaje.origen),
                        destino: localidadVisible(viaje.destino_tipo === 'evento' && viaje.destino_evento_ubicacion
                          ? viaje.destino_evento_ubicacion : viaje.destino),
                        fechaSalida: viaje.fecha_salida,
                        eventoNombre: combinarNombresEventosWhatsapp(
                          viaje.origen_tipo === 'evento' ? viaje.origen : null,
                          viaje.destino_tipo === 'evento' ? viaje.destino : null,
                        ),
                        lugaresDisponibles: viaje.asientos_disponibles,
                        precioPorLugar: viaje.precio_por_asiento,
                        monedaCodigo: viaje.moneda_codigo,
                        monedaDecimales: viaje.moneda_decimales,
                      });
                    }}
                    leadingIcon={<Icono nombre="share-2" tamano={16} color={colors.primaryDark} />}
                    style={styles.accionCompartirAfiche}
                  />
                </View>
              </>
            ) : null}
          </View>
        </View>
      </Modal>

      <Modal
        visible={viajeAsientos !== null}
        transparent
        animationType="none"
        onRequestClose={() => { if (!guardandoAsientos) cerrarGestionAsientos(); }}
      >
        <View style={styles.modalAsientosFondo}>
          <HojaInferior
            visible={viajeAsientos !== null}
            onCerrar={() => { if (!guardandoAsientos) cerrarGestionAsientos(); }}
            cerrarAlArrastrar={!guardandoAsientos}
            style={styles.modalAsientosTarjeta}
          >
            <View style={styles.modalAsientosEncabezado}>
              <View style={styles.modalAsientosTitulos}>
                <Text style={styles.modalAsientosTitulo}>Administrar asientos</Text>
                <Text style={styles.modalAsientosDetalle} numberOfLines={2}>
                  {viajeAsientos ? `${localidadVisible(viajeAsientos.origen)} → ${localidadVisible(viajeAsientos.destino)}` : ''}
                </Text>
              </View>
              <BotonAccion
                label=""
                accessibilityLabel="Cerrar administración de asientos"
                variante="texto"
                disabled={guardandoAsientos}
                onPress={() => cerrarGestionAsientos()}
                leadingIcon={<Icono nombre="x" tamano={20} color={colors.textMuted} />}
                style={styles.modalAsientosCerrar}
              />
            </View>
            <SelectorModoGestionAsientos
              valor={modoGestionAsientos}
              deshabilitado={guardandoAsientos || cargandoDetalleAsientos}
              onCambiar={setModoGestionAsientos}
            />
            {viajeAsientos && !cargandoDetalleAsientos && !errorCargaAsientos ? (
              <View style={styles.modalAsientosLeyenda}>
                <LeyendaEstadosAsientos modoConductor={modoGestionAsientos} />
              </View>
            ) : null}
            {viajeAsientos ? (
              <ScrollView
                style={styles.modalAsientosScroll}
                contentContainerStyle={styles.modalAsientosContenido}
                showsVerticalScrollIndicator={false}
                nestedScrollEnabled
              >
                {cargandoDetalleAsientos ? (
                  <View style={styles.modalAsientosCargando} accessibilityRole="progressbar" accessibilityLabel="Sincronizando el plano del vehículo">
                    <ActivityIndicator color={colors.primary} size="large" />
                    <Text style={styles.modalAsientosCargandoTexto}>Sincronizando la distribución de asientos…</Text>
                  </View>
                ) : errorCargaAsientos ? (
                  <View style={styles.modalAsientosError}>
                    <Icono nombre="alert-circle" tamano={22} color={colors.danger} />
                    <Text style={styles.modalAsientosErrorTexto} accessibilityRole="alert">{errorCargaAsientos}</Text>
                    <BotonAccion
                      label="Reintentar carga"
                      variante="secundario"
                      onPress={reintentarCargaAsientos}
                      style={styles.modalAsientosReintentar}
                    />
                  </View>
                ) : (
                  <>
                    <SelectorAsientos
                      layout={viajeAsientos.layout_asientos}
                      bloqueados={viajeAsientos.asientos_bloqueados ?? []}
                      ocupados={viajeAsientos.asientos_ocupados ?? []}
                      noDisponibles={asientosNoDisponiblesBorrador}
                      reservados={viajeAsientos.asientos_reservados ?? []}
                      reservadosPendientes={viajeAsientos.asientos_reservados_pendientes ?? []}
                      ocupadosConductor={asientosOcupadosBorrador}
                      modoConductor={modoGestionAsientos}
                      onCambiarNoDisponibles={setAsientosNoDisponiblesBorrador}
                      onCambiarOcupadosConductor={setAsientosOcupadosBorrador}
                      seleccionados={[]}
                      maximoSeleccionable={60}
                      precioPorAsiento={0}
                      cantidadAsientos={viajeAsientos.asientos_totales}
                      vehiculoModelo={viajeAsientos.vehiculo_marca_modelo ?? viajeAsientos.tipo_vehiculo}
                      onChange={() => undefined}
                      deshabilitado={guardandoAsientos}
                      mostrarLeyenda={false}
                    />
                    {errorAsientos ? <ErrorBanner mensaje={errorAsientos} onCerrar={() => setErrorAsientos(null)} /> : null}
                  </>
                )}
              </ScrollView>
            ) : null}
            <View style={styles.modalAsientosAcciones}>
              <BotonAccion
                label="Cancelar"
                variante="texto"
                disabled={guardandoAsientos}
                onPress={() => cerrarGestionAsientos()}
                style={styles.modalAsientosCancelar}
                labelStyle={styles.modalAsientosCancelarTexto}
              />
              <BotonAccion
                label={guardandoAsientos ? 'Guardando…' : 'Guardar cambios'}
                variante="principal"
                cargando={guardandoAsientos}
                disabled={cargandoDetalleAsientos || Boolean(errorCargaAsientos) || !hayCambiosAsientos || guardandoAsientos}
                onPress={() => { void guardarAsientosConFeedback(); }}
                leadingIcon={<Icono nombre="check" tamano={17} color={colors.onPrimary} />}
                style={styles.modalAsientosGuardar}
                labelStyle={styles.modalAsientosGuardarTexto}
              />
            </View>
          </HojaInferior>
        </View>
      </Modal>
      <PanelConfirmacionAccion
        visible={viajeCancelando !== null}
        titulo="¿Cancelar este viaje?"
        mensaje="Vamos a avisar a los pasajeros y liberar las reservas asociadas. Esta acción no se puede deshacer."
        icono="calendar"
        textoConfirmar="Cancelar viaje"
        textoCancelar="Mantener viaje"
        cargando={cancelandoViaje}
        error={errorCancelacion}
        onConfirmar={ejecutarCancelacion}
        onCancelar={() => {
          if (cancelandoViaje) return;
          setViajeCancelando(null);
          setErrorCancelacion(null);
        }}
      />
      {renderToast}
    </ScreenContainer>
  );
}


