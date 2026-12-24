// Archivo: mobile/src/presentation/components/reserva/ReservaSolicitadaCard.tsx
/**
 * Responsabilidad: presenta el resumen y las acciones de una solicitud de reserva.
 * El detalle completo vive en DetalleReservaModal.
 */
import { useEffect, useState } from 'react';
import {
  Animated,
  Easing,
  useAnimatedValue,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors, radius, shadow, spacing, reservationColors as c } from '../../../core/theme/theme';
import type { SolicitudDto, ViajeDto } from '../../../data/datasources/ViajesApi';
import { localidadVisible } from '../../../core/utils/localidad';
import { Icono } from '../Icono';
import { ChipEstado, type EstadoChip } from '../ChipEstado';
import { CalendarTile } from './CalendarTile';
import { fechaValida, etiquetaFechaRelativa, horaDeSalida } from './FechaReserva';
import { DriverRow } from './DriverRow';
import { DetalleReservaModal } from './DetalleReservaModal';
import { useIdioma } from '../../context/IdiomaContext';

function textoSiguientePaso(
  estado: SolicitudDto['estado'],
  tienePuntoEncuentro: boolean,
): { titulo: string; detalle: string; icono: 'clock' | 'check-circle' | 'x-circle' | 'slash' } {
  switch (estado) {
    case 'aceptada':
      return {
        titulo: 'Viaje confirmado',
        detalle: tienePuntoEncuentro
          ? 'Revisá el punto de encuentro indicado.'
          : 'Escribile al conductor para coordinar dónde encontrarse.',
        icono: 'check-circle',
      };
    case 'rechazada':
      return {
        titulo: 'Solicitud no confirmada',
        detalle: 'Esta reserva no está activa. Podés buscar otro viaje disponible.',
        icono: 'x-circle',
      };
    case 'cancelada':
      return {
        titulo: 'Reserva cancelada',
        detalle: 'Esta solicitud dejó de estar activa.',
        icono: 'slash',
      };
    default:
      return {
        titulo: 'Esperando respuesta',
        detalle: 'El conductor todavía debe responder. Podés modificar la solicitud mientras siga pendiente.',
        icono: 'clock',
      };
  }
}

export function ReservaSolicitadaCard({
  solicitud,
  viaje,
  onEnviarMensaje,
  onCancelar,
  onEditar,
  onAbrirPerfilPublico,
  onCompartirPdf,
  onResponderPropuesta,
  animarContenidoEntrada = false,
  iniciarCascadaEntrada = false,
  reducirMovimiento = false,
  etiquetaEstadoTemporal,
  estadoVisualTemporal,
  ocultarResumenEstado = false,
  destacada = false,
  mostrarPuntoEncuentro = false,
}: {
  solicitud: SolicitudDto;
  viaje?: ViajeDto;
  onEnviarMensaje?: () => void;
  onCancelar?: () => void;
  onEditar?: () => void;
  onAbrirPerfilPublico?: (usuarioId: string) => void;
  onCompartirPdf?: () => void;
  onResponderPropuesta?: (body: import('../../../modules/reservas/data/dto/ReservasDtos').RespuestaPropuestaParcialBodyDto) => Promise<void>;
  animarContenidoEntrada?: boolean;
  iniciarCascadaEntrada?: boolean;
  reducirMovimiento?: boolean;
  etiquetaEstadoTemporal?: string;
  estadoVisualTemporal?: EstadoChip;
  ocultarResumenEstado?: boolean;
  destacada?: boolean;
  mostrarPuntoEncuentro?: boolean;
}) {
  const { t } = useIdioma();
  const [detalleVisible, setDetalleVisible] = useState(false);
  const progresoConductor = useAnimatedValue(animarContenidoEntrada ? 0 : 1);
  useEffect(() => {
    const progresos = [progresoConductor];
    progresos.forEach(progreso => progreso.stopAnimation());
    if (!animarContenidoEntrada) {
      progresos.forEach(progreso => progreso.setValue(1));
      return;
    }
    if (!iniciarCascadaEntrada) return;
    progresos.forEach(progreso => progreso.setValue(0));
    const duracion = reducirMovimiento ? 180 : 340;
    const espacio = reducirMovimiento ? 50 : 140;
    const cascada = Animated.stagger(espacio, progresos.map(progreso => Animated.timing(progreso, {
      toValue: 1, duration: duracion, easing: Easing.out(Easing.cubic), useNativeDriver: true,
    })));
    cascada.start();
    return () => cascada.stop();
  }, [
    animarContenidoEntrada, iniciarCascadaEntrada, reducirMovimiento,
    progresoConductor,
  ]);
  const estiloEntrada = (progreso: Animated.Value) => ({
    opacity: progreso,
    transform: [{ translateY: progreso.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }],
  });
  if (!solicitud || typeof solicitud !== 'object' || typeof solicitud.estado !== 'string') return null;
  const fecha = solicitud.fecha_salida ?? viaje?.fecha_salida ?? viaje?.fecha_salida_local;
  const fechaSalida = fechaValida(fecha);
  const puntosEncuentro = [
    solicitud.punto_encuentro,
    ...(solicitud.encuentros ?? []).map(encuentro => encuentro.punto_encuentro),
  ]
    .map(punto => punto?.trim())
    .filter((punto): punto is string => Boolean(punto));
  const puntoEncuentro = [...new Set(puntosEncuentro)].join(' · ');
  const estado = solicitud.estado;
  const resumenEstado = textoSiguientePaso(solicitud.estado, Boolean(puntoEncuentro));
  const detalleEstadoBreve = estado === 'pendiente'
    ? 'Te avisamos cuando responda'
    : estado === 'aceptada'
      ? puntoEncuentro ? 'Punto de encuentro disponible' : 'Coordiná el encuentro por mensaje'
      : estado === 'rechazada'
        ? 'Buscá otro viaje disponible'
        : 'La reserva ya no está activa';
  const resumenConductor = viaje?.conductor_viajes === 0
    ? 'Conductor nuevo'
    : typeof viaje?.conductor_viajes === 'number'
      ? `Conductor · ${viaje.conductor_viajes} viajes`
      : 'Conductor';
  const cantidad = Math.max(1, solicitud.cantidad_asientos || 1);
  const etiquetaEstado = etiquetaEstadoTemporal ?? (estado === 'aceptada' ? 'Confirmada' : estado === 'rechazada' ? 'Rechazada' : estado === 'cancelada' ? 'Cancelada' : 'Pendiente');
  const estadoVisual: EstadoChip = estadoVisualTemporal ?? (estado === 'aceptada' ? 'confirmada' : estado);
  const sePuedeCancelar = ['pendiente', 'aceptada'].includes(estado);
  const nombreConductorReal = solicitud.conductor_nombre?.trim() || viaje?.conductor_nombre?.trim() || '';
  const conductorNombre = nombreConductorReal || 'Conductor';
  const origenCompleto = solicitud.origen || viaje?.origen || '';
  const destinoCompleto = solicitud.destino || viaje?.destino || '';
  return (
    <View style={[
      styles.tarjetaReserva,
      estado === 'pendiente' && styles.tarjetaReservaPendiente,
      estado === 'aceptada' && styles.tarjetaReservaConfirmada,
      estado === 'rechazada' && styles.tarjetaReservaRechazada,
      estado === 'cancelada' && styles.tarjetaReservaCancelada,
      destacada && styles.tarjetaReservaDestacada,
    ]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Ver detalles de la reserva de ${localidadVisible(origenCompleto)} a ${localidadVisible(destinoCompleto)}. Estado: ${etiquetaEstado}. ${cantidad} ${cantidad === 1 ? 'asiento' : 'asientos'}.`}
        accessibilityHint="Abre la información completa del viaje y de tu reserva."
        accessibilityState={{ expanded: detalleVisible }}
        onPress={() => setDetalleVisible(true)}
        style={({ pressed }) => [styles.contenidoReservaTocable, pressed && styles.contenidoReservaPresionado]}
      >
        <View style={styles.reservaFilaSuperior}>
          <ChipEstado estado={estadoVisual} etiqueta={etiquetaEstado} compacto />
          <View style={styles.chipsReserva}>
            <View style={styles.cantidadAsientosReserva}>
              <Icono nombre="users" tamano={13} color={c.muted} />
              <Text style={styles.cantidadAsientosReservaTexto}>
                {cantidad} {cantidad === 1 ? 'asiento' : 'asientos'}
              </Text>
            </View>
            <View style={styles.accionVerDetalle}>
              <Icono nombre="chevron-right" tamano={15} color={c.brand} />
            </View>
          </View>
        </View>
        <View style={styles.salidaReserva}>
          {destacada && !fechaSalida ? null : (
            <CalendarTile fecha={fecha} compact reducirMovimiento={reducirMovimiento || (animarContenidoEntrada && !iniciarCascadaEntrada)} />
          )}
          <View style={styles.datosSalidaReserva}>
            {destacada && !fechaSalida ? null : (
              <Text style={styles.horaReserva}>
                <Text style={styles.fechaRelativaReserva}>{etiquetaFechaRelativa(fecha)} · </Text>
                {horaDeSalida(fecha)}
              </Text>
            )}
            {destacada ? (
              origenCompleto || destinoCompleto ? (
                <Text style={styles.rutaReserva} numberOfLines={2}>
                  {origenCompleto ? localidadVisible(origenCompleto) : ''}
                  {origenCompleto && destinoCompleto ? <Text style={styles.flechaRuta}> → </Text> : null}
                  {destinoCompleto ? localidadVisible(destinoCompleto) : ''}
                </Text>
              ) : null
            ) : (
              <Text style={styles.rutaReserva} numberOfLines={2}>
                {localidadVisible(origenCompleto) || 'Origen'} <Text style={styles.flechaRuta}>→</Text> {localidadVisible(destinoCompleto) || 'Destino'}
              </Text>
            )}
          </View>
        </View>
        <View style={styles.divisorReserva} />
        {!ocultarResumenEstado && (estado === 'pendiente' || estado === 'aceptada') ? (
        <View
          style={[
            styles.resumenEstadoReserva,
            estado === 'aceptada' && styles.resumenEstadoReservaOk,
          ]}
          accessibilityLabel={`${resumenEstado.titulo}. ${resumenEstado.detalle}`}
        >
          <View style={[
            styles.resumenEstadoIcono,
            estado === 'aceptada' && styles.resumenEstadoIconoOk,
          ]}>
            <Icono nombre={resumenEstado.icono} tamano={15} color={estado === 'aceptada' ? '#0E9F6E' : c.amberText} />
          </View>
          <View style={styles.resumenEstadoTextos}>
            <Text numberOfLines={2} style={styles.resumenEstadoLinea}>
              <Text style={styles.resumenEstadoTitulo}>{resumenEstado.titulo}</Text>
              <Text style={styles.resumenEstadoDetalle}> · {detalleEstadoBreve}</Text>
            </Text>
          </View>
        </View>
        ) : null}
        {mostrarPuntoEncuentro && puntoEncuentro ? (
          <View style={styles.puntoEncuentroDestacado}>
            <View style={styles.puntoEncuentroDestacadoIcono}>
              <Icono nombre="map-pin" tamano={15} color={c.brand} />
            </View>
            <View style={styles.puntoEncuentroDestacadoDatos}>
              <Text style={styles.puntoEncuentroDestacadoEtiqueta}>{t('home.reservationsMeetingPoint')}</Text>
              <Text style={styles.puntoEncuentroDestacadoTexto} numberOfLines={2}>{puntoEncuentro}</Text>
            </View>
          </View>
        ) : null}
      </Pressable>
      {(!destacada || Boolean(nombreConductorReal)) ? (
      <Animated.View style={estiloEntrada(progresoConductor)}>
        <View style={styles.conductorAccionesReserva}>
          <DriverRow
            nombre={conductorNombre}
            foto={solicitud.conductor_foto ?? viaje?.conductor_foto}
            viajes={viaje?.conductor_viajes}
            valoracion={viaje?.valoracion}
            subtitulo={resumenConductor}
            verificado={Boolean(viaje?.conductor_verificado)}
            usuarioId={solicitud.conductor_id ?? viaje?.conductor_id}
            onAbrirPerfil={onAbrirPerfilPublico}
            compacto
          />
        </View>
      </Animated.View>
      ) : null}
      {!fechaSalida && !destacada ? <Text style={styles.datoNoDisponible}>La fecha de salida todavía no está disponible en el servidor.</Text> : null}
      <DetalleReservaModal
        visible={detalleVisible}
        solicitud={solicitud}
        viaje={viaje}
        onCerrar={() => setDetalleVisible(false)}
        onAbrirPerfilPublico={onAbrirPerfilPublico}
        onCompartirPdf={onCompartirPdf}
        onEnviarMensaje={onEnviarMensaje}
        onResponderPropuesta={onResponderPropuesta}
        onEditar={estado === 'pendiente' && solicitud.propuesta_cantidad_asientos == null ? onEditar : undefined}
        onCancelar={sePuedeCancelar && !(estado === 'pendiente' && solicitud.propuesta_cantidad_asientos != null) ? onCancelar : undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  contenidoReservaTocable: { borderRadius: 14 },
  contenidoReservaPresionado: { opacity: 0.82 },
  tarjetaReserva: { borderRadius: radius.md, borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, padding: spacing.smPlus, marginBottom: spacing.sm, ...shadow.card },
  // El fondo permanece neutro; el estado se distingue con su etiqueta y su icono.
  tarjetaReservaPendiente: { backgroundColor: c.surface, borderColor: colors.warning },
  tarjetaReservaConfirmada: { backgroundColor: c.surface, borderColor: colors.success },
  tarjetaReservaRechazada: { backgroundColor: c.surface, borderColor: colors.danger },
  tarjetaReservaCancelada: { backgroundColor: colors.background, borderColor: colors.border },
  tarjetaReservaDestacada: { borderColor: colors.primarySoftBorder, borderWidth: 1.25 },
  puntoEncuentroDestacado: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm, padding: spacing.sm, borderRadius: 12, backgroundColor: c.softSurface, borderWidth: 1, borderColor: c.line },
  puntoEncuentroDestacadoIcono: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: c.surface },
  puntoEncuentroDestacadoDatos: { flex: 1, minWidth: 0, gap: 2 },
  puntoEncuentroDestacadoEtiqueta: { color: c.brand, fontSize: 11, lineHeight: 15, fontWeight: '800', letterSpacing: 0.5 },
  puntoEncuentroDestacadoTexto: { color: c.ink, fontSize: 13, lineHeight: 18, fontWeight: '700' },
  reservaFilaSuperior: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  estadoReservaPill: { minHeight: 26, flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4, backgroundColor: c.softSurface, maxWidth: '58%' },
  estadoReservaPillPendiente: { backgroundColor: colors.warningBg },
  estadoReservaPillOk: { backgroundColor: colors.successBg },
  estadoReservaPillError: { backgroundColor: c.dangerBg },
  estadoReservaPillCancelado: { backgroundColor: c.line },
  estadoReservaTexto: { color: c.amberText, fontSize: 11, fontWeight: '700' },
  estadoReservaTextoOk: { color: c.ok },
  estadoReservaTextoError: { color: c.danger },
  estadoReservaTextoCancelado: { color: c.muted },
  chipsReserva: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  cantidadAsientosReserva: { minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, borderRadius: 999, backgroundColor: c.softSurface },
  cantidadAsientosReservaTexto: { color: c.muted, fontSize: 11, lineHeight: 14, fontWeight: '700' },
  accionVerDetalle: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center', borderRadius: 999, backgroundColor: c.brandSoft },
  salidaReserva: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 9, paddingBottom: 7 },
  datosSalidaReserva: { flex: 1, minWidth: 0 },
  resumenEstadoReserva: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 9, paddingVertical: 7, marginTop: 2, marginBottom: 2, borderRadius: 13, borderWidth: StyleSheet.hairlineWidth, borderColor: c.line, backgroundColor: c.softSurface },
  resumenEstadoReservaOk: { backgroundColor: colors.successBg },
  resumenEstadoReservaError: { backgroundColor: c.dangerBg },
  resumenEstadoReservaCancelada: { backgroundColor: c.line },
  resumenEstadoIcono: { width: 24, height: 24, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: c.softSurface },
  resumenEstadoIconoOk: { backgroundColor: colors.successBg },
  resumenEstadoIconoError: { backgroundColor: c.dangerBg },
  resumenEstadoIconoCancelada: { backgroundColor: c.line },
  resumenEstadoTextos: { flex: 1, minWidth: 0, justifyContent: 'center' },
  resumenEstadoLinea: { color: c.ink, fontSize: 11, lineHeight: 14 },
   resumenEstadoTitulo: { color: c.ink, fontWeight: '700' },
  resumenEstadoDetalle: { color: c.muted, fontSize: 11, lineHeight: 15 },
  horaReserva: { color: c.ink, fontSize: 18, lineHeight: 22, fontWeight: '700', fontVariant: ['tabular-nums'] },
  fechaRelativaReserva: { color: c.brand, fontSize: 11, fontWeight: '800' },
  rutaReserva: { color: c.ink, fontSize: 13, lineHeight: 18, fontWeight: '700', marginTop: 2 },
  flechaRuta: { color: c.brand },
  divisorReserva: { borderTopWidth: 1, borderColor: c.line, marginTop: 6, marginBottom: 6 },
  conductorAccionesReserva: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6, paddingTop: 6, borderTopWidth: 1, borderTopColor: c.line },
  datoNoDisponible: { color: c.muted, fontSize: 12, lineHeight: 16, marginTop: 8 },
});
