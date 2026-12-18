// Archivo: mobile/src/presentation/screens/PantallaNotificaciones.tsx
/** Presenta las notificaciones y permite gestionar su estado de lectura. */
import React, { useMemo, useState } from 'react';
import { Pressable, RefreshControl, SectionList, Text, TextInput, View } from 'react-native';
import type { NotificacionDto } from '../../modules/viajes';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../core/theme/theme';
import { BotonAccion } from '../components/BotonAccion';
import { Icono } from '../components/Icono';
import { TarjetaNotificacion } from '../components/TarjetaNotificacion';
import { SkeletonNotificaciones } from '../components/SkeletonContenido';
import { EstadoVacio } from '../components/EstadoVacio';
import { ErrorBanner } from '../components/errors/BannerError';
import { useServiciosNotificaciones } from '../hooks/useServiciosNotificaciones';
import { useGestionNotificaciones } from '../hooks/useGestionNotificaciones';
import { styles } from '../styles/Notificaciones.styles';
import { useDialogosAplicacion } from '../hooks/useDialogosAplicacion';
import {
  agruparNotificacionesPorFecha,
  buscarNotificaciones,
  filtrarNotificacionesPorEstado,
  type FiltroNotificaciones,
} from '../utils/Notificaciones.utils';

interface Props {
  onVolver: () => void;
  onAbrirConversacion: (id: string, mensajeId?: string) => void;
  onAbrirChatAmigo: (id: string, mensajeId?: string) => void;
  onAbrirReservas: (vista?: 'mias' | 'recibidas', viajeId?: string | null) => void;
  onAbrirSeguimiento: (viajeId: string) => void;
  onAbrirSolicitudesViaje: () => void;
  onAbrirPaquetes: () => void;
}
interface SeccionNotificaciones { key: string; title: string; data: NotificacionDto[]; }

interface FiltroProps { valor: FiltroNotificaciones; seleccionado: FiltroNotificaciones; titulo: string; cantidad: number; onPress: (valor: FiltroNotificaciones) => void; }

function OpcionFiltroNotificaciones({ valor, seleccionado, titulo, cantidad, onPress }: FiltroProps) {
  const activa = valor === seleccionado;
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: activa }}
      accessibilityLabel={titulo + ', ' + cantidad + ' notificaciones'}
      onPress={() => onPress(valor)}
      style={({ pressed }) => [styles.filtro, activa && styles.filtroActivo, pressed && styles.presionada]}
    >
      <Text numberOfLines={1} style={[styles.filtroTexto, activa && styles.filtroTextoActivo]}>{titulo}</Text>
      {cantidad > 0 ? (
        <View style={[styles.filtroCantidad, activa && styles.filtroCantidadActiva]}>
          <Text style={[styles.filtroCantidadTexto, activa && styles.filtroCantidadTextoActivo]}>{cantidad}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export function NotificacionesScreen({
  onVolver, onAbrirConversacion, onAbrirChatAmigo, onAbrirReservas, onAbrirSeguimiento,
  onAbrirSolicitudesViaje, onAbrirPaquetes,
}: Props) {
  const insets = useSafeAreaInsets();
  const { alertar, renderDialogo, renderToast } = useDialogosAplicacion();
  const [filtro, setFiltro] = useState<FiltroNotificaciones>('todas');
  const [busqueda, setBusqueda] = useState('');
  const [busquedaEnfocada, setBusquedaEnfocada] = useState(false);
  const servicios = useServiciosNotificaciones();
  const gestion = useGestionNotificaciones({
    servicios, onAbrirConversacion, onAbrirChatAmigo, onAbrirReservas, onAbrirSeguimiento,
    onAbrirSolicitudesViaje, onAbrirPaquetes,
  });
  const {
    notificaciones, nuevas, anteriores, noLeidas, cargando, refrescando, marcandoTodas, marcandoIds, limpiandoTodas, error,
    tarjetaAbierta, setTarjetaAbierta, avisoDeshacer, cargar, cargarMas, hayMas, cargandoMas,
    marcarTodas, marcarComoLeida, limpiarTodas, abrir, eliminarConDeshacer, deshacerEliminacion,
  } = gestion;

  const notificacionesFiltradas = useMemo(
    () => filtrarNotificacionesPorEstado(notificaciones, filtro),
    [notificaciones, filtro],
  );
  const notificacionesVisibles = useMemo(
    () => buscarNotificaciones(notificacionesFiltradas, busqueda),
    [notificacionesFiltradas, busqueda],
  );
  const secciones: SeccionNotificaciones[] = [];
  if (!cargando) {
    const gruposPorFecha = agruparNotificacionesPorFecha(notificacionesVisibles);
    for (const grupo of gruposPorFecha) {
      const data = [...grupo.sinLeer, ...grupo.leidas];
      if (data.length > 0) {
        secciones.push({ key: grupo.clave, title: grupo.etiqueta, data });
      }
    }
  }

  const confirmarLimpiarNotificaciones = () => {
    alertar(
      '¿Limpiar todas las notificaciones?',
      'Se eliminarán las notificaciones de esta bandeja. Esta acción no modifica tus reservas ni tus conversaciones.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Limpiar', style: 'default', onPress: () => { void limpiarTodas(); } },
      ],
    );
  };

  return (
    <View style={styles.flex}>
      <SafeAreaView style={styles.segura} edges={['top', 'left', 'right']}>
        <View style={styles.pantalla}>
          <SectionList<NotificacionDto, SeccionNotificaciones>
            sections={secciones}
            nestedScrollEnabled
            directionalLockEnabled
            keyExtractor={notificacion => notificacion.id}
            contentContainerStyle={styles.contenidoScroll}
            alwaysBounceVertical
            stickySectionHeadersEnabled={false}
            keyboardShouldPersistTaps="handled"
            extraData={tarjetaAbierta}
            initialNumToRender={6}
            maxToRenderPerBatch={6}
            updateCellsBatchingPeriod={50}
            windowSize={7}
            refreshControl={
              <RefreshControl refreshing={refrescando} onRefresh={() => { void cargar(true); }}
                tintColor={colors.primaryAction} colors={[colors.primaryAction]} progressBackgroundColor={colors.surface} />
            }
            ListHeaderComponent={
              <>
                <View style={styles.encabezado}>
                  <Pressable onPress={onVolver} accessibilityRole="button" accessibilityLabel="Volver"
                    style={({ pressed }) => [styles.botonVolver, pressed && styles.presionada]}>
                    <Icono nombre="arrow-left" tamano={21} color={colors.primaryDark} />
                  </Pressable>
                  <View style={styles.encabezadoTextos}>
                    <Text style={styles.tituloPantalla} accessibilityRole="header">Notificaciones</Text>
                    <Text style={styles.subtituloPantalla}>Avisos de tus viajes, reservas y mensajes</Text>
                  </View>
                  {noLeidas > 0 ? (
                    <BotonAccion label={marcandoTodas ? 'Marcando…' : 'Marcar todo leído'}
                      accessibilityLabel="Marcar todas las notificaciones como leídas" variante="secundario"
                      cargando={marcandoTodas || marcandoIds.size > 0} disabled={marcandoTodas || limpiandoTodas || marcandoIds.size > 0}
                      onPress={() => { void marcarTodas(); }} style={styles.marcarLeidas} labelStyle={styles.marcarLeidasTexto} />
                  ) : null}
                </View>

                {notificaciones.length > 0 ? (
                  <View style={[styles.busquedaContenedor, busquedaEnfocada && styles.busquedaActiva]}>
                    <Icono nombre="search" tamano={18} color={colors.textMuted} />
                    <TextInput
                      accessibilityLabel="Buscar notificaciones"
                      placeholder="Buscar por nombre, viaje o mensaje"
                      placeholderTextColor={colors.textMuted}
                      value={busqueda}
                      onChangeText={setBusqueda}
                      onFocus={() => setBusquedaEnfocada(true)}
                      onBlur={() => setBusquedaEnfocada(false)}
                      returnKeyType="search"
                      autoCorrect={false}
                      autoCapitalize="none"
                      maxLength={80}
                      style={styles.busquedaInput}
                    />
                    {busqueda.length > 0 ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Limpiar búsqueda"
                        hitSlop={8}
                        onPress={() => setBusqueda('')}
                        style={({ pressed }) => [styles.limpiarBusqueda, pressed && styles.presionada]}
                      >
                        <Icono nombre="x-circle" tamano={17} color={colors.textMuted} />
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}
                {busqueda.trim().length > 0 ? (
                  <Text style={styles.resultadosBusqueda} accessibilityLiveRegion="polite">
                    {notificacionesVisibles.length === 1 ? '1 resultado' : `${notificacionesVisibles.length} resultados`}
                  </Text>
                ) : null}

                {notificaciones.length > 0 ? (
                  <View style={styles.filtros} accessibilityRole="tablist">
                    <OpcionFiltroNotificaciones valor="todas" seleccionado={filtro} titulo="Todas" cantidad={notificaciones.length} onPress={setFiltro} />
                    <OpcionFiltroNotificaciones valor="sin-leer" seleccionado={filtro} titulo="Sin leer" cantidad={nuevas.length} onPress={setFiltro} />
                    <OpcionFiltroNotificaciones valor="leidas" seleccionado={filtro} titulo="Leídas" cantidad={anteriores.length} onPress={setFiltro} />
                  </View>
                ) : null}

                {!cargando && notificaciones.length > 0 ? (
                  <View style={styles.limpiarNotificacionesFila}>
                    <BotonAccion label={limpiandoTodas ? 'Limpiando…' : 'Limpiar historial'}
                      accessibilityLabel="Limpiar todas las notificaciones"
                      accessibilityHint="Solicita confirmación antes de quitar todas las notificaciones."
                      variante="texto" disabled={limpiandoTodas || marcandoTodas || marcandoIds.size > 0}
                      leadingIcon={<Icono nombre="trash-2" tamano={15} color={colors.textMuted} />}
                      onPress={confirmarLimpiarNotificaciones}
                      style={styles.limpiarNotificacionesBoton} labelStyle={styles.limpiarNotificacionesTexto} />
                  </View>
                ) : null}

                {error ? <ErrorBanner mensaje={error} tono="calido" accionTitulo="Reintentar" onAccion={() => { void cargar(); }} /> : null}
                {cargando ? <SkeletonNotificaciones cantidad={3} /> : null}
              </>
            }
            renderSectionHeader={({ section }) => (
              <View style={styles.seccion}>
                <View style={styles.encabezadoSeccion}>
                  <Text style={styles.etiquetaSeccion}>{section.title}</Text>
                  <View style={styles.lineaSeccion} />
                  <Text style={styles.cantidadSeccion}
                    accessibilityLabel={section.data.length + ' notificaciones ' + section.title.toLowerCase()}
                    accessibilityLiveRegion="polite">{section.data.length}</Text>
                </View>
              </View>
            )}
            renderItem={({ item }) => (
              <TarjetaNotificacion notificacion={item} abierta={tarjetaAbierta === item.id}
                marcando={marcandoIds.has(item.id)} onMarcarLeida={() => { void marcarComoLeida(item); }}
                onCambiarAbierta={setTarjetaAbierta} onAbrir={() => { void abrir(item); }} onEliminar={eliminarConDeshacer} />
            )}
            ListEmptyComponent={
              !cargando && !error && notificaciones.length === 0 ? (
                <EstadoVacio icono="bell" titulo="Sin notificaciones"
                  accionTitulo="Ver mis reservas" onAccion={() => onAbrirReservas('mias')} />
              ) : !cargando && !error && notificacionesVisibles.length === 0 && hayMas ? (
                <View style={styles.vacioFiltro} accessibilityLiveRegion="polite">
                  <View style={styles.vacioFiltroIcono}>
                    <Icono nombre="archive" tamano={23} color={colors.primaryDark} />
                  </View>
                  <Text style={styles.vacioFiltroTitulo}>Todavía hay historial por revisar</Text>
                  <Text style={styles.vacioFiltroDetalle}>
                    No hay coincidencias en esta página. Cargá registros anteriores para ampliar la búsqueda.
                  </Text>
                  <BotonAccion
                    label={cargandoMas ? 'Cargando anteriores…' : 'Cargar anteriores'}
                    variante="secundario" compacto cargando={cargandoMas}
                    onPress={() => { void cargarMas(); }}
                  />
                </View>
              ) : !cargando && !error && notificacionesVisibles.length === 0 ? (
                <View style={styles.vacioFiltro} accessibilityLiveRegion="polite">
                  <View style={styles.vacioFiltroIcono}>
                    <Icono nombre={busqueda.trim() ? 'search' : filtro === 'sin-leer' ? 'check-circle' : 'archive'} tamano={23} color={colors.primaryDark} />
                  </View>
                  <Text style={styles.vacioFiltroTitulo}>
                    {busqueda.trim()
                      ? 'No encontramos coincidencias'
                      : filtro === 'sin-leer' ? 'No tenés novedades pendientes' : 'Todavía no hay notificaciones leídas'}
                  </Text>
                  {busqueda.trim() ? (
                    <Pressable accessibilityRole="button" onPress={() => setBusqueda('')} style={styles.vacioFiltroAccion}>
                      <Text style={styles.vacioFiltroAccionTexto}>Borrar búsqueda</Text>
                      <Icono nombre="x" tamano={14} color={colors.primaryDark} />
                    </Pressable>
                  ) : (
                    <Pressable accessibilityRole="button" onPress={() => setFiltro('todas')} style={styles.vacioFiltroAccion}>
                      <Text style={styles.vacioFiltroAccionTexto}>Ver todas</Text>
                      <Icono nombre="arrow-right" tamano={14} color={colors.primaryDark} />
                    </Pressable>
                  )}
                </View>
              ) : undefined
            }
            ListFooterComponent={
              !cargando && hayMas && notificacionesVisibles.length > 0 ? (
                <View style={styles.paginacion}>
                  <BotonAccion
                    label={cargandoMas ? 'Cargando anteriores…' : 'Ver notificaciones anteriores'}
                    accessibilityLabel="Cargar notificaciones anteriores"
                    variante="secundario" compacto cargando={cargandoMas}
                    onPress={() => { void cargarMas(); }}
                  />
                </View>
              ) : undefined
            }
          />
        </View>
        {renderDialogo}
        {renderToast}
        {avisoDeshacer ? (
          <View style={[styles.avisoInferior, { bottom: Math.max(insets.bottom, 10) + 8 }]}
            accessibilityLiveRegion="polite" accessibilityRole="alert">
            <View style={styles.avisoIcono}><Icono nombre="trash-2" tamano={17} color={colors.onPrimary} /></View>
            <Text style={styles.avisoTexto}>Notificación eliminada</Text>
            <BotonAccion label="Deshacer" accessibilityLabel="Deshacer eliminación" variante="texto"
              onPress={deshacerEliminacion} style={styles.deshacer} labelStyle={styles.deshacerTexto} />
          </View>
        ) : null}
      </SafeAreaView>
    </View>
  );
}
