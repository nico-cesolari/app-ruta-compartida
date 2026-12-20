
// Archivo: mobile/src/modules/reservas/presentation/components/CabeceraReservas.tsx

import React from 'react';
import { Text, View } from 'react-native';
import type { VistaReservas } from '../hooks/useEstadoBandejaReservas';
import { Encabezado } from '../../../../presentation/components/Encabezado';
import { ErrorBanner } from '../../../../presentation/components/errors/BannerError';
import { SkeletonLista } from '../../../../presentation/components/SkeletonLista';
import { SkeletonListaReservas } from './SkeletonTarjetaReserva';
import { styles } from '../styles/Reservas.styles';
import { useIdioma } from '../../../../presentation/context/IdiomaContext';
import { useTema } from '../../../../presentation/context/TemaContext';
import { obtenerColoresSolicitudes } from '../../../../core/theme/design-system';

interface Props {
  dentroTab: boolean;
  modoConductor?: boolean;
  detalleConductorAbierto?: boolean;
  detalleConductorVista?: 'solicitud' | 'confirmados' | 'rechazadas';
  onVolver?: () => void;
  vista: VistaReservas;
  errorReservas: string | null;
  cerrarErrorReservas: () => void;
  reintentarReservas: () => void;
  errorPaquetes: string | null;
  cerrarErrorPaquetes: () => void;
  reintentarPaquetes: () => void;
  cargando: boolean;
  datosInicialesCargados: boolean;
}

/** Encabezado de reservas, errores recuperables y carga inicial. */
export function CabeceraReservas({
  dentroTab,
  onVolver,
  vista,
  modoConductor = false,
  detalleConductorAbierto = false,
  detalleConductorVista = 'solicitud',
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
  const { oscuro } = useTema();
  const paleta = obtenerColoresSolicitudes(oscuro);

  const titulo = modoConductor
    ? detalleConductorAbierto
      ? detalleConductorVista === 'confirmados'
        ? 'Confirmados'
        : detalleConductorVista === 'rechazadas'
          ? 'Solicitudes rechazadas'
          : 'Solicitud'
      : 'Solicitudes'
    : vista === 'recibidas'
      ? t('home.receivedRequestsTitle')
      : dentroTab
        ? t('home.myReservationsTitle')
        : t('home.myReservationsAndShipmentsTitle');

  const subtitulo = modoConductor
    ? detalleConductorAbierto
      ? detalleConductorVista === 'confirmados'
        ? 'Pasajeros que viajan en este recorrido.'
        : detalleConductorVista === 'rechazadas'
          ? 'Solicitudes que rechazaste.'
          : 'Pasajeros, horarios y puntos de encuentro.'
      : 'Respondé a quienes quieren viajar con vos'
    : vista === 'recibidas'
      ? t('home.receivedRequestsSubtitle')
      : !dentroTab
        ? t('home.myReservationsAndShipmentsSubtitle')
        : t('home.myReservationsSubtitle');

  return (
    <>
      <Encabezado
        titulo={titulo}
        subtitulo={subtitulo}
        colorTitulo={modoConductor ? paleta.textPrimary : undefined}
        colorSubtitulo={modoConductor ? paleta.textSecondary : undefined}
        colorFondoVolver={modoConductor ? paleta.surface : undefined}
        colorIconoVolver={modoConductor ? paleta.accent : undefined}
        onVolver={
          modoConductor && detalleConductorAbierto
            ? onVolver
            : !dentroTab
              ? onVolver
              : undefined
        }
      />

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
            {modoConductor
              ? <SkeletonLista cantidad={3} variante="tarjeta" />
              : vista === 'mias'
                ? <SkeletonListaReservas cantidad={2} />
                : <SkeletonLista cantidad={3} variante="tarjeta" />}
          </View>
        </View>
      ) : null}
    </>
  );
}
