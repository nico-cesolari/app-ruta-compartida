// Archivo: mobile/src/modules/reservas/presentation/components/CronologiaPasajero.tsx
/** Organiza reservas y envíos del pasajero en una cronología única. */
import React, { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../../../core/theme/design-system';
import type { ActividadCronologica } from '../../../actividades';
import type { PackageRequest } from '../../../paquetes';
import type { SolicitudDto } from '../../data/dto/ReservasDtos';
import { EstadoVacio } from '../../../../presentation/components/EstadoVacio';
import { Icono } from '../../../../presentation/components/Icono';
import { useIdioma } from '../../../../presentation/context/IdiomaContext';
import { BusquedaReservas } from './BusquedaReservas';
import type { EstadoChip } from '../../../../presentation/components/ChipEstado';

type ActividadPasajero = ActividadCronologica<SolicitudDto, PackageRequest>;

export interface ItemCronologiaPasajero {
  clave: string;
  actividad: ActividadPasajero;
  fechaSalida: number | null;
  grupo: 'futura' | 'historial' | 'en-curso' | 'sin-fecha';
  filtroActividad: 'proximas' | 'pasadas' | 'canceladas';
  etiquetaEstadoTemporal?: string;
  estadoVisualTemporal?: EstadoChip;
  ocultarResumenEstado?: boolean;
  destacada?: boolean;
  mostrarPuntoEncuentro?: boolean;
}

interface Props {
  proximoViaje: ItemCronologiaPasajero | null;
  masAdelante: ItemCronologiaPasajero[];
  historial: ItemCronologiaPasajero[];
  cantidadHistorialTotal: number;
  mostrarHistorialCompleto: boolean;
  busquedaHistorial: string;
  onMostrarHistorialCompleto: () => void;
  onBuscarHistorial: (texto: string) => void;
  onLimpiarBusquedaHistorial: () => void;
  renderActividad: (item: ItemCronologiaPasajero) => ReactNode;
  mostrarEstadoVacio: boolean;
  cantidadSinFecha: number;
  onBuscarViajes?: () => void;
  onSeguirViaje?: (viajeId: string) => void;
  onAbrirChatDeViaje?: (viajeId: string, nombreContacto?: string) => void;
  viajeFiltro?: string | null;
  onQuitarFiltroViaje?: () => void;
}

export function CronologiaPasajero({
  proximoViaje,
  masAdelante,
  historial,
  cantidadHistorialTotal,
  mostrarHistorialCompleto,
  busquedaHistorial,
  onMostrarHistorialCompleto,
  onBuscarHistorial,
  onLimpiarBusquedaHistorial,
  renderActividad,
  mostrarEstadoVacio,
  cantidadSinFecha,
  onBuscarViajes,
  onSeguirViaje,
  onAbrirChatDeViaje,
  viajeFiltro,
  onQuitarFiltroViaje,
}: Props) {
  const { t } = useIdioma();
  const solicitudDestacada = proximoViaje?.actividad.tipo === 'reserva'
    ? proximoViaje.actividad.solicitud
    : null;

  if (mostrarEstadoVacio) {
    return (
      <EstadoVacio
        icono="calendar"
        titulo={t('home.reservationsEmptyTitle')}
        detalle={t('home.reservationsEmptyDescription')}
        accionTitulo={t('home.findTrips')}
        onAccion={onBuscarViajes}
      />
    );
  }

  return (
    <View>
      {viajeFiltro ? (
        <View style={styles.filtroViaje}>
          <View style={styles.filtroViajeDatos}>
            <Icono nombre="filter" tamano={15} color={colors.primaryDark} />
            <Text style={styles.filtroViajeTexto} numberOfLines={2}>
              {t('home.reservationsOf')} {viajeFiltro || t('home.reservationsTrip')}
            </Text>
          </View>
          {onQuitarFiltroViaje ? (
            <Pressable
              accessibilityRole="button"
              onPress={onQuitarFiltroViaje}
              style={styles.filtroViajeAccion}
            >
              <Text style={styles.filtroViajeAccionTexto}>{t('home.reservationsViewAllBookings')}</Text>
              <Icono nombre="x" tamano={14} color={colors.primaryDark} />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {cantidadSinFecha > 0 ? (
        <View style={styles.notaFecha}>
          <Icono nombre="info" tamano={15} color={colors.textMuted} />
          <Text style={styles.notaFechaTexto}>{t('home.reservationsMissingDepartureDate')}</Text>
        </View>
      ) : null}

      {proximoViaje ? (
        <View style={styles.seccion}>
          <Text accessibilityRole="header" style={styles.tituloSeccion}>
            {proximoViaje.grupo === 'en-curso'
              ? t('home.reservationsInProgress')
              : t('home.reservationsNextTrip')}
          </Text>
          {renderActividad(proximoViaje)}
          {solicitudDestacada ? (
            <View style={styles.accionesDestacadas}>
              {onSeguirViaje ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('home.reservationsViewTrip')}
                  onPress={() => onSeguirViaje(solicitudDestacada.viaje_id)}
                  style={({ pressed }) => [styles.botonAccion, styles.botonPrincipal, pressed && styles.presionado]}
                >
                  <Icono nombre="map" tamano={17} color={colors.onPrimary} />
                  <Text style={styles.textoBotonPrincipal}>{t('home.reservationsViewTrip')}</Text>
                </Pressable>
              ) : null}
              {onAbrirChatDeViaje ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('home.reservationsChat')}
                  onPress={() => onAbrirChatDeViaje(
                    solicitudDestacada.viaje_id,
                    solicitudDestacada.conductor_nombre?.trim() || undefined,
                  )}
                  style={({ pressed }) => [styles.botonAccion, styles.botonSecundario, pressed && styles.presionado]}
                >
                  <Icono nombre="message-circle" tamano={17} color={colors.primaryDark} />
                  <Text style={styles.textoBotonSecundario}>{t('home.reservationsChat')}</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
        </View>
      ) : null}

      {masAdelante.length > 0 ? (
        <View style={styles.seccion}>
          <Text accessibilityRole="header" style={styles.tituloSeccion}>{t('home.reservationsMoreAhead')}</Text>
          {masAdelante.map(item => (
            <React.Fragment key={item.clave}>{renderActividad(item)}</React.Fragment>
          ))}
        </View>
      ) : null}

      {cantidadHistorialTotal > 0 ? (
        <View style={styles.seccion}>
          <View style={styles.cabeceraHistorial}>
            <Text accessibilityRole="header" style={styles.tituloSeccion}>{t('home.reservationsHistory')}</Text>
            {cantidadHistorialTotal > 3 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: mostrarHistorialCompleto }}
                onPress={onMostrarHistorialCompleto}
                style={({ pressed }) => [styles.verTodo, pressed && styles.presionado]}
              >
                <Text style={styles.verTodoTexto}>
                  {mostrarHistorialCompleto ? t('home.reservationsViewLess') : t('home.reservationsViewAll')}
                </Text>
                <Icono nombre={mostrarHistorialCompleto ? 'chevron-up' : 'chevron-down'} tamano={14} color={colors.primaryDark} />
              </Pressable>
            ) : null}
          </View>
          {mostrarHistorialCompleto ? (
            <BusquedaReservas
              visible
              value={busquedaHistorial}
              placeholder={t('home.searchReservationsPlaceholder')}
              accessibilityLabel={t('home.searchReservationsAccessibilityLabel')}
              accessibilityHint={t('home.searchReservationsAccessibilityHint')}
              onChange={onBuscarHistorial}
              onClear={onLimpiarBusquedaHistorial}
            />
          ) : null}
          {mostrarHistorialCompleto && historial.length === 0 ? (
            <EstadoVacio
              icono="search"
              titulo={t('home.reservationsSearchEmptyTitle')}
              detalle={t('home.reservationsSearchEmptyDescription')}
            />
          ) : historial.map(item => (
            <React.Fragment key={item.clave}>{renderActividad(item)}</React.Fragment>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  seccion: { marginTop: spacing.lg },
  tituloSeccion: { color: colors.ink, fontSize: 17, lineHeight: 22, fontWeight: '800', marginBottom: spacing.sm },
  accionesDestacadas: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm, marginBottom: spacing.md },
  botonAccion: { flex: 1, minWidth: 0, minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, borderRadius: radius.md, borderWidth: 1 },
  botonPrincipal: { backgroundColor: colors.primaryAction, borderColor: colors.primaryAction },
  botonSecundario: { backgroundColor: colors.surface, borderColor: colors.border },
  textoBotonPrincipal: { color: colors.onPrimary, fontSize: 13, fontWeight: '800' },
  textoBotonSecundario: { color: colors.primaryDark, fontSize: 13, fontWeight: '800' },
  cabeceraHistorial: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, marginBottom: spacing.sm },
  verTodo: { minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: spacing.sm, borderRadius: radius.pill, backgroundColor: colors.primarySoft },
  verTodoTexto: { color: colors.primaryDark, fontSize: 12, lineHeight: 16, fontWeight: '800' },
  filtroViaje: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, marginTop: spacing.sm, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.primarySoftBorder, backgroundColor: colors.primarySoftSurface },
  filtroViajeDatos: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  filtroViajeTexto: { flex: 1, minWidth: 0, color: colors.primaryDark, fontSize: 12, lineHeight: 17, fontWeight: '700' },
  filtroViajeAccion: { minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.xs, borderRadius: radius.md, backgroundColor: colors.surface },
  filtroViajeAccionTexto: { color: colors.primaryDark, fontSize: 11, fontWeight: '800' },
  notaFecha: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs, marginTop: spacing.md, padding: spacing.sm, borderRadius: radius.md, backgroundColor: colors.neutralSoftBg },
  notaFechaTexto: { flex: 1, color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  presionado: { opacity: 0.76 },
});
