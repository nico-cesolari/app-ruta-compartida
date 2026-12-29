// Archivo: mobile/src/presentation/screens/PantallaPaquetes.tsx
/** Presenta las solicitudes y el estado de los paquetes asociados a viajes. */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  AppState,
  FlatList,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { colors, radius, spacing } from '../../core/theme/theme';
import { normalizarLocalidad, resumenViajeVisible } from '../../core/utils/localidad';
import { Encabezado } from '../components/Encabezado';
import { EstadoVacio } from '../components/EstadoVacio';
import { ErrorBanner } from '../components/errors/BannerError';
import { Icono } from '../components/Icono';
import { PaqueteCard, type PackageRequest } from '../../modules/paquetes';
import { SkeletonPaquetes } from '../components/SkeletonContenido';
import { ScreenContainer } from '../components/ScreenContainer';
import { usePaquetes } from '../hooks/usePaquetes';
import { useServiciosAlmacenamiento } from '../hooks/useServiciosAlmacenamiento';
import { useAuth } from '../context/AuthContext';
import { agregarPagoPendiente, leerPagosPendientes, quitarPagoPendiente } from '../utils/PagosPendientesLocal';

type FiltroPaquetes = 'todos' | 'pendientes' | 'en_curso' | 'finalizados';

function coincideFiltro(paquete: PackageRequest, filtro: FiltroPaquetes): boolean {
  switch (filtro) {
    case 'pendientes':
      return paquete.estado === 'pendiente' || paquete.estado === 'pendiente_pago';
    case 'en_curso':
      return paquete.estado === 'aceptado';
    case 'finalizados':
      return paquete.estado === 'entregado' || paquete.estado === 'cancelado';
    default:
      return true;
  }
}

function coincideBusqueda(paquete: PackageRequest, termino: string): boolean {
  if (!termino) return true;
  return [
    paquete.descripcion,
    paquete.destinatario,
    paquete.telefonoDestinatario,
    paquete.tamano,
    resumenViajeVisible(paquete.viajeResumen),
  ].some(valor => normalizarLocalidad(valor).includes(termino));
}

interface Props {
  onVolver?: () => void;
  onBuscarViajes?: () => void;
}

export function PaquetesScreen({ onVolver, onBuscarViajes }: Props) {
  const {
    paquetes, cargando, cargandoMas, hayMas, error, recargar, cargarMas,
    cancelar, cancelandoIds, iniciarCheckoutSena, consultarEstadoSena,
  } = usePaquetes();
  const { usuario } = useAuth();
  const almacenamiento = useServiciosAlmacenamiento();
  const clavePagoPendiente = usuario?.googleId
    ? `checkout_sena_pendiente:${usuario.googleId}`
    : null;
  const conciliandoPagoRef = useRef(false);
  const [filtroActivo, setFiltroActivo] = useState<FiltroPaquetes>('todos');
  const [busqueda, setBusqueda] = useState('');
  const [operacionSena, setOperacionSena] = useState<{
    paqueteId: string;
    tipo: 'pagar' | 'verificar';
  } | null>(null);
  const operacionSenaRef = useRef<string | null>(null);
  const [pagosPorVerificar, setPagosPorVerificar] = useState<string[]>([]);

  const actualizarPagoPendiente = useCallback(async (paqueteId: string, agregar: boolean) => {
    if (!clavePagoPendiente) return;
    const ids = leerPagosPendientes(await almacenamiento.leerDatoLocal(clavePagoPendiente));
    const actualizados = agregar
      ? agregarPagoPendiente(ids, paqueteId)
      : quitarPagoPendiente(ids, paqueteId);
    if (actualizados.length) {
      await almacenamiento.guardarDatoLocal(clavePagoPendiente, JSON.stringify(actualizados));
    } else {
      await almacenamiento.eliminarDatoLocal(clavePagoPendiente);
    }
    setPagosPorVerificar(actualizados);
  }, [almacenamiento, clavePagoPendiente]);

  const recuperarPagoPendiente = useCallback(async () => {
    if (!clavePagoPendiente || !consultarEstadoSena || conciliandoPagoRef.current || operacionSenaRef.current) return;
    conciliandoPagoRef.current = true;
    try {
      const ids = leerPagosPendientes(await almacenamiento.leerDatoLocal(clavePagoPendiente));
      setPagosPorVerificar(ids);
      if (!ids.length) return;
      const restantes: string[] = [];
      let pagosConfirmados = 0;
      for (const paqueteId of ids) {
        try {
          const estado = await consultarEstadoSena(paqueteId);
          if (estado.estadoPagoSena === 'pagada') pagosConfirmados += 1;
          else restantes.push(paqueteId);
        } catch {
          // Un timeout o modo avión no elimina el pago pendiente de verificar.
          restantes.push(paqueteId);
        }
      }
      if (restantes.length) {
        await almacenamiento.guardarDatoLocal(clavePagoPendiente, JSON.stringify(restantes));
      } else {
        await almacenamiento.eliminarDatoLocal(clavePagoPendiente);
      }
      setPagosPorVerificar(restantes);
      if (pagosConfirmados) {
        await recargar();
        Alert.alert(
          pagosConfirmados === 1 ? 'Seña confirmada' : 'Señas confirmadas',
          pagosConfirmados === 1
            ? 'Mercado Pago confirmó un pago mientras estabas fuera de la app.'
            : `Mercado Pago confirmó ${pagosConfirmados} pagos mientras estabas fuera de la app.`,
        );
      }
    } catch {
      // Se conserva el registro local para volver a consultar cuando haya conexión.
    } finally {
      conciliandoPagoRef.current = false;
    }
  }, [almacenamiento, clavePagoPendiente, consultarEstadoSena, recargar]);

  useEffect(() => {
    void recuperarPagoPendiente();
    const suscripcion = AppState.addEventListener('change', estado => {
      if (estado === 'active') {
        void recargar();
        void recuperarPagoPendiente();
      }
    });
    return () => suscripcion.remove();
  }, [recargar, recuperarPagoPendiente]);

  /** Evita dos operaciones simultáneas y deja que el backend sea quien confirme el pago. */
  const ejecutarOperacionSena = useCallback(async (
    paqueteId: string,
    tipo: 'pagar' | 'verificar',
  ) => {
    if (operacionSenaRef.current || conciliandoPagoRef.current) return;
    operacionSenaRef.current = paqueteId;
    setOperacionSena({ paqueteId, tipo });
    try {
      if (tipo === 'pagar') {
        if (clavePagoPendiente) {
          // Se escribe antes de la petición: un timeout no permite asumir que no se creó el checkout.
          await actualizarPagoPendiente(paqueteId, true);
        }
        if (!iniciarCheckoutSena) {
          throw new Error('El checkout de señas no está disponible. Actualizá la aplicación.');
        }
        const checkout = await iniciarCheckoutSena(paqueteId);
        if (!checkout.initPoint?.startsWith('https://')) {
          throw new Error('Mercado Pago no devolvió un enlace de pago seguro.');
        }
        await Linking.openURL(checkout.initPoint);
        Alert.alert(
          'Checkout de Mercado Pago abierto',
          'Completá el pago y volvé a Mis paquetes. Después tocá “Verificar seña”; el estado solo cambiará cuando el servidor confirme el pago.',
        );
      } else {
        if (!consultarEstadoSena) {
          throw new Error('La verificación de señas no está disponible. Actualizá la aplicación.');
        }
        if (clavePagoPendiente) {
          await actualizarPagoPendiente(paqueteId, true);
        }
        const estado = await consultarEstadoSena(paqueteId);
        await recargar();
        if (estado.estadoPagoSena === 'pagada' && clavePagoPendiente) {
          await actualizarPagoPendiente(paqueteId, false);
        }
        Alert.alert(
          estado.estadoPagoSena === 'pagada' ? 'Seña confirmada' : 'Pago todavía pendiente',
          estado.estadoPagoSena === 'pagada'
            ? 'Mercado Pago confirmó la seña. El estado actualizado ya está disponible en tus envíos.'
            : 'Todavía no encontramos una seña aprobada por el importe esperado. Si acabás de pagar, esperá unos segundos y volvé a verificar.',
        );
      }
    } catch (cause) {
      if (tipo === 'pagar' && consultarEstadoSena) {
        // La conexión pudo cortarse después de que el servidor/proveedor recibiera la solicitud.
        // Antes de ofrecer otro intento, consultamos el estado autoritativo.
        try {
          const estado = await consultarEstadoSena(paqueteId);
          await recargar();
          if (estado.estadoPagoSena === 'pagada') {
            if (clavePagoPendiente) await actualizarPagoPendiente(paqueteId, false);
            Alert.alert('Seña confirmada', 'El servidor confirmó el pago aunque la respuesta inicial se haya interrumpido.');
            return;
          }
        } catch {
          // El estado sigue siendo desconocido; el marcador se conserva para la próxima conexión.
        }
        Alert.alert(
          'No pudimos confirmar el inicio del pago',
          'La conexión se interrumpió y no sabemos si Mercado Pago recibió la solicitud. No repitas el pago todavía: recuperá la conexión y tocá “Verificar seña” antes de volver a abrir el checkout.',
        );
      } else {
        Alert.alert(
          tipo === 'pagar' ? 'No se pudo abrir el pago' : 'No se pudo verificar la seña',
          cause instanceof Error ? cause.message : 'Revisá tu conexión e intentá nuevamente.',
        );
      }
    } finally {
      operacionSenaRef.current = null;
      setOperacionSena(null);
    }
  }, [actualizarPagoPendiente, clavePagoPendiente, consultarEstadoSena, iniciarCheckoutSena, recargar]);

  const pagarSena = useCallback((paqueteId: string) => {
    void ejecutarOperacionSena(paqueteId, 'pagar');
  }, [ejecutarOperacionSena]);

  const verificarSena = useCallback((paqueteId: string) => {
    void ejecutarOperacionSena(paqueteId, 'verificar');
  }, [ejecutarOperacionSena]);

  const conteos = useMemo(() => ({
    todos: paquetes.length,
    pendientes: paquetes.filter(paquete => coincideFiltro(paquete, 'pendientes')).length,
    en_curso: paquetes.filter(paquete => coincideFiltro(paquete, 'en_curso')).length,
    finalizados: paquetes.filter(paquete => coincideFiltro(paquete, 'finalizados')).length,
  }), [paquetes]);

  const paquetesFiltrados = useMemo(() => {
    const termino = normalizarLocalidad(busqueda);
    return paquetes.filter(paquete =>
      coincideFiltro(paquete, filtroActivo) && coincideBusqueda(paquete, termino),
    );
  }, [busqueda, filtroActivo, paquetes]);

  const filtros: { id: FiltroPaquetes; titulo: string }[] = [
    { id: 'todos', titulo: 'Todos' },
    { id: 'pendientes', titulo: 'Pendientes' },
    { id: 'en_curso', titulo: 'En curso' },
    { id: 'finalizados', titulo: 'Finalizados' },
  ];

  const limpiarFiltros = () => {
    setBusqueda('');
    setFiltroActivo('todos');
  };

  return (
    <ScreenContainer>
      <FlatList
        data={paquetesFiltrados}
        keyExtractor={paquete => paquete.id}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.lista}
        renderItem={({ item }) => (
          <PaqueteCard
            paquete={item}
            onCancelar={cancelar}
            cancelando={cancelandoIds.has(item.id)}
            onPagarSena={pagarSena}
            onActualizarSena={verificarSena}
            pagandoSena={operacionSena?.paqueteId === item.id && operacionSena?.tipo === 'pagar'}
            verificandoSena={operacionSena?.paqueteId === item.id && operacionSena?.tipo === 'verificar'}
          />
        )}
        refreshControl={
          <RefreshControl
            refreshing={cargando}
            onRefresh={recargar}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          <>
            <Encabezado
              titulo="Mis paquetes"
              subtitulo="Envíos que pediste en cada viaje"
              onVolver={onVolver}
            />
            {error ? <ErrorBanner mensaje={error} accionTitulo="Reintentar" onAccion={() => { void recargar(); }} /> : null}
            {pagosPorVerificar.length > 0 ? (
              <View style={styles.alertaPagoPendiente}>
                <View style={styles.alertaPagoFila}>
                  <Icono nombre="clock" tamano={19} color={colors.primaryDark} />
                  <View style={styles.alertaPagoTextos}>
                    <Text style={styles.alertaPagoTitulo}>
                      {pagosPorVerificar.length === 1
                        ? 'Hay una seña pendiente de verificación'
                        : `Hay ${pagosPorVerificar.length} señas pendientes de verificación`}
                    </Text>
                    <Text style={styles.alertaPagoDetalle}>
                      No vuelvas a iniciar el pago hasta comprobar su estado. La app volverá a consultar al servidor cuando haya conexión.
                    </Text>
                  </View>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Verificar señas pendientes"
                  accessibilityState={{ disabled: Boolean(operacionSena) }}
                  disabled={Boolean(operacionSena)}
                  onPress={() => { void recuperarPagoPendiente(); }}
                  style={styles.alertaPagoAccion}
                >
                  <Text style={styles.alertaPagoAccionTexto}>Verificar ahora</Text>
                </Pressable>
              </View>
            ) : null}
            {paquetes.length > 0 ? (
              <>
                <View style={styles.seccionLista}>
                  <Text accessibilityRole="header" style={styles.tituloSeccion}>Tus envíos</Text>
                  <Text style={styles.detalleSeccion}>
                    {paquetes.length} {paquetes.length === 1 ? 'envío cargado' : 'envíos cargados'}
                  </Text>
                </View>
                <View style={styles.controles}>
                  <Text accessibilityRole="header" style={styles.etiquetaControl}>Buscar un envío</Text>
                  <View style={styles.busqueda}>
                  <Icono nombre="search" tamano={18} color={colors.textMuted} />
                  <TextInput
                    accessibilityLabel="Buscar paquetes"
                    accessibilityHint="Filtra los paquetes ya cargados por descripción, destinatario o recorrido. Cargá más para ampliar la búsqueda al historial."
                    value={busqueda}
                    onChangeText={setBusqueda}
                    placeholder="Buscar en los envíos cargados"
                    placeholderTextColor={colors.textMuted}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="search"
                    maxLength={80}
                    style={styles.busquedaInput}
                  />
                  {busqueda.length > 0 ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Limpiar búsqueda"
                      hitSlop={8}
                      onPress={() => setBusqueda('')}
                      style={({ pressed }) => [styles.limpiar, pressed && styles.limpiarPresionado]}
                    >
                      <Icono nombre="x-circle" tamano={18} color={colors.textMuted} />
                    </Pressable>
                  ) : null}
                </View>
                <View accessibilityRole="radiogroup" accessibilityLabel="Filtrar paquetes">
                  <Text accessibilityRole="header" style={styles.etiquetaControl}>Estado del envío</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.filtros}
                  >
                    {filtros.map(opcion => {
                      const seleccionado = filtroActivo === opcion.id;
                      return (
                        <Pressable
                          key={opcion.id}
                          accessibilityRole="radio"
                          accessibilityLabel={`${opcion.titulo}, ${conteos[opcion.id]} paquetes`}
                          accessibilityState={{ selected: seleccionado }}
                          onPress={() => setFiltroActivo(opcion.id)}
                          style={({ pressed }) => [
                            styles.filtro,
                            seleccionado && styles.filtroActivo,
                            pressed && styles.filtroPresionado,
                          ]}
                        >
                          <Text style={[styles.filtroTexto, seleccionado && styles.filtroTextoActivo]}>
                            {opcion.titulo}
                          </Text>
                          <Text style={[styles.filtroCantidad, seleccionado && styles.filtroCantidadActiva]}>
                            {conteos[opcion.id]}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
                </View>
                <View
                  accessibilityLiveRegion="polite"
                  accessibilityRole="text"
                  accessibilityLabel={`${paquetesFiltrados.length} de ${paquetes.length} envíos visibles`}
                  style={styles.resumenResultados}
                >
                  <Text style={styles.resultadosTexto}>
                    {paquetesFiltrados.length} {paquetesFiltrados.length === 1 ? 'envío visible' : 'envíos visibles'}
                  </Text>
                  {busqueda.trim() || filtroActivo !== 'todos' ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Restablecer búsqueda y filtros"
                      onPress={limpiarFiltros}
                      style={({ pressed }) => [styles.restablecerFiltros, pressed && styles.filtroPresionado]}
                    >
                      <Text style={styles.restablecerFiltrosTexto}>Restablecer</Text>
                      <Icono nombre="x" tamano={13} color={colors.primaryDark} />
                    </Pressable>
                  ) : null}
                </View>
              </>
            ) : null}
          </>
        }
        ListFooterComponent={
          hayMas ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cargar más paquetes"
              accessibilityState={{ disabled: cargandoMas }}
              disabled={cargandoMas}
              onPress={() => { void cargarMas(); }}
              style={({ pressed }) => [
                styles.cargarMas,
                pressed && !cargandoMas && styles.cargarMasPresionado,
              ]}
            >
              {cargandoMas ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Text style={styles.cargarMasTexto}>Cargar más paquetes</Text>
              )}
            </Pressable>
          ) : undefined
        }
        ListEmptyComponent={
          paquetes.length > 0 ? (
            <EstadoVacio
              icono="search"
              titulo={busqueda.trim() ? 'No encontramos envíos' : 'No hay paquetes en este estado'}
              accionTitulo="Limpiar filtros"
              onAccion={limpiarFiltros}
            />
          ) : error ? undefined : cargando ? (
            <SkeletonPaquetes cantidad={3} />
          ) : (
            <EstadoVacio
              icono="package"
              titulo="Todavía no pediste ningún envío"
              detalle="Buscá un viaje que acepte paquetes y tocá “Enviar un paquete”."
              accionTitulo="Buscar viajes"
              onAccion={onBuscarViajes}
            />
          )
        }
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  lista: { paddingBottom: spacing.lg, flexGrow: 1 },
  alertaPagoPendiente: {
    marginTop: spacing.sm,
    marginBottom: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
    backgroundColor: colors.primarySoft,
    gap: spacing.sm,
  },
  alertaPagoFila: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  alertaPagoTextos: { flex: 1, gap: 4 },
  alertaPagoTitulo: { color: colors.primaryDark, fontSize: 13, fontWeight: '800' },
  alertaPagoDetalle: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  alertaPagoAccion: { minHeight: 38, alignSelf: 'flex-start', justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.pill, backgroundColor: colors.surface },
  alertaPagoAccionTexto: { color: colors.primaryDark, fontSize: 12, fontWeight: '800' },
  seccionLista: { marginTop: spacing.sm, marginBottom: spacing.sm, gap: 2 },
  tituloSeccion: { color: colors.ink, fontSize: 16, lineHeight: 21, fontWeight: '800' },
  detalleSeccion: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  etiquetaControl: { color: colors.textMuted, fontSize: 11, lineHeight: 15, fontWeight: '800', letterSpacing: 0.65, textTransform: 'uppercase' },
  resumenResultados: { minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, marginTop: spacing.xs, marginBottom: spacing.sm, paddingHorizontal: 2 },
  resultadosTexto: { color: colors.textMuted, fontSize: 12, lineHeight: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
  restablecerFiltros: { minHeight: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: spacing.sm, borderRadius: radius.pill, backgroundColor: colors.primarySoft },
  restablecerFiltrosTexto: { color: colors.primaryDark, fontSize: 11, fontWeight: '800' },
  cargarMas: {
    minHeight: 46,
    marginTop: spacing.sm,
    marginBottom: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
    backgroundColor: colors.surface,
  },
  cargarMasPresionado: { backgroundColor: colors.primarySoft },
  cargarMasTexto: { color: colors.primaryDark, fontSize: 13, fontWeight: '700' },
  finLista: {
    paddingVertical: spacing.md,
    color: colors.textMuted,
    fontSize: 12,
    textAlign: 'center',
  },
  controles: { gap: spacing.sm, marginTop: -spacing.xs, marginBottom: spacing.md },
  busqueda: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  busquedaInput: {
    flex: 1,
    minWidth: 0,
    minHeight: 46,
    paddingVertical: 0,
    color: colors.ink,
    fontSize: 14,
  },
  limpiar: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  limpiarPresionado: { backgroundColor: colors.primarySoft },
  filtros: { gap: spacing.xs, paddingRight: spacing.xs, paddingVertical: 1 },
  filtro: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  filtroActivo: { backgroundColor: colors.primarySoft, borderColor: colors.primarySoftBorder },
  filtroPresionado: { opacity: 0.72 },
  filtroTexto: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  filtroTextoActivo: { color: colors.primaryDark },
  filtroCantidad: {
    minWidth: 19,
    height: 19,
    paddingHorizontal: 4,
    borderRadius: radius.pill,
    overflow: 'hidden',
    backgroundColor: colors.background,
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 19,
    fontWeight: '800',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  filtroCantidadActiva: { color: colors.primaryDark, backgroundColor: colors.surface },
});
