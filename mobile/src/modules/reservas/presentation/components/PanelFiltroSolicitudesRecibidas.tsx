// Archivo: mobile/src/modules/reservas/presentation/components/PanelFiltroSolicitudesRecibidas.tsx
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { colors } from '../../../../core/theme/design-system';
import { Icono } from '../../../../presentation/components/Icono';
import { useIdioma } from '../../../../presentation/context/IdiomaContext';
import { styles } from '../styles/Reservas.styles';

type FiltroSolicitudes = 'pendientes' | 'confirmadas' | 'cerradas';

interface Props {
  visible: boolean;
  conteos: Record<FiltroSolicitudes, number>;
  filtro: FiltroSolicitudes;
  onCambiarFiltro: (filtro: FiltroSolicitudes) => void;
  cantidadSeleccionadas: number;
  cantidadPendientesVisibles: number;
  todasPendientesSeleccionadas: boolean;
  onAlternarSeleccionMasiva: () => void;
}

/** Encabezado, filtros y selección masiva de la bandeja de solicitudes recibidas. */
export function PanelFiltroSolicitudesRecibidas({
  visible,
  conteos,
  filtro,
  onCambiarFiltro,
  cantidadSeleccionadas,
  cantidadPendientesVisibles,
  todasPendientesSeleccionadas,
  onAlternarSeleccionMasiva,
}: Props) {
  const { t } = useIdioma();
  if (!visible) return null;
  const opciones = [
    { value: 'pendientes', label: t('home.filterPending'), icono: 'clock', color: colors.warning, fondo: colors.warningBg },
    { value: 'confirmadas', label: t('home.filterConfirmed'), icono: 'check-circle', color: colors.success, fondo: colors.successBg },
    { value: 'cerradas', label: t('home.filterClosed'), icono: 'archive', color: colors.textMuted, fondo: colors.neutralSoftBg },
  ] as const;
  const pendientes = conteos.pendientes;
  const etiquetaPendientes = pendientes === 1
    ? t('home.receivedRequestsPendingOne')
    : t('home.receivedRequestsPendingMany');

  return (
    <View style={styles.panelSolicitudes}>
      <View style={styles.panelSolicitudesCabecera} accessibilityLiveRegion="polite">
        <View style={styles.panelSolicitudesIcono}>
          <Icono nombre="clipboard" tamano={20} color={colors.primaryDark} />
        </View>
        <View style={styles.panelSolicitudesTextos}>
          <Text style={styles.panelSolicitudesTitulo}>{t('home.receivedRequestsTitle')}</Text>
          <Text style={styles.panelSolicitudesDetalle}>
            {pendientes > 0
              ? etiquetaPendientes.replace('{count}', String(pendientes))
              : t('home.receivedRequestsNone')}
          </Text>
        </View>
        <View style={[
          styles.panelSolicitudesIndicador,
          pendientes === 0 && styles.panelSolicitudesIndicadorVacio,
        ]}>
          <Text style={styles.panelSolicitudesIndicadorEtiqueta}>{t('home.receivedRequestsShort')}</Text>
          <Text style={[
            styles.panelSolicitudesCantidad,
            pendientes === 0 && styles.panelSolicitudesCantidadVacia,
          ]}>{pendientes}</Text>
        </View>
      </View>
      <View style={styles.filtrosSolicitudes} accessibilityRole="tablist" accessibilityLabel={t('home.receivedRequestsFilterAccessibility')}>
        {opciones.map(opcion => {
          const activa = filtro === opcion.value;
          const cantidad = conteos[opcion.value];
          return (
            <Pressable
              key={opcion.value}
              accessibilityRole="tab"
              accessibilityLabel={(cantidad === 1 ? t('home.requestTabOne') : t('home.requestTabMany')).replace('{label}', opcion.label).replace('{count}', String(cantidad))}
              accessibilityState={{ selected: activa }}
              accessibilityHint={activa ? t('home.appliedRequestFilterHint') : t('home.showRequestFilterHint').replace('{filter}', opcion.label.toLowerCase())}
              hitSlop={5}
              onPress={() => onCambiarFiltro(opcion.value)}
              style={[
                styles.filtroSolicitud,
                activa && styles.filtroSolicitudActivo,
                activa && { backgroundColor: opcion.fondo, borderColor: opcion.color },
              ]}
            >
              <View style={[styles.filtroSolicitudIcono, { backgroundColor: activa ? colors.surface : opcion.fondo }]}>
                <Icono nombre={opcion.icono} tamano={15} color={opcion.color} />
              </View>
              <Text style={[styles.filtroSolicitudTexto, activa && { color: opcion.color }]}>{opcion.label}</Text>
              <View style={[styles.filtroSolicitudCantidad, activa && { backgroundColor: opcion.color }]}>
                <Text style={[styles.filtroSolicitudCantidadTexto, activa && { color: colors.onPrimary }]}>{cantidad}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      {filtro === 'pendientes' && cantidadPendientesVisibles > 0 ? (
        <View style={styles.seleccionMasivaFila} accessibilityLiveRegion="polite">
          <View style={styles.seleccionMasivaResumen}>
            <Text style={styles.seleccionMasivaTexto}>
              {cantidadSeleccionadas > 0
                ? (cantidadPendientesVisibles === 1 ? t('home.pendingSelectionOne') : t('home.pendingSelectionMany'))
                    .replace('{selected}', String(cantidadSeleccionadas))
                    .replace('{total}', String(cantidadPendientesVisibles))
                : (cantidadPendientesVisibles === 1 ? t('home.pendingToAnswerOne') : t('home.pendingToAnswerMany'))
                    .replace('{count}', String(cantidadPendientesVisibles))}
            </Text>
            {cantidadSeleccionadas > 0 ? (
              <View style={styles.seleccionMasivaProgreso}>
                <View style={[styles.seleccionMasivaProgresoValor, { width: `${Math.min(100, cantidadSeleccionadas / cantidadPendientesVisibles * 100)}%` }]} />
              </View>
            ) : null}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={todasPendientesSeleccionadas
              ? t('home.removeAllPendingSelection')
              : t('home.selectAllPending')}
            accessibilityHint={t('home.bulkSelectionHint')}
            accessibilityState={{ selected: todasPendientesSeleccionadas }}
            hitSlop={6}
            onPress={onAlternarSeleccionMasiva}
            style={styles.seleccionarTodasBoton}
          >
            <Text style={styles.seleccionarTodasTexto}>
              {todasPendientesSeleccionadas ? t('home.removeSelection') : t('home.selectAll')}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
