// Archivo: mobile/src/modules/reservas/presentation/components/TarjetaSolicitudesViaje.tsx
import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Pressable, Text, View, StyleSheet, useWindowDimensions } from 'react-native';
import {
  dimensions,
  fontSize,
  radius,
  shadow,
  spacing,
} from '../../../../core/theme/design-system';
import type { ViajeDto } from '../../../viajes';
import type { SolicitudDto } from '../../data/dto/ReservasDtos';
import { PanelSuperficie } from '../../../../presentation/components/PanelSuperficie';
import { Avatar } from '../../../../presentation/components/Avatar';
import { BotonAccion } from '../../../../presentation/components/BotonAccion';
import { Icono } from '../../../../presentation/components/Icono';
import { localidadVisible } from '../../../../core/utils/localidad';
import { calcularResumenCapacidadAsientos } from '../../../../presentation/utils/MisViajes.utils';
import { useTema } from '../../../../presentation/context/TemaContext';
import { obtenerColoresSolicitudes } from '../../../../core/theme/design-system';

export interface PasajeroConfirmadoVista {
  clave: string;
  nombre: string;
  foto?: string;
}

interface Props {
  viaje: ViajeDto;
  solicitudes: SolicitudDto[];
  pasajerosConfirmados?: PasajeroConfirmadoVista[];
  expandida: boolean;
  procesandoIds: ReadonlySet<string>;
  tipoLista?: 'pendientes' | 'rechazadas';
  mostrarConfirmados?: boolean;
  mostrarSoloHora?: boolean;
  onAlternarExpandida: () => void;
  onAbrirConfirmados?: () => void;
  onAbrirSolicitud: (solicitud: SolicitudDto) => void;
  onAceptar?: (solicitud: SolicitudDto) => void;
  onRechazar?: (solicitud: SolicitudDto) => void;
}

function fechaSalidaCorta(valor: string, soloHora: boolean, compacta: boolean): string {
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return 'Fecha no disponible';
  const hora = fecha.toLocaleTimeString('es-AR', {
    hour: '2-digit', minute: '2-digit', hour12: false,
  });
  if (soloHora) return hora;
  const opciones: Intl.DateTimeFormatOptions = compacta
    ? { day: 'numeric', month: 'short' }
    : { weekday: 'short', day: 'numeric', month: 'short' };
  const dia = fecha.toLocaleDateString('es-AR', opciones).replace(',', '').replace(/\./g, '');
  return `${dia} · ${hora}`;
}

function fechaRecibida(valor: string): string {
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return 'fecha no disponible';
  return fecha.toLocaleDateString('es-AR', {
    weekday: 'short', day: 'numeric', month: 'short',
  }).replace(',', '').replace(/\./g, '');
}

export function TarjetaSolicitudesViaje({
  viaje,
  solicitudes,
  pasajerosConfirmados = [],
  expandida,
  procesandoIds,
  tipoLista = 'pendientes',
  mostrarConfirmados = true,
  onAlternarExpandida,
  onAbrirConfirmados,
  onAbrirSolicitud,
  onAceptar,
  onRechazar,
  mostrarSoloHora = false,
}: Props) {
  const { width: anchoPantalla, fontScale } = useWindowDimensions();
  const ocultarPin = anchoPantalla < 360;
  const rotacion = useRef(new Animated.Value(expandida ? 1 : 0)).current;
  const resumen = calcularResumenCapacidadAsientos(viaje);
  const total = resumen.total;
  const ocupados = Math.max(0, Math.min(total, total - resumen.disponibles));
  const porcentajeOcupado = total > 0 ? Math.round((ocupados / total) * 100) : 0;
  const cantidadSolicitudes = solicitudes.length;
  const esRechazadas = tipoLista === 'rechazadas';
  const { oscuro } = useTema();
  const paleta = obtenerColoresSolicitudes(oscuro);
  const styles = useMemo(() => crearEstilosTarjetaSolicitudes(paleta), [paleta]);
  const tienePendientes = cantidadSolicitudes > 0 && !esRechazadas;
  const ruta = `${localidadVisible(viaje.origen)} → ${localidadVisible(viaje.destino)}`;
  const fecha = fechaSalidaCorta(
    viaje.fecha_salida || viaje.fecha_salida_local || '',
    mostrarSoloHora,
    anchoPantalla < 360 || fontScale > 1.15,
  );

  useEffect(() => {
    Animated.timing(rotacion, {
      toValue: expandida ? 1 : 0,
      duration: 250,
      useNativeDriver: true,
    }).start();
  }, [expandida, rotacion]);

  return (
    <PanelSuperficie variante="normal" recortarContenido style={[styles.tarjeta, { borderColor: tienePendientes ? paleta.travelPendingBorder : paleta.travelIdleBorder }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${ruta}. ${fecha}. ${cantidadSolicitudes} ${esRechazadas ? 'rechazadas' : 'pendientes'}. ${ocupados} de ${total} asientos ocupados.`}
        accessibilityHint="Tocá para desplegar o plegar las solicitudes de este viaje."
        accessibilityState={{ expanded: expandida }}
        onPress={onAlternarExpandida}
        style={({ pressed }) => [styles.cabecera, { backgroundColor: tienePendientes ? paleta.travelPendingBackground : paleta.travelIdleBackground }, pressed && styles.presionada]}
      >
        {!ocultarPin ? (
          <View style={styles.iconoRuta}>
            <Icono nombre="map-pin" tamano={18} color={paleta.accent} />
          </View>
        ) : null}

        <View style={styles.textosRuta}>
          <Text style={styles.ruta}>{ruta}</Text>
          <Text style={styles.fecha} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82}>{fecha}</Text>
        </View>

        <View style={styles.columnaDerecha}>
          <View style={[
            styles.etiquetaCantidad,
            cantidadSolicitudes === 0 && styles.etiquetaSinPendientes,
            esRechazadas && styles.etiquetaRechazadas,
          ]}>
            <Text style={[
              styles.etiquetaCantidadTexto,
              cantidadSolicitudes === 0 && styles.etiquetaSinPendientesTexto,
              esRechazadas && styles.etiquetaRechazadasTexto,
            ]} numberOfLines={1} adjustsFontSizeToFit>
              {esRechazadas
                ? `${cantidadSolicitudes} ${cantidadSolicitudes === 1 ? 'rechazada' : 'rechazadas'}`
                : cantidadSolicitudes === 0
                  ? 'Sin pendientes'
                  : `${cantidadSolicitudes} ${cantidadSolicitudes === 1 ? 'pendiente' : 'pendientes'}`}
            </Text>
          </View>
          <View
            style={styles.bloqueAsientos}
            accessible
            accessibilityRole="text"
            accessibilityLabel={`${ocupados} de ${total} asientos ocupados`}
          >
            <View style={styles.filaAsientos}>
              <Icono nombre="users" tamano={16} color={paleta.textSecondary} />
              <Text style={styles.numeroAsientos}>{ocupados}/{total}</Text>
            </View>
            {total > 0 && total <= 8 ? (
              <View style={styles.segmentos}>
                {Array.from({ length: total }, (_, indice) => (
                  <View
                    key={indice}
                    style={[styles.segmento, indice < ocupados ? styles.segmentoOcupado : styles.segmentoLibre]}
                  />
                ))}
              </View>
            ) : (
              <View style={styles.barraFondo}>
                <View style={[styles.barraOcupada, { width: `${porcentajeOcupado}%` }]} />
              </View>
            )}
          </View>
        </View>

        <View style={styles.columnaFlecha}>
          <Animated.View style={{ transform: [{ rotate: rotacion.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] }) }] }}>
            <Icono nombre="chevron-down" tamano={22} color={paleta.accent} />
          </Animated.View>
        </View>
      </Pressable>

      {expandida ? (
        <View style={styles.cuerpo}>
          {mostrarConfirmados ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Pasajeros confirmados, ${pasajerosConfirmados.length}. Abrir confirmados de este viaje.`}
              accessibilityHint="Muestra los pasajeros que ya tienen su reserva confirmada."
              onPress={onAbrirConfirmados}
              style={({ pressed }) => [styles.filaConfirmados, pressed && styles.presionada]}
            >
              <Text style={styles.textoConfirmados} numberOfLines={1}>
                Pasajeros confirmados · {pasajerosConfirmados.length}
              </Text>
              <View style={styles.avataresConfirmados}>
                {pasajerosConfirmados.slice(0, 3).map((pasajero, indice) => (
                  <View key={pasajero.clave} style={[styles.avatarSuperpuesto, indice > 0 && styles.avatarSuperpuestoSiguiente]}>
                    <Avatar
                      nombre={pasajero.nombre}
                      foto={pasajero.foto}
                      tamano={24}
                      fondoRespaldo={paleta.avatarBackground}
                      colorInicial={paleta.avatarText}
                    />
                  </View>
                ))}
              </View>
              <Icono nombre="chevron-right" tamano={18} color={paleta.accentDark} />
            </Pressable>
          ) : null}

          {solicitudes.map((solicitud, indice) => {
            const nombre = solicitud.pasajero_nombre?.trim() || 'Pasajero';
            const procesando = procesandoIds.has(solicitud.id);
            const tienePropuesta = solicitud.propuesta_cantidad_asientos != null;
            return (
              <View key={solicitud.id} style={[styles.solicitud, indice > 0 && styles.solicitudSeparada]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${nombre}. ${solicitud.cantidad_asientos} ${solicitud.cantidad_asientos === 1 ? 'asiento' : 'asientos'}. Recibida ${fechaRecibida(solicitud.creado)}. ${esRechazadas ? 'Rechazada' : 'Pendiente'}. Abrir detalle.`}
                  accessibilityHint="Abre el detalle de esta solicitud."
                  onPress={() => onAbrirSolicitud(solicitud)}
                  style={({ pressed }) => [styles.filaSolicitud, pressed && styles.presionada]}
                >
                  <Avatar
                    nombre={nombre}
                    foto={solicitud.pasajero_foto || undefined}
                    tamano={44}
                    fondoRespaldo={paleta.avatarBackground}
                    colorInicial={paleta.avatarText}
                  />
                  <View style={styles.datosSolicitud}>
                    <Text style={styles.nombrePasajero} numberOfLines={2}>{nombre}</Text>
                    <Text style={styles.detalleSolicitud} numberOfLines={2}>
                      {solicitud.cantidad_asientos} {solicitud.cantidad_asientos === 1 ? 'asiento' : 'asientos'}
                      {' · Recibida '}{fechaRecibida(solicitud.creado)}
                    </Text>
                  </View>
                  <View style={[styles.pildoraEstado, esRechazadas && styles.pildoraRechazada]}>
                    <Text style={[styles.pildoraEstadoTexto, esRechazadas && styles.pildoraRechazadaTexto]}>
                      {esRechazadas ? 'Rechazada' : 'Pendiente'}
                    </Text>
                    <Icono nombre="chevron-right" tamano={14} color={esRechazadas ? paleta.rejectText : paleta.accentDark} />
                  </View>
                </Pressable>

                {!esRechazadas && tienePropuesta ? (
                  <Text style={styles.textoPropuesta}>
                    Propuesta de {solicitud.propuesta_cantidad_asientos}{' '}
                    {solicitud.propuesta_cantidad_asientos === 1 ? 'asiento' : 'asientos'} enviada. Esperando confirmación.
                  </Text>
                ) : null}

                {!esRechazadas && !tienePropuesta ? (
                  <View style={styles.filaAcciones}>
                    <BotonAccion
                      label="Rechazar"
                      variante="secundario"
                      compacto
                      disabled={procesando}
                      onPress={() => onRechazar?.(solicitud)}
                      style={styles.botonRechazar}
                      labelStyle={styles.botonRechazarTexto}
                    />
                    <BotonAccion
                      label="Aceptar"
                      variante="principal"
                      compacto
                      disabled={procesando}
                      cargando={procesando}
                      onPress={() => onAceptar?.(solicitud)}
                      style={styles.botonAceptar}
                      labelStyle={styles.botonAceptarTexto}
                    />
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      ) : null}
    </PanelSuperficie>
  );
}

function crearEstilosTarjetaSolicitudes(paleta: ReturnType<typeof obtenerColoresSolicitudes>) {
  return StyleSheet.create({
  tarjeta: {
    padding: 0,
    borderWidth: 1.5,
    borderColor: paleta.travelIdleBorder,
    borderRadius: radius.lg,
    backgroundColor: paleta.surface,
    shadowColor: paleta.shadowColor,
    shadowOpacity: paleta.shadowOpacity,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  cabecera: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    backgroundColor: paleta.travelIdleBackground,
  },
  iconoRuta: {
    width: 36,
    height: 36,
    flexShrink: 0,
    borderRadius: radius.md,
    backgroundColor: paleta.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textosRuta: { flex: 1, minWidth: 0, gap: 1 },
  ruta: { color: paleta.textPrimary, fontSize: fontSize.md, lineHeight: 20, fontWeight: '800', flexShrink: 1 },
  fecha: { color: paleta.textSecondary, fontSize: fontSize.sm, lineHeight: 18, flexShrink: 0 },
  columnaDerecha: { width: 104, flexShrink: 0, gap: spacing.xs },
  columnaFlecha: { width: 22, flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
  etiquetaCantidad: {
    minHeight: 24,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: paleta.pendingChipBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  etiquetaCantidadTexto: { color: paleta.pendingChipText, fontSize: fontSize.xs, lineHeight: 16, fontWeight: '800' },
  etiquetaSinPendientes: { backgroundColor: paleta.idleChipBackground },
  etiquetaSinPendientesTexto: { color: paleta.idleChipText },
  etiquetaRechazadas: { backgroundColor: paleta.rejectBackground },
  etiquetaRechazadasTexto: { color: paleta.rejectText },
  bloqueAsientos: { backgroundColor: paleta.surface, borderRadius: radius.md, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, gap: spacing.xs },
  filaAsientos: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  numeroAsientos: { color: paleta.textPrimary, fontSize: fontSize.md, lineHeight: 19, fontWeight: '800', fontVariant: ['tabular-nums'] },
  segmentos: { flexDirection: 'row', gap: 3 },
  segmento: { flex: 1, height: 6, borderRadius: radius.pill },
  segmentoOcupado: { backgroundColor: paleta.seatsOccupied },
  segmentoLibre: { backgroundColor: paleta.seatsAvailable },
  barraFondo: { height: 6, borderRadius: radius.pill, overflow: 'hidden', backgroundColor: paleta.seatsAvailable },
  barraOcupada: { height: '100%', borderRadius: radius.pill, backgroundColor: paleta.seatsOccupied },
  cuerpo: { backgroundColor: paleta.surface },
  filaConfirmados: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: paleta.divider,
  },
  textoConfirmados: { flex: 1, minWidth: 0, color: paleta.accentDark, fontSize: fontSize.sm, fontWeight: '800' },
  avataresConfirmados: { flexDirection: 'row', alignItems: 'center' },
  avatarSuperpuesto: { borderWidth: 2, borderColor: paleta.surface, borderRadius: radius.pill },
  avatarSuperpuestoSiguiente: { marginLeft: -8 },
  solicitud: { paddingHorizontal: spacing.md, paddingVertical: spacing.md, gap: spacing.sm },
  solicitudSeparada: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: paleta.divider },
  filaSolicitud: { minHeight: dimensions.touchTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  datosSolicitud: { flex: 1, minWidth: 0, gap: 2 },
  nombrePasajero: { color: paleta.textPrimary, fontSize: fontSize.md, lineHeight: 20, fontWeight: '800' },
  detalleSolicitud: { color: paleta.textSecondary, fontSize: fontSize.sm, lineHeight: 18 },
  pildoraEstado: {
    minHeight: dimensions.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingLeft: spacing.sm,
    paddingRight: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: paleta.travelPendingBackground,
  },
  pildoraEstadoTexto: { color: paleta.accentDark, fontSize: fontSize.xs, fontWeight: '800' },
  pildoraRechazada: { backgroundColor: paleta.rejectBackground },
  pildoraRechazadaTexto: { color: paleta.rejectText },
  filaAcciones: { flexDirection: 'row', gap: spacing.sm },
  botonRechazar: { flex: 1, minHeight: dimensions.touchTarget, borderRadius: radius.md, backgroundColor: paleta.rejectBackground },
  botonRechazarTexto: { color: paleta.rejectText, fontSize: fontSize.md, fontWeight: '800' },
  botonAceptar: { flex: 1, minHeight: dimensions.touchTarget, borderRadius: radius.md, backgroundColor: paleta.acceptBackground },
  botonAceptarTexto: { color: paleta.acceptText, fontSize: fontSize.md, fontWeight: '800' },
  textoPropuesta: { color: paleta.textSecondary, fontSize: fontSize.sm, lineHeight: 19 },
  presionada: { opacity: 0.84 },
  });
}
