// Archivo: mobile/src/modules/reservas/presentation/components/PanelActividadPasajero.tsx
import React from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { colors, spacing } from '../../../../core/theme/design-system';
import { ControlSegmentadoAnimado } from '../../../../presentation/components/ControlSegmentadoAnimado';
import { EstadoVacio } from '../../../../presentation/components/EstadoVacio';
import { Icono } from '../../../../presentation/components/Icono';
import { SkeletonListaReservas } from './SkeletonTarjetaReserva';
import { styles } from '../styles/Reservas.styles';

type FiltroActividad = 'proximas' | 'pasadas' | 'canceladas';
interface OpcionFiltro { value: FiltroActividad; label: string }

interface Props {
  visible: boolean;
  opciones: readonly OpcionFiltro[];
  filtro: FiltroActividad;
  onCambiarFiltro: (filtro: FiltroActividad) => void;
  hayReservasCerradas: boolean;
  limpiandoHistorial: boolean;
  onLimpiarHistorial: () => void;
  montajeListo: boolean;
  cargandoReservas: boolean;
  cargandoPaquetes: boolean;
  errorReservas: string | null;
  errorPaquetes: string | null;
  cantidadActividades: number;
  cantidadFiltradas: number;
  busqueda: string;
  viajeFiltro?: string | null;
  onQuitarFiltroViaje?: () => void;
}

/** Segmentación y estados de la actividad del pasajero, incluido el historial cerrado. */
export function PanelActividadPasajero({
  visible,
  opciones,
  filtro,
  onCambiarFiltro,
  hayReservasCerradas,
  limpiandoHistorial,
  onLimpiarHistorial,
  montajeListo,
  cargandoReservas,
  cargandoPaquetes,
  errorReservas,
  errorPaquetes,
  cantidadActividades,
  cantidadFiltradas,
  busqueda,
  viajeFiltro,
  onQuitarFiltroViaje,
}: Props) {
  if (!visible) return null;

  return (
    <>
      {viajeFiltro ? (
        <View style={styles.filtroViajeActivo}>
          <View style={styles.filtroViajeActivoDatos}>
            <Icono nombre="filter" tamano={16} color={colors.primaryDark} />
            <View style={styles.filtroViajeActivoTextos}>
              <Text style={styles.filtroViajeActivoEtiqueta}>RESERVAS DE</Text>
              <Text style={styles.filtroViajeActivoRuta} numberOfLines={2}>
                {viajeFiltro}
              </Text>
            </View>
          </View>
          {onQuitarFiltroViaje ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Ver todas mis reservas"
              accessibilityHint="Quita el filtro y vuelve a mostrar toda tu actividad."
              onPress={onQuitarFiltroViaje}
              hitSlop={6}
              style={styles.filtroViajeActivoAccion}
            >
              <Text style={styles.filtroViajeActivoAccionTexto}>Ver todas</Text>
              <Icono nombre="x" tamano={14} color={colors.primaryDark} />
            </Pressable>
          ) : null}
        </View>
      ) : null}
      <ControlSegmentadoAnimado
      options={opciones}
      value={filtro}
      onChange={onCambiarFiltro}
      accessibilityLabel="Actividad de tus viajes"
    >
      {filtro === 'canceladas' && hayReservasCerradas ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Limpiar historial de reservas canceladas o rechazadas"
          accessibilityState={{ disabled: limpiandoHistorial, busy: limpiandoHistorial }}
          disabled={limpiandoHistorial}
          onPress={onLimpiarHistorial}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: spacing.sm,
            minHeight: 46,
            marginTop: spacing.md,
            marginBottom: spacing.sm,
            paddingHorizontal: spacing.md,
            borderWidth: 0,
            borderColor: 'transparent',
            borderRadius: 14,
            backgroundColor: pressed ? colors.dangerBg : colors.surface,
            elevation: 0,
            shadowColor: 'transparent',
            shadowOpacity: 0,
            opacity: limpiandoHistorial ? 0.6 : 1,
          })}
        >
          {limpiandoHistorial
            ? <ActivityIndicator color={colors.danger} />
            : <Icono nombre="trash-2" tamano={17} color={colors.danger} />}
          <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 13 }}>
            {limpiandoHistorial ? 'Limpiando historial…' : 'Limpiar historial cerrado'}
          </Text>
        </Pressable>
      ) : null}
      {montajeListo && !cargandoReservas && !cargandoPaquetes && !errorReservas && !errorPaquetes && cantidadActividades === 0 && !viajeFiltro ? (
        <EstadoVacio icono="calendar" titulo="Todavía no tenés actividad" detalle="Tus reservas y envíos van a aparecer acá, juntos y ordenados por fecha." />
      ) : null}
      {montajeListo && !cargandoReservas && !cargandoPaquetes && !errorReservas && !errorPaquetes && (cantidadActividades > 0 || Boolean(viajeFiltro)) && cantidadFiltradas === 0 ? (
        <EstadoVacio
          icono={busqueda.trim() ? 'search' : filtro === 'canceladas' ? 'x-circle' : filtro === 'pasadas' ? 'check-circle' : 'calendar'}
          titulo={viajeFiltro && !busqueda.trim()
            ? 'No hay reservas de este viaje en esta sección'
            : busqueda.trim()
              ? 'No encontramos coincidencias'
              : filtro === 'canceladas' ? 'No hay reservas canceladas o rechazadas' : filtro === 'pasadas' ? 'Todavía no hay viajes finalizados' : 'No hay viajes próximos'}
          detalle={viajeFiltro && !busqueda.trim()
            ? 'Podés cambiar la categoría o ver todas tus reservas.'
            : busqueda.trim()
              ? 'Probá con otra localidad, conductor o descripción del envío, o borrá la búsqueda.'
              : 'Probá con otra pestaña para ver el resto de tu actividad.'}
        />
      ) : null}
      {!montajeListo ? (
        <View
          accessibilityRole="progressbar"
          accessibilityLabel="Actualizando actividad"
          accessibilityState={{ busy: true }}
          style={styles.esqueletoActividades}
        >
          <SkeletonListaReservas cantidad={2} />
        </View>
      ) : null}
      {montajeListo && cantidadActividades > 0 && cantidadFiltradas > 0 && (cantidadActividades > 2 || cantidadFiltradas !== cantidadActividades || filtro !== 'proximas' || Boolean(busqueda.trim()) || Boolean(viajeFiltro)) ? (
        <View
          style={styles.resumenActividad}
          accessibilityRole="text"
          accessibilityLiveRegion="polite"
          accessibilityLabel={`${cantidadFiltradas} de ${cantidadActividades} actividades. Filtro: ${filtro === 'proximas' ? 'Próximas' : filtro === 'pasadas' ? 'Finalizadas' : 'Canceladas'}${busqueda.trim() ? '. Búsqueda aplicada' : ''}.`}
        >
          <Text style={styles.resumenActividadTexto}>
            {cantidadFiltradas} {cantidadFiltradas === 1 ? 'actividad' : 'actividades'} en {filtro === 'proximas' ? 'próximas' : filtro === 'pasadas' ? 'finalizadas' : 'canceladas'}
          </Text>
          {busqueda.trim() ? (
            <View style={styles.resumenActividadBusqueda}>
              <Icono nombre="search" tamano={12} color={colors.primaryDark} />
              <Text style={styles.resumenActividadBusquedaTexto}>Búsqueda aplicada</Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </ControlSegmentadoAnimado>
    </>
  );
}
