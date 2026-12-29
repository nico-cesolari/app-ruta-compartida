/**
 * Archivo: mobile/src/modules/viajes/presentation/TripCard.tsx
 * Responsabilidad: Presenta componente visual «trip card».
 * Diseño de sistemas: Component-Based Architecture / Composition.
 * Principio SOLID: SRP: un propósito visual/interactivo.
 * @ruta-compartida-doc:v1:start
 * Diseño: Componente de presentación compuesto: agrupa ruta, horario, conductor, valoración, disponibilidad y acciones.
 * Diseño: SRP: representa un viaje; la consulta de datos y las reglas de reserva pertenecen a otras capas.
 * Diseño: Consistencia visual: consume tokens del tema compartido en vez de definir una paleta independiente.
 * @ruta-compartida-doc:v1:end
 */
// Archivo: mobile/src/modules/viajes/presentation/TripCard.tsx
// Tarjeta compacta de viaje compartido: ruta, salida, evento, conductor y acciones.

import React, { useState } from 'react';
import * as Haptics from 'expo-haptics';
import { Pressable, Text, View } from 'react-native';
import type { Ride } from '../domain/Ride';
import { formatearPrecio } from '../../../core/utils/formato';
import { colors } from '../../../core/theme/design-system';
import { useAhora } from '../../../presentation/hooks/useAhora';
import { useIdioma } from '../../../presentation/context/IdiomaContext';
import { Icono } from '../../../presentation/components/Icono';
import { IconoVehiculo } from '../../../presentation/components/IconoVehiculo';
import { BotonAccion } from '../../../presentation/components/BotonAccion';
import { styles, TRIP_CARD_COLORS } from './TripCard.styles';
import { TripCardAvatar } from './TripCardAvatar';
import {
  quitarDatosDePrueba,
  separarLugar,
  fechaMetadata,
  horaLlegadaEstimada,
  debeMostrarProvinciaEnRuta,
  duracionLegible,
  textoSalePronto,
  etiquetaLugaresLibres,
  minutosParaSalida,
  resumenAsientos,
  normalizarAsientosDisponibles,
  iconoEventoSeleccionado,
} from './TripCard.utils';

export { TRIP_CARD_COLORS };



/** Constant configurable: "Sale pronto" se muestra hasta 150 minutos antes de salir. */
export const TRIP_SOON_THRESHOLD_MINUTES = 150;

export interface TripCardProps {
  viaje: Ride;
  /** Marca el primer resultado cuando la lista usa el ranking multicriterio. */
  esRecomendado?: boolean;
  onPress?: (viaje: Ride) => void;
  onSolicitarReserva?: (viaje: Ride) => void;
  onSolicitarPaquete?: (viaje: Ride) => void;
  onCompartir?: (viaje: Ride) => void;
  compartiendo?: boolean;
  onAbrirPerfilConductor?: (usuarioId: string) => void;
  origenBuscado?: string | null;
  destinoBuscado?: string | null;
  cantidadAsientosSeleccionados?: number;
  /** true únicamente cuando el pasajero tiene una solicitud aceptada para este viaje. */
  reservaAceptada?: boolean;
  /** true cuando existe una solicitud pendiente para este viaje. */
  solicitudEnviada?: boolean;
  onVerSolicitudEnviada?: () => void;
  onSeguirViaje?: (viajeId: string) => void;
  /** Evita temporizadores mientras la pestaña Inicio permanece en caché y oculta. */
  activaPantalla?: boolean;
  /** Permite identificar y bloquear la reserva del viaje publicado por la misma cuenta. */
  usuarioId?: string | null;
  /** Oculta las acciones de reserva y paquetes cuando la pantalla está en modo conductor. */
  soloConsulta?: boolean;
  /** Presenta primero una fila compacta que se expande al tocarla. */
  compacta?: boolean;
}

export const TripCard = React.memo(function TripCard({
  viaje,
  esRecomendado = false,
  onPress,
  onSolicitarReserva,
  onSolicitarPaquete,
  onCompartir,
  compartiendo = false,
  onAbrirPerfilConductor,
  cantidadAsientosSeleccionados = 1,
  reservaAceptada = false,
  solicitudEnviada = false,
  onVerSolicitudEnviada,
  onSeguirViaje,
  activaPantalla = true,
  usuarioId,
  soloConsulta = false,
  compacta = false,
}: TripCardProps) {
  const ahora = useAhora(30000, activaPantalla);
  const { t } = useIdioma();
  const [expandida, setExpandida] = useState(false);

  const origenTexto = viaje.origenTipo === 'evento' && viaje.origenEventoUbicacion ? viaje.origenEventoUbicacion : viaje.origen;
  const destinoTexto = viaje.destinoTipo === 'evento' && viaje.destinoEventoUbicacion ? viaje.destinoEventoUbicacion : viaje.destino;
  const origen = separarLugar(origenTexto);
  const destino = separarLugar(destinoTexto);
  const mostrarProvinciaOrigen = debeMostrarProvinciaEnRuta(origen.provincia, destino.provincia);
  const mostrarProvinciaDestino = debeMostrarProvinciaEnRuta(destino.provincia, origen.provincia);
  const eventoNombre = viaje.destinoTipo === 'evento'
    ? quitarDatosDePrueba(viaje.destinoEventoNombre || viaje.destino)
    : viaje.origenTipo === 'evento' ? quitarDatosDePrueba(viaje.origenEventoNombre || viaje.origen) : '';
  const iconoEvento = viaje.destinoTipo === 'evento'
    ? iconoEventoSeleccionado(viaje.destinoEventoIcono, eventoNombre)
    : iconoEventoSeleccionado(viaje.origenEventoIcono, eventoNombre);
  const fecha = fechaMetadata(viaje);
  const llegadaEstimada = horaLlegadaEstimada(viaje);
  const minutos = minutosParaSalida(viaje, ahora);
  const salidaVencida = minutos !== null && minutos < 0;
  const asientosLibres = normalizarAsientosDisponibles(viaje.asientosLibres);
  const sinAsientos = asientosLibres === 0;
  const etiquetaLugaresCompacta = etiquetaLugaresLibres(asientosLibres);
  const asientosTotales = typeof viaje.asientosTotales === 'number'
    && Number.isFinite(viaje.asientosTotales)
    && viaje.asientosTotales > 0
    ? Math.floor(viaje.asientosTotales)
    : null;
  const progresoDisponibilidad = asientosTotales === null
    ? null
    : Math.max(0, Math.min(100, (asientosLibres / asientosTotales) * 100));
  const estadoViajeNormalizado = (viaje.estado || '').trim().toLocaleLowerCase('es-AR');
  const claveEstadoNoDisponible = estadoViajeNormalizado === 'cancelado'
    ? 'trip.cancelled'
    : estadoViajeNormalizado === 'finalizado'
      ? 'trip.finished'
      : estadoViajeNormalizado === 'completo'
        ? 'trip.full'
        : salidaVencida
          ? 'trip.departurePassed'
          : null;
  const textoEstadoNoDisponible = claveEstadoNoDisponible ? t(claveEstadoNoDisponible) : '';
  const estadoNoDisponibleUrgente = estadoViajeNormalizado === 'cancelado'
    || (salidaVencida && !['finalizado', 'completo'].includes(estadoViajeNormalizado));
  const estadoNoReservable = salidaVencida || ['cancelado', 'finalizado', 'completo'].includes(estadoViajeNormalizado);
  const esViajePropio = Boolean(usuarioId && viaje.conductorId && viaje.conductorId === usuarioId);
  const precioGratis = Number(viaje.precio) === 0;
  const precioSinInformar = esViajePropio && !Number.isFinite(Number(viaje.precio));
  const precioVisible = precioGratis
    ? 'GRATIS'
    : precioSinInformar
      ? 'A confirmar'
      : formatearPrecio(viaje.precio, viaje.monedaCodigo, viaje.monedaDecimales);
  const etiquetaPrecio = esViajePropio ? 'Precio de tu publicación' : 'Por pasajero';
  const puedeVerSolicitud = !esViajePropio && solicitudEnviada && Boolean(onVerSolicitudEnviada);
  const puedeReservar = !soloConsulta && Boolean(onSolicitarReserva) && !esViajePropio && !reservaAceptada && !solicitudEnviada && !estadoNoReservable && !sinAsientos;
  const mostrarSalePronto = puedeReservar && minutos !== null && minutos >= 0 && minutos < TRIP_SOON_THRESHOLD_MINUTES;
  const indiceSeparadorFecha = fecha.lastIndexOf('·');
  const horaSalidaCompacta = indiceSeparadorFecha >= 0
    ? fecha.slice(indiceSeparadorFecha + 1).trim()
    : fecha.match(/\b(?:[01]?\d|2[0-3]):[0-5]\d\b/)?.[0] ?? '—';
  const rutaCompacta = `${origen.ciudad}${mostrarProvinciaOrigen ? ', ' + origen.provincia : ''} → ${destino.ciudad}${mostrarProvinciaDestino ? ', ' + destino.provincia : ''}`;
  const fechaSalidaCompacta = indiceSeparadorFecha >= 0
    ? fecha.slice(0, indiceSeparadorFecha).trim()
    : horaSalidaCompacta !== '—'
      ? fecha.replace(horaSalidaCompacta, '').trim() || 'Fecha a confirmar'
      : fecha;
  const calificacion = viaje.valoracion > 0 ? viaje.valoracion.toFixed(1).replace('.', ',') : '';
  const nombreVehiculo = viaje.vehiculoMarcaModelo?.trim() || 'Vehículo a confirmar';
  const datosVehiculo = [
    viaje.vehiculoColor?.trim(),
    viaje.vehiculoAnio ? String(viaje.vehiculoAnio) : '',
    viaje.vehiculoVersion?.trim(),
  ].filter(Boolean).join(' · ');
  const seguimientoDisponible = !esViajePropio && reservaAceptada && Boolean(onSeguirViaje);
  const accionPrincipalInteractiva = soloConsulta
    ? Boolean(onPress)
    : seguimientoDisponible || puedeVerSolicitud || puedeReservar;
  const accesibilidad = [
    `Viaje por el recorrido ${rutaCompacta}`,
    fecha,
    mostrarSalePronto ? textoSalePronto(minutos) : '',
    eventoNombre ? `Evento: ${eventoNombre}` : '',
    precioSinInformar
      ? 'Precio de tu publicación a confirmar'
      : (precioVisible + (esViajePropio ? ' en tu publicación' : ' por lugar')),
    resumenAsientos(asientosLibres),
    salidaVencida ? 'La salida de este viaje ya pasó' : '',
    soloConsulta ? 'Solo consulta: podés ver el detalle del viaje, sin pedir lugares.' : '',
    esViajePropio ? 'Este es tu viaje. No podés reservarlo como pasajero.' : '',
    viaje.aceptaMascotas === true ? 'Acepta mascotas' : '',
    viaje.aceptaBebes === true ? 'Acepta bebés' : '',
    viaje.condicionesMascotas ? 'Condiciones para mascotas: ' + viaje.condicionesMascotas : '',
    viaje.condicionesBebes ? 'Condiciones para bebés: ' + viaje.condicionesBebes : '',
    'Conductor ' + viaje.conductor,
    calificacion ? 'Calificación ' + calificacion : '',
    typeof viaje.conductorViajes === 'number' && viaje.conductorViajes > 0
      ? `${viaje.conductorViajes} ${viaje.conductorViajes === 1 ? 'viaje publicado' : 'viajes publicados'}` : '',
    'Vehículo ' + nombreVehiculo,
    datosVehiculo ? 'Datos del vehículo ' + datosVehiculo : '',
  ].filter(Boolean).join('. ');

  return (
    <View style={[styles.contenedor, compacta && styles.contenedorCompacto]}>
      <View style={[
        styles.tarjeta,
        compacta && styles.tarjetaCompacta,
      ]}>
        {compacta ? (
          <Pressable
            testID="trip-card-expand-toggle"
            accessibilityRole="button"
            accessibilityLabel={[
              `Viaje por el recorrido ${rutaCompacta}`,
              `Sale ${fecha}`,
              llegadaEstimada ? `Llegada aproximada ${llegadaEstimada}` : '',
              precioVisible,
              resumenAsientos(asientosLibres),
              textoEstadoNoDisponible,
              esViajePropio ? 'Tu publicación' : '',
              `Conductor ${viaje.conductor}`,
              viaje.conductorVerificado ? 'Conductor verificado' : '',
              calificacion ? `Calificación ${calificacion}` : '',
              mostrarSalePronto ? textoSalePronto(minutos) : '',
            ].filter(Boolean).join('. ')}
            accessibilityHint={expandida
              ? 'Contrae los detalles del viaje.'
              : 'Expande los detalles del viaje sin salir de la lista.'}
            accessibilityState={{ expanded: expandida }}
            onPress={() => {
              void Haptics.selectionAsync()?.catch(() => undefined);
              setExpandida(actual => !actual);
            }}
            style={({ pressed }) => [styles.resumenCompacto, pressed && styles.resumenCompactoPresionado]}
          >
            <View style={styles.compactaCabecera}>
              <View style={styles.compactaRutaGrupo}>
                <Text style={styles.compactaHora} numberOfLines={1}>{horaSalidaCompacta}</Text>
                <View style={styles.compactaSeparadorVertical} />
                <Text style={styles.compactaRuta} numberOfLines={expandida ? 2 : 1} ellipsizeMode="tail">
                  {rutaCompacta}
                </Text>
              </View>
              <View style={styles.compactaPrecio}>
                <Text style={styles.compactaPrecioEtiqueta}>{esViajePropio ? 'Tu publicación' : 'Por lugar'}</Text>
                <View style={styles.compactaPrecioFila}>
                  <Text style={styles.compactaPrecioValor} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.76}>
                    {precioVisible}
                  </Text>
                  <Icono nombre={expandida ? 'chevron-up' : 'chevron-down'} tamano={17} color={colors.primaryDark} />
                </View>
              </View>
            </View>

            <View style={styles.compactaMetadata}>
              <View style={styles.compactaDato}>
                <Icono nombre="calendar" tamano={14} color={colors.textMuted} />
                <Text style={styles.compactaDatoTexto} numberOfLines={1}>{fechaSalidaCompacta}</Text>
              </View>
              <View style={styles.compactaDato}>
                <Icono nombre="users" tamano={14} color={colors.textMuted} />
                <Text
                  style={[styles.compactaDatoTexto, asientosLibres === 1 && !estadoNoReservable && styles.compactaUltimoLugar]}
                  numberOfLines={1}
                >
                  {etiquetaLugaresCompacta}
                </Text>
              </View>
              {calificacion ? (
                <View style={styles.compactaDato}>
                  <Icono nombre="star" tamano={13} color={colors.warning} />
                  <Text style={styles.compactaDatoTexto} numberOfLines={1}>{calificacion}</Text>
                </View>
              ) : null}
              {textoEstadoNoDisponible ? (
                <View style={[
                  styles.compactaEstado,
                  styles.compactaEstadoNoDisponible,
                  estadoNoDisponibleUrgente && styles.compactaEstadoNoDisponibleUrgente,
                ]}>
                  <Icono
                    nombre={salidaVencida ? 'clock' : 'alert-circle'}
                    tamano={13}
                    color={estadoNoDisponibleUrgente ? colors.danger : colors.textMuted}
                  />
                  <Text style={[
                    styles.compactaEstadoTexto,
                    styles.compactaEstadoNoDisponibleTexto,
                    estadoNoDisponibleUrgente && styles.compactaEstadoNoDisponibleTextoUrgente,
                  ]}>
                    {textoEstadoNoDisponible}
                  </Text>
                </View>
              ) : null}
              {esViajePropio ? (
                <View style={styles.compactaEstado}>
                  <Icono nombre="info" tamano={14} color={colors.primaryDark} />
                  <Text style={styles.compactaEstadoTexto}>Tu publicación</Text>
                </View>
              ) : mostrarSalePronto ? (
                <View style={styles.compactaEstado}>
                  <Icono nombre="zap" tamano={13} color={TRIP_CARD_COLORS.prontoTexto} />
                  <Text style={[styles.compactaEstadoTexto, { color: TRIP_CARD_COLORS.prontoTexto }]}>{textoSalePronto(minutos)}</Text>
                </View>
              ) : null}
            </View>

            {expandida && llegadaEstimada ? (
              <Text style={styles.compactaLlegada} numberOfLines={1}>
                Llegada aprox.: {llegadaEstimada}
                {typeof viaje.duracionMinutos === 'number' && viaje.duracionMinutos > 0
                  ? ` · ${duracionLegible(viaje.duracionMinutos)} de viaje`
                  : ''}
              </Text>
            ) : null}
          </Pressable>
        ) : null}
        {!compacta || expandida ? (
          <>
        <Pressable
          onPress={onPress ? () => onPress(viaje) : undefined}
          accessibilityRole={onPress ? 'button' : undefined}
          accessibilityLabel={onPress ? accesibilidad : undefined}
          accessibilityHint={onPress ? 'Abre el detalle del viaje con la información completa del recorrido, el horario y el conductor.' : undefined}
          style={({ pressed }) => [styles.contenidoTocable, pressed && onPress && styles.tarjetaPresionada]}
        >
          {esRecomendado ? (
            <View style={styles.recomendacionBadge} accessibilityLabel="Viaje recomendado por su equilibrio entre precio, reputación y disponibilidad">
              <Icono nombre="star" tamano={13} color={colors.primaryDark} />
              <Text style={styles.recomendacionBadgeTexto}>Mejor equilibrio</Text>
            </View>
          ) : null}
          {esViajePropio ? (
            <View style={styles.estadoViajePropio} accessibilityLabel="Este es tu viaje">
              <Icono nombre="info" tamano={14} color={colors.primaryDark} />
              <Text style={styles.estadoViajeTextoPropio}>Este es tu viaje</Text>
              <Text style={styles.estadoViajeDetallePropio}>Gestioná las solicitudes desde Mis viajes</Text>
            </View>
          ) : null}
            {!compacta ? (
            <View style={styles.cabeceraSalida}>
              <Text style={styles.horaSalida}>{horaSalidaCompacta}</Text>
              <View
                style={styles.precioResumen}
                accessibilityLabel={precioSinInformar
                  ? 'Precio de tu publicación: a confirmar'
                  : `${etiquetaPrecio}: ${precioVisible}`}
              >
                <Text style={styles.precioEtiqueta}>{etiquetaPrecio}</Text>
                <Text style={styles.precioValor} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>{precioVisible}</Text>
              </View>
            </View>
            ) : null}
          {!compacta ? (
          <View style={styles.filaRuta}>
            <View style={styles.rutaTexto}>
              <View pointerEvents="none" style={styles.lineaRutaVertical} />
              <View style={styles.filaLugarRuta}>
                <View style={styles.puntoRutaInicio} accessible={false} />
                <View style={styles.lugarRuta}>
                  <Text style={styles.ciudad} numberOfLines={2} ellipsizeMode="tail">{origen.ciudad}</Text>
                  {mostrarProvinciaOrigen ? <Text style={styles.provinciaRuta} numberOfLines={1}>{origen.provincia}</Text> : null}
                </View>
              </View>
              <View style={styles.filaLugarRuta}>
                <View style={styles.puntoRutaFin} accessible={false} />
                <View style={[styles.lugarRuta, styles.lugarDestino]}>
                  <Text style={styles.ciudad} numberOfLines={2} ellipsizeMode="tail">{destino.ciudad}</Text>
                  {mostrarProvinciaDestino ? <Text style={styles.provinciaRuta} numberOfLines={1}>{destino.provincia}</Text> : null}
                </View>
              </View>
            </View>
            {mostrarSalePronto ? (
              <View
                style={styles.chipSalePronto}
                accessible
                accessibilityLabel={minutos !== null && minutos > 0 ? 'Sale en ' + duracionLegible(minutos) : 'Sale ahora'}
              >
                <Icono nombre="zap" tamano={15} color={TRIP_CARD_COLORS.llama} />
                <Text style={styles.chipSaleProntoTexto}>
                  {minutos !== null && minutos > 0 ? 'En ' + duracionLegible(minutos) : 'Sale ahora'}
                </Text>
              </View>
            ) : null}
          </View>
          ) : null}

          {!compacta || eventoNombre ? (
          <View style={styles.filaMetadata}>
            {!compacta ? (
            <View style={styles.chipMetadata} accessible accessibilityLabel={fecha}>
              <View accessible={false}><Icono nombre="calendar" tamano={14} color={TRIP_CARD_COLORS.grisTexto} /></View>
              <Text style={styles.chipMetadataTexto} numberOfLines={1} ellipsizeMode="tail">{fechaSalidaCompacta}</Text>
            </View>
            ) : null}
            {!compacta && typeof viaje.duracionMinutos === 'number' && viaje.duracionMinutos > 0 ? (
              <View style={styles.chipDuracion} accessible accessibilityLabel={`Duración estimada del viaje: aproximadamente ${duracionLegible(viaje.duracionMinutos)}`}>
                <Icono nombre="map-pin" tamano={14} color={TRIP_CARD_COLORS.marron} />
                <Text style={styles.chipDuracionTexto} numberOfLines={1}>Aprox. {duracionLegible(viaje.duracionMinutos)}</Text>
              </View>
            ) : null}
            {eventoNombre ? (
              <View style={styles.chipEvento} accessible accessibilityLabel={`Evento: ${eventoNombre}`}>
                <View style={styles.iconoEvento}><Icono nombre={iconoEvento} tamano={16} color={TRIP_CARD_COLORS.accion} /></View>
                <Text style={styles.chipEventoTexto} numberOfLines={1} ellipsizeMode="tail">{eventoNombre}</Text>
              </View>
            ) : null}
          </View>
          ) : null}
          {viaje.paradas && viaje.paradas.length > 0 ? (
            <View style={styles.paradasViaje} accessibilityLabel={"Paradas intermedias: " + viaje.paradas.join(", ")}>
              <Icono nombre="map-pin" tamano={13} color={colors.textMuted} />
              <Text style={styles.paradasViajeTexto} numberOfLines={2}>
                {"Pasa por " + viaje.paradas.join(" · ")}
              </Text>
            </View>
          ) : null}
          {(viaje.aceptaMascotas === true || viaje.aceptaBebes === true) ? (
            <View
              style={styles.politicasViaje}
              accessibilityLabel={[
                viaje.aceptaMascotas === true ? 'Acepta mascotas' : '',
                viaje.aceptaBebes === true ? 'Acepta bebés' : '',
              ].filter(Boolean).join('. ')}
            >
              {viaje.aceptaMascotas === true ? (
                <View style={styles.politicaItem}>
                  <Icono nombre="heart" tamano={12} color={colors.success} />
                  <Text style={styles.politicaTexto}>Acepta mascotas</Text>
                </View>
              ) : null}
              {viaje.aceptaBebes === true ? (
                <View style={styles.politicaItem}>
                  <Icono nombre="smile" tamano={12} color={colors.success} />
                  <Text style={styles.politicaTexto}>Acepta bebés</Text>
                </View>
              ) : null}
            </View>
          ) : null}
          {(viaje.aceptaMascotas && viaje.condicionesMascotas)
            || (viaje.aceptaBebes && viaje.condicionesBebes) ? (
              <Text style={styles.politicasDetalle}>
                {[
                  viaje.aceptaMascotas && viaje.condicionesMascotas ? `Mascotas: ${viaje.condicionesMascotas}` : '',
                  viaje.aceptaBebes && viaje.condicionesBebes ? `Bebés: ${viaje.condicionesBebes}` : '',
                ].filter(Boolean).join(' · ')}
              </Text>
            ) : null}

          {/* Jerarquía de decisión: primero disponibilidad real, luego precio por lugar. */}
          {!compacta ? (
          <View style={styles.resumenViaje}>
            <View style={styles.disponibilidad}>
              <Icono nombre="users" tamano={17} color={TRIP_CARD_COLORS.grisTexto} />
              <View style={styles.disponibilidadContenido}>
                <Text style={[styles.disponibilidadTexto, sinAsientos && styles.disponibilidadTextoAgotada]}>
                  {resumenAsientos(viaje.asientosLibres)}
                </Text>
                {progresoDisponibilidad !== null ? (
                  <View
                    testID="trip-seat-availability"
                    accessible={false}
                    style={styles.disponibilidadBarra}
                  >
                    <View testID="trip-seat-availability-fill" style={[styles.disponibilidadBarraRelleno, { width: progresoDisponibilidad + '%' }]} />
                  </View>
                ) : null}
              </View>
            </View>
          </View>
          ) : null}

          <View style={styles.separador} />

          <View style={styles.conductorAuto}>
            {onAbrirPerfilConductor && viaje.conductorId ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={'Ver perfil de ' + viaje.conductor}
                accessibilityHint="Abre el perfil público del conductor."
                hitSlop={8}
                onPress={evento => {
                  evento.stopPropagation();
                  onAbrirPerfilConductor(viaje.conductorId!);
                }}
                style={({ pressed }) => [styles.avatarPerfilTocable, pressed && styles.perfilConductorPresionado]}
              >
                <TripCardAvatar
                  nombre={viaje.conductor}
                  foto={viaje.conductorFoto}
                  verificado={viaje.conductorVerificado}
                />
              </Pressable>
            ) : (
              <TripCardAvatar
                nombre={viaje.conductor}
                foto={viaje.conductorFoto}
                verificado={viaje.conductorVerificado}
              />
            )}
            <View style={styles.detalleConductorAuto}>
              <View style={styles.nombreYVerificado}>
                {onAbrirPerfilConductor && viaje.conductorId ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={'Ver perfil de ' + viaje.conductor}
                    accessibilityHint="Abre el perfil público del conductor."
                    hitSlop={8}
                    onPress={evento => {
                      evento.stopPropagation();
                      onAbrirPerfilConductor(viaje.conductorId!);
                    }}
                    style={({ pressed }) => [pressed && styles.perfilConductorPresionado]}
                  >
                    <Text style={styles.nombreConductor} numberOfLines={1}>{viaje.conductor}</Text>
                  </Pressable>
                ) : (
                  <Text style={styles.nombreConductor} numberOfLines={1}>{viaje.conductor}</Text>
                )}
                {viaje.conductorVerificado ? (
                  <View style={styles.verificado}>
                    <Icono nombre="check-circle" tamano={13} color={colors.success} />
                    <Text style={styles.verificadoTexto}>Verificado</Text>
                  </View>
                ) : null}
              </View>
              {calificacion || (typeof viaje.conductorViajes === 'number' && viaje.conductorViajes > 0) ? (
                <View style={styles.datosConductor}>
                  {calificacion ? <Text accessibilityLabel={`Calificación del conductor: ${calificacion} de 5`} style={styles.calificacion}>★ {calificacion}</Text> : null}
                  {typeof viaje.conductorViajes === 'number' && viaje.conductorViajes > 0 ? (
                    <Text style={styles.trayectoriaConductor}>
                      {viaje.conductorViajes} {viaje.conductorViajes === 1 ? 'viaje' : 'viajes'}
                    </Text>
                  ) : null}
                </View>
              ) : null}
              <Text style={styles.detalleAuto} numberOfLines={1} ellipsizeMode="tail">
                {'Vehículo: ' + nombreVehiculo + (datosVehiculo ? ' · ' + datosVehiculo : '')}
              </Text>
            </View>
          </View>
        </Pressable>

        {!esViajePropio || soloConsulta ? (
        <View style={styles.acciones}>
          <BotonAccion
            label={soloConsulta ? 'Ver detalle' : esViajePropio
              ? 'Reservar no disponible'
              : seguimientoDisponible
                ? 'Ver en el mapa'
                : puedeVerSolicitud
                  ? 'Ver mis reservas'
                  : salidaVencida
                    ? 'Salida pasada'
                    : estadoNoReservable
                      ? 'Viaje no disponible'
                      : sinAsientos
                        ? 'Sin lugares disponibles'
                        : 'Elegir asientos'}
            accessibilityLabel={
              soloConsulta
                ? 'Ver detalle del viaje. La selección de asientos no está disponible en este modo.'
                : esViajePropio
                ? 'Este es tu viaje. No podés reservarlo como pasajero.'
                : seguimientoDisponible
                  ? 'Ver viaje en el mapa'
                  : puedeVerSolicitud
                  ? 'Ver mis reservas'
                  : salidaVencida
                    ? 'Este viaje ya salió y no se puede reservar'
                    : estadoNoReservable
                      ? 'Viaje no disponible'
                      : sinAsientos
                        ? 'No hay lugares disponibles'
                        : precioGratis
                          ? 'Elegir asientos para reservar gratis'
                          : 'Elegir asientos para reservar por ' + formatearPrecio(viaje.precio, viaje.monedaCodigo, viaje.monedaDecimales) + ' por persona'
            }
            accessibilityHint={soloConsulta ? 'Abre el detalle completo del viaje. La selección de asientos está deshabilitada en este modo.' : esViajePropio ? 'Este viaje fue publicado desde tu cuenta. Gestioná las solicitudes desde Mis viajes.' : seguimientoDisponible ? 'Abre el seguimiento del viaje.' : puedeVerSolicitud ? 'Abre Mis reservas para consultar esta solicitud.' : salidaVencida ? 'Este viaje ya salió y no admite nuevas reservas.' : estadoNoReservable ? 'Este viaje ya no admite reservas.' : sinAsientos ? 'No quedan lugares para reservar.' : 'Abre la selección de asientos y revisá el precio antes de confirmar.'}
            variante={accionPrincipalInteractiva ? 'principal' : 'secundario'}
            compacto
            disabled={!accionPrincipalInteractiva}
            onPress={() => {
              if (soloConsulta) {
                onPress?.(viaje);
                return;
              }
              if (seguimientoDisponible) onSeguirViaje?.(viaje.id);
              else if (puedeVerSolicitud) onVerSolicitudEnviada?.();
              else if (puedeReservar) onSolicitarReserva?.(viaje);
            }}
            leadingIcon={seguimientoDisponible ? <IconoVehiculo tipo={viaje.tipoVehiculo} tamano={17} color={colors.onPrimary} /> : undefined}
            trailingIcon={accionPrincipalInteractiva ? <Icono nombre="chevron-right" tamano={19} color={colors.onPrimary} /> : undefined}
            style={styles.botonReserva}
            labelStyle={styles.botonReservaTexto}
          />

          <View style={compacta ? styles.accionesSecundarias : undefined}>
          {!soloConsulta && viaje.aceptaPaquetes && onSolicitarPaquete && !salidaVencida && !['cancelado', 'finalizado'].includes(estadoViajeNormalizado) ? (
            <BotonAccion
              label={compacta ? 'Paquete' : 'Enviar un paquete'}
              accessibilityLabel={`Enviar un paquete en el viaje de ${origen.ciudad} a ${destino.ciudad}`}
              variante="secundario"
              compacto
              onPress={() => onSolicitarPaquete(viaje)}
              leadingIcon={<Icono nombre="package" tamano={17} color={colors.primaryDark} />}
              style={[styles.botonPaquete, compacta && styles.accionEnFila]}
            />
          ) : null}
          {onCompartir && viaje.asientosLibres > 0 && !salidaVencida
            && !['cancelado', 'finalizado'].includes(estadoViajeNormalizado) ? (
            <BotonAccion
              label={compacta ? 'Compartir' : 'Compartir por WhatsApp'}
              accessibilityLabel={`Compartir viaje de ${origen.ciudad} a ${destino.ciudad} por WhatsApp`}
              variante="secundario"
              compacto
              cargando={compartiendo}
              disabled={compartiendo}
              onPress={() => onCompartir(viaje)}
              leadingIcon={<Icono nombre="share-2" tamano={17} color={colors.primaryDark} />}
              style={[styles.botonCompartir, compacta && styles.accionEnFila]}
            />
          ) : null}
          </View>
        </View>
        ) : null}
          </>
        ) : null}
      </View>
    </View>
  );
});

/** Skeleton compacto equivalente a la tarjeta nueva. */
export function TripCardSkeleton() {
  return (
    <View style={[styles.tarjeta, styles.tarjetaSkeleton]} accessibilityLabel="Cargando viaje" accessible>
      <View style={styles.esqueletoLineaLarga} />
      <View style={styles.esqueletoLineaMediana} />
      <View style={styles.esqueletoResumen}>
        <View style={styles.esqueletoDisponibilidadIcono} />
        <View style={styles.esqueletoDisponibilidadTexto}>
          <View style={[styles.esqueletoLineaMediana, { width: '58%' }]} />
          <View style={[styles.esqueletoLineaLarga, { width: '88%' }]} />
        </View>
        <View style={styles.esqueletoPrecio}>
          <View style={styles.esqueletoPrecioEtiqueta} />
          <View style={styles.esqueletoPrecioValor} />
        </View>
      </View>
      <View style={styles.separador} />
      <View style={styles.esqueletoConductor}>
        <View style={styles.esqueletoAvatar} />
        <View style={{ flex: 1, gap: 7 }}>
          <View style={styles.esqueletoLineaMediana} />
          <View style={styles.esqueletoLineaLarga} />
        </View>
      </View>
      <View style={styles.esqueletoBoton} />
    </View>
  );
}
