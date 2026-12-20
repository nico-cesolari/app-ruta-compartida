// Archivo: mobile/src/modules/reservas/presentation/components/ContenidoSolicitudesRecibidas.tsx
import React, { useMemo } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { colors } from '../../../../core/theme/design-system';
import { Icono } from '../../../../presentation/components/Icono';
import type { SolicitudDto } from '../../data/dto/ReservasDtos';
import type { ViajeDto } from '../../../viajes';
import type { PackageRequest } from '../../../paquetes';
import { EstadoVacio } from '../../../../presentation/components/EstadoVacio';
import { PaqueteCard } from '../../../paquetes';
import { SolicitudRecibidaCard } from './SolicitudRecibidaCard';
import { styles } from '../styles/Reservas.styles';

type SolicitudConResumen = SolicitudDto & { viajeResumen: string };
type FiltroSolicitudes = 'pendientes' | 'confirmadas' | 'cerradas';

interface Props {
  viajesPropios: ViajeDto[];
  viajeIdFiltro?: string | null;
  onQuitarFiltroViaje?: () => void;
  cargando: boolean;
  error: string | null;
  busqueda: string;
  filtro: FiltroSolicitudes;
  solicitudesRecibidas: SolicitudConResumen[];
  solicitudesFiltradas: SolicitudConResumen[];
  paquetesRecibidos: PackageRequest[];
  cargandoMasPaquetesRecibidos: boolean;
  hayMasPaquetesRecibidos: boolean;
  errorPaquetesRecibidos: string | null;
  ocultarSolicitudes?: boolean;
  onCargarMasPaquetesRecibidos: () => void;
  onReintentarPaquetesRecibidos: () => void;
  seleccionadas: string[];
  puntosEdicion: Record<string, string>;
  puntoGuardando: string | null;
  paquetesProcesando: ReadonlySet<string>;
  onAbrirPerfilPublico?: (usuarioId: string) => void;
  onCompartirPdf: (solicitud: SolicitudDto) => void;
  onAbrirChatDeViaje?: (viajeId: string, nombreContacto?: string) => void;
  onCambiarSeleccion: (id: string) => void;
  onCambiarPuntoEncuentro: (id: string, valor: string) => void;
  onGuardarPuntoEncuentro: (solicitud: SolicitudDto) => void;
  onCancelarPaquete: (id: string) => void;
  onCambiarEstadoPaquete: (id: string, estado: 'aceptado' | 'entregado') => void;
}

/** Contenido del conductor: estados vacíos, solicitudes recibidas y envíos asociados. */
export function ContenidoSolicitudesRecibidas({
  viajesPropios,
  viajeIdFiltro = null,
  onQuitarFiltroViaje,
  cargando,
  error,
  busqueda,
  filtro,
  solicitudesRecibidas,
  solicitudesFiltradas,
  paquetesRecibidos,
  cargandoMasPaquetesRecibidos,
  hayMasPaquetesRecibidos,
  errorPaquetesRecibidos,
  ocultarSolicitudes = false,
  onCargarMasPaquetesRecibidos,
  onReintentarPaquetesRecibidos,
  seleccionadas,
  puntosEdicion,
  puntoGuardando,
  paquetesProcesando,
  onAbrirPerfilPublico,
  onCompartirPdf,
  onAbrirChatDeViaje,
  onCambiarSeleccion,
  onCambiarPuntoEncuentro,
  onGuardarPuntoEncuentro,
  onCancelarPaquete,
  onCambiarEstadoPaquete,
}: Props) {
  const viajesPorId = useMemo(
    () => new Map(viajesPropios.map(viaje => [viaje.id, viaje])),
    [viajesPropios],
  );
  const viajeFiltro = viajeIdFiltro ? viajesPorId.get(viajeIdFiltro) : null;
  const resumenViajeFiltro = viajeFiltro
    ? `${viajeFiltro.origen} → ${viajeFiltro.destino}`
    : 'este viaje';

  return (
    <>
      {!ocultarSolicitudes && viajeIdFiltro ? (
        <View style={styles.filtroViajeActivo}>
          <View style={styles.filtroViajeActivoDatos}>
            <Icono nombre="filter" tamano={16} color={colors.primaryDark} />
            <View style={styles.filtroViajeActivoTextos}>
              <Text style={styles.filtroViajeActivoEtiqueta}>SOLICITUDES DE</Text>
              <Text style={styles.filtroViajeActivoRuta} numberOfLines={2}>{resumenViajeFiltro}</Text>
            </View>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ver solicitudes de todos mis viajes"
            accessibilityHint="Quita el filtro y vuelve a mostrar las solicitudes de todos tus recorridos."
            hitSlop={6}
            onPress={onQuitarFiltroViaje}
            style={({ pressed }) => [styles.filtroViajeActivoAccion, pressed && styles.solicitudSeleccionPresionada]}
          >
            <Text style={styles.filtroViajeActivoAccionTexto}>Ver todas</Text>
            <Icono nombre="x" tamano={14} color={colors.primaryDark} />
          </Pressable>
        </View>
      ) : null}
      {!ocultarSolicitudes && cargando && solicitudesRecibidas.length === 0 && paquetesRecibidos.length === 0 && !error ? (
        <View
          style={styles.cargandoSolicitudes}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel="Cargando la actividad de tus viajes"
          accessibilityState={{ busy: true }}
          accessibilityLiveRegion="polite"
        >
          <ActivityIndicator color={colors.primary} accessibilityElementsHidden />
          <Text style={styles.cargandoSolicitudesTexto} accessibilityElementsHidden>
            Cargando la actividad de tus viajes…
          </Text>
        </View>
      ) : null}
      {viajeIdFiltro && solicitudesRecibidas.length === 0 && !cargando && !error ? (
        <EstadoVacio
          icono="clipboard"
          titulo="Este viaje todavía no tiene solicitudes"
          detalle="Cuando un pasajero solicite una reserva para este recorrido, vas a poder responderla desde acá."
        />
      ) : null}
      {!ocultarSolicitudes && !viajeIdFiltro && viajesPropios.length === 0 && !cargando && !error ? (
        <EstadoVacio icono="map" titulo="No publicaste viajes" detalle="Publicá un viaje para recibir solicitudes de reserva." />
      ) : null}
      {!ocultarSolicitudes && !viajeIdFiltro && solicitudesRecibidas.length === 0 && paquetesRecibidos.length === 0 && viajesPropios.length > 0 && !cargando && !error ? (
        <EstadoVacio icono="users" titulo="Todavía no recibiste solicitudes" detalle="Cuando alguien reserve uno de tus viajes, vas a poder responder desde esta sección." />
      ) : null}
      {!ocultarSolicitudes && solicitudesRecibidas.length > 0 && solicitudesFiltradas.length === 0 && !cargando && !error ? (
        <EstadoVacio
          icono={busqueda.trim() ? 'search' : 'users'}
          titulo={busqueda.trim()
            ? 'No encontramos solicitudes'
            : filtro === 'pendientes' ? 'No hay pendientes' : filtro === 'confirmadas' ? 'No hay reservas confirmadas' : 'No hay solicitudes canceladas o rechazadas'}
          detalle={busqueda.trim()
            ? 'Probá con otro nombre o recorrido, o borrá la búsqueda.'
            : filtro === 'pendientes'
              ? '¡Listo! Ya respondiste todas las solicitudes que tenías pendientes.'
              : filtro === 'confirmadas'
                ? 'Las reservas que aceptes van a aparecer acá.'
                : 'Las solicitudes rechazadas o canceladas se guardan acá como referencia.'}
        />
      ) : null}
      {!ocultarSolicitudes && solicitudesFiltradas.length > 0 ? (
        <View style={styles.seccionSolicitudesRecibidas}>
          <View style={styles.seccionSolicitudesCabecera} accessibilityLiveRegion="polite">
            <View style={styles.seccionSolicitudesTitulos}>
              <Text accessibilityRole="header" style={styles.seccionSolicitudesTitulo}>
                {filtro === 'pendientes'
                  ? 'Solicitudes pendientes'
                  : filtro === 'confirmadas'
                    ? 'Reservas confirmadas'
                    : 'Solicitudes cerradas'}
              </Text>
              <Text style={styles.seccionSolicitudesDetalle}>
                {solicitudesFiltradas.length} de {solicitudesRecibidas.length} {solicitudesRecibidas.length === 1 ? 'solicitud' : 'solicitudes'}
                {busqueda.trim() ? ' · Coincidencias de búsqueda' : ' en esta categoría'}
              </Text>
            </View>
            <View
              style={styles.seccionSolicitudesContador}
              accessibilityLabel={`${solicitudesFiltradas.length} solicitudes visibles`}
            >
              <Text style={styles.seccionSolicitudesContadorNumero}>{solicitudesFiltradas.length}</Text>
              <Text style={styles.seccionSolicitudesContadorEtiqueta}>VISIBLES</Text>
            </View>
          </View>
          {!ocultarSolicitudes && solicitudesFiltradas.map(solicitud => (
            <SolicitudRecibidaCard
              key={solicitud.id}
              solicitud={solicitud}
              layoutAsientos={viajesPorId.get(solicitud.viaje_id)?.layout_asientos}
              seleccionada={seleccionadas.includes(solicitud.id)}
              onAbrirPerfilPublico={onAbrirPerfilPublico}
              onCompartirPdf={() => onCompartirPdf(solicitud)}
              onAbrirChatDeViaje={onAbrirChatDeViaje}
              onCambiarSeleccion={() => onCambiarSeleccion(solicitud.id)}
              puntoEdicion={puntosEdicion[solicitud.id] ?? solicitud.punto_encuentro ?? ''}
              onCambiarPuntoEncuentro={valor => onCambiarPuntoEncuentro(solicitud.id, valor)}
              puntoGuardando={puntoGuardando === solicitud.id}
              onGuardarPuntoEncuentro={() => onGuardarPuntoEncuentro(solicitud)}
            />
          ))}
        </View>
      ) : null}
      {!ocultarSolicitudes && !viajeIdFiltro && viajesPropios.length > 0 ? (
        <View style={styles.paquetesRecibidosPanel}>
          <View style={styles.paquetesRecibidosCabecera}>
            <View style={styles.paquetesRecibidosTitulos}>
            <Text accessibilityRole="header" style={styles.paquetesRecibidosTitulo}>Envíos de tus viajes</Text>
            <Text style={styles.paquetesRecibidosCantidad}>{paquetesRecibidos.length} {hayMasPaquetesRecibidos ? (paquetesRecibidos.length === 1 ? 'envío cargado' : 'envíos cargados') : (paquetesRecibidos.length === 1 ? 'envío recibido' : 'envíos recibidos')}</Text>
            </View>
            <View style={styles.paquetesRecibidosIcono}><Icono nombre="package" tamano={19} color={colors.primaryDark} /></View>
          </View>
          {paquetesRecibidos.length ? (
            paquetesRecibidos.map(paquete => (
              <PaqueteCard
                key={paquete.id}
                paquete={paquete}
                modoConductor
                onCancelar={onCancelarPaquete}
                onCambiarEstado={onCambiarEstadoPaquete}
                pagandoSena={paquetesProcesando.has(paquete.id)}
              />
          ))
          ) : errorPaquetesRecibidos ? null : (
            <Text style={styles.sinPaquetesRecibidos}>Todavía no recibiste envíos para tus viajes.</Text>
          )}
          {errorPaquetesRecibidos ? (
            <Text accessibilityRole="alert" style={styles.errorPaquetesRecibidos}>
              {errorPaquetesRecibidos}
            </Text>
          ) : null}
          {hayMasPaquetesRecibidos || errorPaquetesRecibidos ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={errorPaquetesRecibidos ? 'Reintentar carga de envíos' : 'Cargar más envíos recibidos'}
              accessibilityState={{ disabled: cargandoMasPaquetesRecibidos }}
              disabled={cargandoMasPaquetesRecibidos}
              onPress={hayMasPaquetesRecibidos ? onCargarMasPaquetesRecibidos : onReintentarPaquetesRecibidos}
              style={({ pressed }) => [
                styles.cargarMasPaquetesRecibidos,
                pressed && !cargandoMasPaquetesRecibidos && styles.cargarMasPaquetesRecibidosPresionado,
              ]}
            >
              {cargandoMasPaquetesRecibidos ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Text style={styles.cargarMasPaquetesRecibidosTexto}>
                  {errorPaquetesRecibidos ? 'Reintentar' : 'Cargar más envíos'}
                </Text>
              )}
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </>
  );
}
