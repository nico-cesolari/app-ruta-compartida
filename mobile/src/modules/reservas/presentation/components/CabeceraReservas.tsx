// Archivo: mobile/src/modules/reservas/presentation/components/CabeceraReservas.tsx
import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import type { VistaReservas } from '../hooks/useEstadoBandejaReservas';
import { Encabezado } from '../../../../presentation/components/Encabezado';
import { ErrorBanner } from '../../../../presentation/components/errors/BannerError';
import { SkeletonLista } from '../../../../presentation/components/SkeletonLista';
import { SkeletonListaReservas } from './SkeletonTarjetaReserva';
import { styles } from '../styles/Reservas.styles';
import { useIdioma } from '../../../../presentation/context/IdiomaContext';

interface Props {
  dentroTab: boolean;
  onVolver?: () => void;
  vista: VistaReservas;
  cambiarVista: (vista: VistaReservas) => void;
  mostrarTabs: boolean;
  cantidadMisSolicitudes: number;
  cantidadSolicitudesPendientes: number;
  errorReservas: string | null;
  cerrarErrorReservas: () => void;
  reintentarReservas: () => void;
  errorPaquetes: string | null;
  cerrarErrorPaquetes: () => void;
  reintentarPaquetes: () => void;
  cargando: boolean;
  datosInicialesCargados: boolean;
}

/** Encabezado de la lista: navegación entre bandejas, errores recuperables y carga inicial. */
export function CabeceraReservas({
  dentroTab,
  onVolver,
  vista,
  cambiarVista,
  mostrarTabs,
  cantidadMisSolicitudes,
  cantidadSolicitudesPendientes,
  errorReservas,
  cerrarErrorReservas,
  reintentarReservas,
  errorPaquetes,
  cerrarErrorPaquetes,
  reintentarPaquetes,
  cargando,
  datosInicialesCargados,
}: Props) {
  const { t } = useIdioma();
  const titulo = vista === 'recibidas'
    ? t('home.receivedRequestsTitle')
    : dentroTab ? t('home.myReservationsTitle') : t('home.myReservationsAndShipmentsTitle');
  const subtitulo = vista === 'recibidas'
    ? t('home.receivedRequestsSubtitle')
    : !dentroTab
      ? t('home.myReservationsAndShipmentsSubtitle')
      : t('home.myReservationsSubtitle');

  return (
    <>
      <Encabezado
        titulo={titulo}
        subtitulo={subtitulo}
        onVolver={!dentroTab ? onVolver : undefined}
      />
      {mostrarTabs ? (
        <View accessibilityRole="tablist" accessibilityLabel={t('home.reservationsTabs')}>
          <ScrollView
            horizontal
            style={styles.tabsScroll}
            contentContainerStyle={styles.tabs}
            showsHorizontalScrollIndicator={false}
          >
          <TabReservas
            etiqueta={t('home.myReservationsTabLabel')}
            cantidad={cantidadMisSolicitudes}
            activa={vista === 'mias'}
            onPress={() => cambiarVista('mias')}
          />
          <TabReservas
            etiqueta={t('home.receivedRequestsTabLabel')}
            cantidad={cantidadSolicitudesPendientes}
            activa={vista === 'recibidas'}
            urgente={cantidadSolicitudesPendientes > 0}
            onPress={() => cambiarVista('recibidas')}
          />
          </ScrollView>
        </View>
      ) : null}
      {errorReservas ? (
        <ErrorBanner
          mensaje={errorReservas}
          onCerrar={cerrarErrorReservas}
          accionTitulo={t('home.retry')}
          onAccion={reintentarReservas}
        />
      ) : null}
      {errorPaquetes ? (
        <ErrorBanner
          mensaje={errorPaquetes}
          onCerrar={cerrarErrorPaquetes}
          accionTitulo={t('home.retry')}
          onAccion={reintentarPaquetes}
        />
      ) : null}
      {cargando && !datosInicialesCargados ? (
        <View
          style={styles.cargandoInicialReservas}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={t('home.loadingReservations')}
          accessibilityState={{ busy: true }}
          accessibilityLiveRegion="polite"
        >
          <Text style={styles.cargandoInicialTexto} accessibilityElementsHidden>
            {t('home.loadingReservations')}
          </Text>
          <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {vista === 'mias' ? <SkeletonListaReservas cantidad={2} /> : <SkeletonLista cantidad={3} variante="tarjeta" />}
          </View>
        </View>
      ) : null}
    </>
  );
}

interface PropsTabReservas {
  etiqueta: string;
  cantidad: number;
  activa: boolean;
  urgente?: boolean;
  onPress: () => void;
}

function TabReservas({ etiqueta, cantidad, activa, urgente = false, onPress }: PropsTabReservas) {
  const { t } = useIdioma();
  return (
    <Pressable
      onPress={onPress}
      style={[styles.tab, activa && styles.tabActivo]}
      accessibilityRole="tab"
      accessibilityLabel={(cantidad === 1 ? t('home.reservationsTabOne') : t('home.reservationsTabMany')).replace('{label}', etiqueta).replace('{count}', String(cantidad))}
      accessibilityState={{ selected: activa }}
      accessibilityHint={activa ? t('home.activeReservationsTabHint') : t('home.changeReservationsTabHint').replace('{label}', etiqueta.toLowerCase())}
      hitSlop={6}
    >
      <Text
        numberOfLines={2}
        style={[styles.tabTexto, activa && styles.tabTextoActivo]}
      >
        {etiqueta}
      </Text>
      {cantidad > 0 ? (
      <View style={[
        styles.solicitudesTabBadge,
        urgente && styles.solicitudesTabBadgeUrgente,
        activa && styles.solicitudesTabBadgeActivo,
      ]}>
        <Text style={[
          styles.solicitudesTabBadgeTexto,
          urgente && styles.solicitudesTabBadgeTextoUrgente,
          activa && styles.solicitudesTabBadgeTextoActivo,
        ]}>{cantidad}</Text>
      </View>
      ) : null}
    </Pressable>
  );
}
