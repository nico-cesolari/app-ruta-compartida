// Archivo: mobile/src/modules/reservas/presentation/components/SolicitudRecibidaCard.tsx
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { colors, reservationColors as coloresReserva } from '../../../../core/theme/design-system';
import type { SolicitudDto } from '../../data/dto/ReservasDtos';

const ETIQUETAS_MOTIVO: Record<NonNullable<SolicitudDto['motivo_viaje']>, string> = {
  trabajo: 'Trabajo',
  deporte: 'Deporte',
  conciertos: 'Concierto',
  estudiantes: 'Estudiante',
  visitas: 'Visita',
  vacaciones: 'Vacaciones',
  medico: 'Médico',
  otro: 'Otro',
};
import type { LayoutAsientoDto } from '../../../viajes';
import { prepararDetalleSolicitudRecibida } from '../utils/PrepararDetalleSolicitudRecibida';
import { EditorPuntoEncuentroSolicitud } from './EditorPuntoEncuentroSolicitud';
import { formatearFechaHoraReserva } from '../../application/FormatearFechaHoraReserva';
import { localidadVisible, resumenViajeVisible } from '../../../../core/utils/localidad';
import { Avatar } from '../../../../presentation/components/Avatar';
import { Icono } from '../../../../presentation/components/Icono';
import { styles } from '../styles/Reservas.styles';

export type SolicitudRecibidaConResumen = SolicitudDto & { viajeResumen: string };

interface Props {
  solicitud: SolicitudRecibidaConResumen;
  seleccionada: boolean;
  onAbrirPerfilPublico?: (usuarioId: string) => void;
  onCompartirPdf: () => void;
  onAbrirChatDeViaje?: (viajeId: string, nombreContacto?: string) => void;
  onCambiarSeleccion: () => void;
  puntoEdicion: string;
  onCambiarPuntoEncuentro: (valor: string) => void;
  puntoGuardando: boolean;
  onGuardarPuntoEncuentro: () => void;
  layoutAsientos?: readonly LayoutAsientoDto[] | null;
}

/** Tarjeta de una solicitud recibida; presenta estado, pasajero, acompañantes y coordinación. */
export const SolicitudRecibidaCard = React.memo(function SolicitudRecibidaCard({
  solicitud: s,
  seleccionada,
  onAbrirPerfilPublico,
  onCompartirPdf,
  onAbrirChatDeViaje,
  onCambiarSeleccion,
  puntoEdicion,
  onCambiarPuntoEncuentro,
  puntoGuardando,
  onGuardarPuntoEncuentro,
  layoutAsientos,
}: Props) {
  const [detalleExpandido, setDetalleExpandido] = React.useState(false);
  if (!s || typeof s !== 'object' || typeof s.estado !== 'string') return null;
  const puedeDecidir = s.estado === 'pendiente';
  const detalleSolicitud = prepararDetalleSolicitudRecibida(s, layoutAsientos);
  const motivoVisible = s.motivo_viaje
    ? `${ETIQUETAS_MOTIVO[s.motivo_viaje]}${s.motivo_viaje === 'otro' && s.detalle_motivo_viaje?.trim() ? ': ' + s.detalle_motivo_viaje.trim() : ''}`
    : null;
  const fechaSalidaViaje = formatearFechaHoraReserva(s.fecha_salida);
  const partesRuta = resumenViajeVisible(s.viajeResumen).split('→').map(parte => localidadVisible(parte));
  const origenVisible = partesRuta[0] || 'Origen no disponible';
  const destinoVisible = partesRuta[1] || ''; 
  const etiquetasDetalle = [
    motivoVisible,
    s.pasajeros?.length
      ? `${s.pasajeros.length} ${s.pasajeros.length === 1 ? 'pasajero' : 'pasajeros'}`
      : null,
    detalleSolicitud.asientos.length
      ? `Asientos ${detalleSolicitud.asientos.join(', ')}`
      : null,
    detalleSolicitud.pagos.length
      ? Array.from(new Set(detalleSolicitud.pagos.map(pago => pago.metodo))).join(' / ')
      : null,
    s.viaja_con_mascota ? 'Mascota' : null,
    s.viaja_con_bebe ? 'Bebé' : null,
  ].filter((etiqueta): etiqueta is string => Boolean(etiqueta));
  const resumenDetalle = etiquetasDetalle.length > 0
    ? etiquetasDetalle.join(' · ')
    : 'Pasajeros, condiciones y comprobante';
  const etiquetaEstadoSolicitud = s.estado === 'pendiente'
    ? 'Pendiente'
    : s.estado === 'aceptada'
      ? 'Confirmada'
      : s.estado === 'rechazada'
        ? 'Rechazada'
        : 'Cancelada';
  const iconoEstadoSolicitud = s.estado === 'pendiente'
    ? 'clock'
    : s.estado === 'aceptada'
      ? 'check-circle'
      : s.estado === 'rechazada'
        ? 'x-circle'
        : 'slash';
  const colorEstadoSolicitud = s.estado === 'pendiente'
    ? coloresReserva.amberText
    : s.estado === 'aceptada'
      ? coloresReserva.ok
      : coloresReserva.muted;

  return (
    <View style={[
      styles.tarjetaSolicitud,
      s.estado === 'pendiente' && styles.tarjetaSolicitudPendiente,
      s.estado === 'aceptada' && styles.tarjetaSolicitudConfirmada,
      s.estado === 'rechazada' && styles.tarjetaSolicitudRechazada,
      s.estado === 'cancelada' && styles.tarjetaSolicitudCancelada,
      seleccionada && styles.tarjetaSolicitudSeleccionada,
    ]}>
      <View style={styles.tarjetaSolicitudContenido}>
        <View style={styles.cabeceraSolicitud}>
          <View style={[
            styles.estadoSolicitudPill,
            s.estado === 'pendiente' && styles.estadoSolicitudPillPendiente,
            s.estado === 'aceptada' && styles.estadoSolicitudPillConfirmada,
            s.estado === 'rechazada' && styles.estadoSolicitudPillRechazada,
            s.estado === 'cancelada' && styles.estadoSolicitudPillCancelada,
          ]}>
            <Icono nombre={iconoEstadoSolicitud} tamano={14} color={colorEstadoSolicitud} />
            <Text style={[styles.estadoSolicitudTexto, { color: colorEstadoSolicitud }]}>{etiquetaEstadoSolicitud}</Text>
          </View>
          {puedeDecidir ? (
            <View style={styles.requiereRespuestaBadge}>
              <Icono nombre="alert-circle" tamano={13} color={coloresReserva.amberText} />
              <Text style={styles.requiereRespuesta}>Requiere tu respuesta</Text>
            </View>
          ) : null}
        </View>
        <View style={styles.rutaSolicitudContenedor} accessibilityLabel={`Recorrido: ${origenVisible}${destinoVisible ? ' a ' + destinoVisible : ''}`}>
          <View style={styles.rutaSolicitudMarcadores} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <View style={styles.rutaSolicitudMarcadorOrigen} />
            <View style={styles.rutaSolicitudConector} />
            <View style={styles.rutaSolicitudMarcadorDestino} />
          </View>
          <View style={styles.rutaSolicitudDatos}>
            <View style={styles.rutaSolicitudLocalidad}>
              <Text style={styles.rutaSolicitudEtiqueta}>ORIGEN</Text>
              <Text style={styles.rutaSolicitud} numberOfLines={2}>{origenVisible}</Text>
            </View>
            {destinoVisible ? (
              <View style={styles.rutaSolicitudLocalidad}>
                <Text style={styles.rutaSolicitudEtiqueta}>DESTINO</Text>
                <Text style={styles.rutaSolicitud} numberOfLines={2}>{destinoVisible}</Text>
              </View>
            ) : null}
          </View>
        </View>
        {fechaSalidaViaje ? (
          <View style={styles.fechaSalidaSolicitud}>
            <Icono nombre="calendar" tamano={15} color={colors.primaryDark} />
            <Text style={styles.fechaSalidaSolicitudTexto}>Salida {fechaSalidaViaje}</Text>
          </View>
        ) : null}
        {onAbrirPerfilPublico && s.pasajero_id ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={'Ver perfil de ' + (s.pasajero_nombre || 'Pasajero')}
            accessibilityHint="Abre el perfil público del pasajero."
            onPress={() => onAbrirPerfilPublico(s.pasajero_id!)}
            style={({ pressed }) => [
              styles.pasajeroSolicitudFila,
              pressed && styles.solicitudSeleccionPresionada,
            ]}
          >
            <View style={styles.pasajeroSolicitudAvatar}>
              <Avatar nombre={s.pasajero_nombre || 'Pasajero'} foto={s.pasajero_foto || undefined} tamano={36} />
            </View>
            <View style={styles.pasajeroSolicitudDatos}>
              <Text style={styles.pasajeroSolicitudNombre}>{s.pasajero_nombre || 'Pasajero'}</Text>
              <View style={styles.pasajeroSolicitudMeta}>
                <View style={styles.pasajeroSolicitudMetaAsientos}>
                  <Icono nombre="users" tamano={12} color={colors.primaryDark} />
                  <Text style={styles.pasajeroSolicitudMetaAsientosTexto}>
                    {s.cantidad_asientos} {s.cantidad_asientos === 1 ? 'asiento' : 'asientos'}
                  </Text>
                </View>
                <Text style={styles.pasajeroSolicitudMetaFecha}>
                  Recibida {formatearFechaHoraReserva(s.creado)}
                </Text>
              </View>
            </View>
          </Pressable>
        ) : (
          <View style={styles.pasajeroSolicitudFila}>
            <View style={styles.pasajeroSolicitudAvatar}>
              <Avatar nombre={s.pasajero_nombre || 'Pasajero'} foto={s.pasajero_foto || undefined} tamano={36} />
            </View>
            <View style={styles.pasajeroSolicitudDatos}>
              <Text style={styles.pasajeroSolicitudNombre}>{s.pasajero_nombre || 'Pasajero'}</Text>
              <View style={styles.pasajeroSolicitudMeta}>
                <View style={styles.pasajeroSolicitudMetaAsientos}>
                  <Icono nombre="users" tamano={12} color={colors.primaryDark} />
                  <Text style={styles.pasajeroSolicitudMetaAsientosTexto}>
                    {s.cantidad_asientos} {s.cantidad_asientos === 1 ? 'asiento' : 'asientos'}
                  </Text>
                </View>
                <Text style={styles.pasajeroSolicitudMetaFecha}>
                  Recibida {formatearFechaHoraReserva(s.creado)}
                </Text>
              </View>
            </View>
          </View>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${detalleExpandido ? 'Ocultar' : 'Ver'} detalles de la reserva de ${s.pasajero_nombre || 'Pasajero'}`}
          accessibilityState={{ expanded: detalleExpandido }}
          accessibilityHint={detalleExpandido
            ? 'Oculta los asientos, medios de pago y datos de acompañantes.'
            : 'Muestra los asientos, medios de pago y datos de acompañantes.'}
          hitSlop={5}
          onPress={() => setDetalleExpandido(actual => !actual)}
          style={({ pressed }) => [
            styles.detalleSolicitudBoton,
            detalleExpandido && styles.detalleSolicitudBotonActivo,
            pressed && styles.solicitudSeleccionPresionada,
          ]}
        >
          <View style={styles.detalleSolicitudBotonTextos}>
            <Text style={styles.detalleSolicitudBotonTexto}>
              {detalleExpandido ? 'Ocultar detalles' : 'Ver detalles de la reserva'}
            </Text>
            <Text style={styles.detalleSolicitudResumen}>{resumenDetalle}</Text>
          </View>
          <Icono nombre={detalleExpandido ? 'chevron-up' : 'chevron-down'} tamano={18} color={colors.primaryDark} />
        </Pressable>
        {detalleExpandido ? (
          <View style={styles.detalleSolicitud} accessibilityLiveRegion="polite">
            {motivoVisible ? (
              <View style={styles.detalleSolicitudSeccion}>
                <Text style={styles.detalleSolicitudTitulo}>Motivo del viaje</Text>
                <Text style={styles.detalleSolicitudItem}>{motivoVisible}</Text>
              </View>
            ) : null}
            {detalleSolicitud.asientos.length ? (
              <View style={styles.detalleSolicitudSeccion}>
                <Text style={styles.detalleSolicitudTitulo}>Asientos reservados</Text>
                <View style={styles.asientosDetalleFila}>
                  {detalleSolicitud.asientos.map(numero => (
                    <View key={numero} style={styles.asientoDetalleChip}>
                      <Text style={styles.asientoDetalleTexto}>{numero}</Text>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
            {detalleSolicitud.pagos.length ? (
              <View style={styles.detalleSolicitudSeccion}>
                <Text style={styles.detalleSolicitudTitulo}>Medios de pago</Text>
                {detalleSolicitud.pagos.map((pago, indice) => (
                  <View key={`${pago.pasajero}-${indice}`} style={styles.pagoDetalleFila}>
                    <Text style={styles.pagoDetallePasajero}>{pago.pasajero}</Text>
                    <Text style={styles.pagoDetalleMetodo}>{pago.metodo}</Text>
                  </View>
                ))}
              </View>
            ) : null}
            {s.pasajeros?.length ? (
              <View style={styles.detalleSolicitudSeccion}>
                <Text style={styles.detalleSolicitudTitulo}>Pasajeros declarados</Text>
                {s.pasajeros.map((pasajero, indice) => (
                  <Text key={pasajero.usuario_id || `${pasajero.nombre}-${pasajero.apellido}-${indice}`} style={styles.detalleSolicitudItem}>
                    {indice + 1}. {pasajero.nombre_completo || [pasajero.nombre, pasajero.apellido].filter(Boolean).join(' ')}
                  </Text>
                ))}
              </View>
            ) : null}
            {s.viaja_con_mascota || s.viaja_con_bebe ? (
              <View style={styles.detalleSolicitudAcompanantes}>
                <Text style={styles.detalleSolicitudTitulo}>Acompañantes declarados</Text>
                {s.viaja_con_mascota ? (
                  <Text style={styles.detalleSolicitudItem}>
                    {s.cantidad_mascotas ?? 1} {s.cantidad_mascotas === 1 ? 'mascota' : 'mascotas'}{s.detalle_mascotas?.trim() ? ': ' + s.detalle_mascotas.trim() : ''}
                  </Text>
                ) : null}
                {s.viaja_con_bebe ? (
                  <Text style={styles.detalleSolicitudItem}>
                    {s.cantidad_bebes ?? 1} {s.cantidad_bebes === 1 ? 'bebé' : 'bebés'}{s.detalle_bebes?.trim() ? ': ' + s.detalle_bebes.trim() : ''}{s.confirmo_condiciones_bebe ? ' · Coordinación de sillita confirmada' : ''}
                  </Text>
                ) : null}
              </View>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Compartir detalle de la solicitud como PDF"
              accessibilityHint="Genera y comparte un comprobante con la información de esta solicitud."
              hitSlop={5}
              onPress={onCompartirPdf}
              style={({ pressed }) => [styles.compartirPdfBoton, pressed && styles.solicitudSeleccionPresionada]}
            >
              <Icono nombre="file-text" tamano={16} color={colors.primaryDark} />
              <Text style={styles.compartirPdfTexto}>Compartir comprobante PDF</Text>
            </Pressable>
          </View>
        ) : null}
        {puedeDecidir ? (
          <Pressable
            onPress={onCambiarSeleccion}
            accessibilityRole="checkbox"
            accessibilityLabel={`Seleccionar solicitud de ${s.pasajero_nombre || 'Pasajero'} para responderla`}
            accessibilityState={{ checked: seleccionada }}
            hitSlop={5}
            accessibilityHint="Agrega o quita esta solicitud de la selección para responder varias juntas."
            style={({ pressed }) => [
              styles.selectorSolicitud,
              seleccionada && styles.selectorSolicitudActivo,
              pressed && styles.solicitudSeleccionPresionada,
            ]}
          >
            <Icono nombre={seleccionada ? 'check-square' : 'square'} tamano={18} color={seleccionada ? colors.primaryDark : colors.textMuted} />
            <Text style={[styles.selectorSolicitudTexto, seleccionada && styles.selectorSolicitudTextoActivo]}>
              {seleccionada ? 'Seleccionada para responder' : 'Seleccionar para responder'}
            </Text>
          </Pressable>
        ) : null}
        {s.estado === 'aceptada' ? (
          <EditorPuntoEncuentroSolicitud
            pasajeroNombre={s.pasajero_nombre || 'el pasajero'}
            valor={puntoEdicion}
            valorGuardado={s.punto_encuentro}
            actualizado={s.punto_encuentro_actualizado}
            guardando={puntoGuardando}
            avisoCercaniaDisponible={s.aviso_cercania_disponible === true}
            onCambiar={onCambiarPuntoEncuentro}
            onGuardar={onGuardarPuntoEncuentro}
          />
        ) : null}
        {s.estado === 'aceptada' && onAbrirChatDeViaje ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={'Abrir chat con ' + (s.pasajero_nombre || 'el pasajero')}
            accessibilityHint="Abre la conversación de este viaje para coordinar los detalles de la reserva."
            onPress={() => onAbrirChatDeViaje(s.viaje_id, s.pasajero_nombre || undefined)}
            style={({ pressed }) => [styles.solicitudChatBoton, pressed && styles.solicitudSeleccionPresionada]}
          >
            <View style={styles.solicitudChatContenido}>
              <View style={styles.solicitudChatIcono}>
                <Icono nombre="message-circle" tamano={17} color={colors.primaryDark} />
              </View>
              <Text style={styles.solicitudChatTexto}>Abrir chat con {s.pasajero_nombre || 'el pasajero'}</Text>
            </View>
            <Icono nombre="chevron-right" tamano={17} color={colors.primaryDark} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
});
