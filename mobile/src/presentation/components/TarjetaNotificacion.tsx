// Archivo: mobile/src/presentation/components/TarjetaNotificacion.tsx
/** Resume una notificación y sus acciones disponibles. */
// Tarjeta con estados leído/no leído, gesto horizontal y acceso alternativo para eliminar.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Animated, Easing, PanResponder, Pressable, StyleSheet, Text, View,
  type GestureResponderEvent, type LayoutChangeEvent, type NativeSyntheticEvent,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import type { NotificacionDto } from '../../modules/viajes';
import { presentarNotificacion } from '../utils/PresentarNotificacion';
import { Icono, type NombreIcono } from './Icono';
import { colors } from '../../core/theme/theme';
import { formatearFechaHoraRuta } from '../../core/utils/formato';

const COLOR_TEXTO = colors.ink;
const COLOR_TEXTO_LEIDO = colors.primaryDark;
const ANCHO_ACCION_ELIMINAR = 116;

interface PaletaNotificacion { acento: string; fondo: string; }
interface TipoVisualNotificacion { icono: NombreIcono; etiqueta: string; }

function tipoVisualNotificacion(notificacion: NotificacionDto): TipoVisualNotificacion {
  const tipo = notificacion.tipo.toLocaleLowerCase('es-AR');
  if (tipo === 'reserva_cancelada') return { icono: 'calendar', etiqueta: 'Reserva cancelada' };
  if (tipo === 'nueva_solicitud') return { icono: 'calendar', etiqueta: 'Nueva solicitud' };
  if (notificacion.referencia_tipo === 'mensaje' || notificacion.referencia_tipo === 'amigo_mensaje') {
    return { icono: 'message-circle', etiqueta: 'Mensaje' };
  }
  if (notificacion.referencia_tipo === 'viaje_seguimiento') return { icono: 'map-pin', etiqueta: 'Seguimiento de viaje' };
  if (notificacion.referencia_tipo === 'solicitud_viaje') return { icono: 'users', etiqueta: 'Pedido de viaje' };
  if (notificacion.referencia_tipo === 'paquete' || /paquete|sena|reintegro|pago/.test(tipo)) {
    return { icono: 'credit-card', etiqueta: 'Pagos y paquetes' };
  }
  if (notificacion.referencia_tipo === 'solicitud' || tipo.startsWith('reserva')) {
    return { icono: 'calendar', etiqueta: 'Reserva' };
  }
  return { icono: 'bell', etiqueta: 'Novedad' };
}

/** Distingue categorías con naranja, ámbar y verde suave; reserva el rojo fuera de esta bandeja. */
function paletaNotificacion(notificacion: NotificacionDto): PaletaNotificacion {
  if (notificacion.tipo === 'reserva_cancelada') return { acento: colors.warning, fondo: colors.warningBg };
  if (notificacion.tipo === 'nueva_solicitud') return { acento: colors.primaryAction, fondo: colors.primarySoftSurface };
  if (notificacion.referencia_tipo === 'mensaje' || notificacion.referencia_tipo === 'amigo_mensaje') {
    return { acento: colors.success, fondo: colors.successBg };
  }
  if (notificacion.referencia_tipo === 'viaje_seguimiento') return { acento: colors.primaryDark, fondo: colors.neutralSoftBg };
  return { acento: colors.primaryAction, fondo: colors.primarySoftSurface };
}

function iniciales(nombre: string): string {
  const palabras = nombre.trim().split(/\s+/).filter(Boolean);
  if (palabras.length > 1) return (palabras[0][0] + palabras[palabras.length - 1][0]).toLocaleUpperCase('es-AR');
  return (palabras[0] || 'RC').slice(0, 2).toLocaleUpperCase('es-AR');
}

function claveDiaNotificacion(fecha: Date): string {
  const partes = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Argentina/Cordoba',
    year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(fecha);
  const valor = (tipo: string) => partes.find(parte => parte.type === tipo)?.value ?? '';
  return `${valor('year')}-${valor('month')}-${valor('day')}`;
}

function fechaCorta(valor: string): string {
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return 'Ahora';
  const ahora = new Date();
  const diferenciaMs = ahora.getTime() - fecha.getTime();
  if (diferenciaMs < -60_000) return formatearFechaHoraRuta(fecha, ahora);
  if (diferenciaMs < 60_000) return 'Ahora';
  if (diferenciaMs < 60 * 60_000) return 'Hace ' + Math.floor(diferenciaMs / 60_000) + ' min';

  const claveFecha = claveDiaNotificacion(fecha);
  const claveHoy = claveDiaNotificacion(ahora);
  const [anio, mes, dia] = claveHoy.split('-').map(Number);
  const claveAyer = new Date(Date.UTC(anio, mes - 1, dia - 1)).toISOString().slice(0, 10);
  if (claveFecha === claveHoy) {
    return 'Hoy · ' + fecha.toLocaleTimeString('es-AR', {
      hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Argentina/Cordoba',
    });
  }
  if (claveFecha === claveAyer) {
    return 'Ayer · ' + fecha.toLocaleTimeString('es-AR', {
      hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Argentina/Cordoba',
    });
  }
  if (diferenciaMs < 7 * 24 * 60 * 60_000) {
    return fecha.toLocaleDateString('es-AR', {
      weekday: 'short', timeZone: 'America/Argentina/Cordoba',
    }).replace(/[.,]/g, '');
  }
  return formatearFechaHoraRuta(fecha, ahora);
}

interface Props {
  notificacion: NotificacionDto;
  abierta: boolean;
  onCambiarAbierta: (id: string | null) => void;
  onAbrir: () => void;
  onMarcarLeida?: () => void;
  marcando?: boolean;
  onEliminar: (notificacion: NotificacionDto) => void;
}

export function TarjetaNotificacion({ notificacion, abierta, onCambiarAbierta, onAbrir, onMarcarLeida, marcando = false, onEliminar }: Props) {
  const presentacion = presentarNotificacion(notificacion);
  const paleta = paletaNotificacion(notificacion);
  const tipoVisual = tipoVisualNotificacion(notificacion);
  const [progresoLectura] = useState(() => new Animated.Value(notificacion.leida ? 1 : 0));
  const [desplazamiento] = useState(() => new Animated.Value(0));
  const posicionActual = useRef(0);
  const posicionInicial = useRef(0);
  const anchoRef = useRef(0);
  const vibroEnEsteGesto = useRef(false);
  const eliminando = useRef(false);
  const propsRef = useRef({ notificacion, onCambiarAbierta, onAbrir, onEliminar });

  useEffect(() => {
    propsRef.current = { notificacion, onCambiarAbierta, onAbrir, onEliminar };
  }, [notificacion, onCambiarAbierta, onAbrir, onEliminar]);

  useEffect(() => {
    const animacion = Animated.timing(progresoLectura, {
      toValue: notificacion.leida ? 1 : 0, duration: 250, easing: Easing.out(Easing.quad), useNativeDriver: false,
    });
    animacion.start();
    return () => animacion.stop();
  }, [notificacion.leida, progresoLectura]);

  useEffect(() => {
    if (eliminando.current) return;
    const destino = abierta ? -ANCHO_ACCION_ELIMINAR : 0;
    posicionActual.current = destino;
    Animated.spring(desplazamiento, { toValue: destino, stiffness: 300, damping: 27, mass: 0.8, useNativeDriver: true }).start();
  }, [abierta, desplazamiento]);

  const colores = useMemo(() => ({
    titulo: COLOR_TEXTO,
    descripcion: colors.text,
    fecha: colors.textMuted,
    avatar: paleta.acento,
    iniciales: colors.onPrimary,
    punto: progresoLectura.interpolate({ inputRange: [0, 0.65, 1], outputRange: [1, 0, 0] }),
  }), [progresoLectura, paleta.acento]);

  const iniciarEliminacion = useCallback(() => {
    if (eliminando.current) return;
    eliminando.current = true;
    propsRef.current.onCambiarAbierta(null);
    Animated.timing(desplazamiento, {
      toValue: -Math.max(anchoRef.current, ANCHO_ACCION_ELIMINAR), duration: 190,
      easing: Easing.in(Easing.cubic), useNativeDriver: true,
    }).start(({ finished }) => { if (finished) propsRef.current.onEliminar(propsRef.current.notificacion); });
  }, [desplazamiento]);

  // Los refs se consultan únicamente en callbacks de gestos, después del render.
  // eslint-disable-next-line react-hooks/refs
  const panResponder = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_evento, gesto) => Math.abs(gesto.dx) > 8 && Math.abs(gesto.dx) > Math.abs(gesto.dy) * 1.2,
    onPanResponderGrant: () => { posicionInicial.current = posicionActual.current; vibroEnEsteGesto.current = false; },
    onPanResponderMove: (_evento, gesto) => {
      const ancho = anchoRef.current || 320;
      const nuevaPosicion = Math.max(-ancho, Math.min(0, posicionInicial.current + gesto.dx));
      posicionActual.current = nuevaPosicion;
      desplazamiento.setValue(nuevaPosicion);
      if (nuevaPosicion <= -(ancho * 0.4) && !vibroEnEsteGesto.current) {
        vibroEnEsteGesto.current = true;
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
      }
    },
    onPanResponderRelease: (_evento, gesto) => {
      const ancho = anchoRef.current || 320;
      vibroEnEsteGesto.current = false;
      if (gesto.dx <= -(ancho * 0.4)) { iniciarEliminacion(); return; }
      if (posicionInicial.current < -8 && gesto.dx > 24) {
        propsRef.current.onCambiarAbierta(null);
        Animated.spring(desplazamiento, { toValue: 0, stiffness: 320, damping: 24, useNativeDriver: true }).start();
        posicionActual.current = 0;
        return;
      }
      if (posicionInicial.current >= -8 && gesto.dx < -ANCHO_ACCION_ELIMINAR * 0.45) {
        propsRef.current.onCambiarAbierta(propsRef.current.notificacion.id);
        Animated.spring(desplazamiento, { toValue: -ANCHO_ACCION_ELIMINAR, stiffness: 300, damping: 22, mass: 0.7, useNativeDriver: true }).start();
        posicionActual.current = -ANCHO_ACCION_ELIMINAR;
        return;
      }
      const destino = posicionInicial.current < -8 ? -ANCHO_ACCION_ELIMINAR : 0;
      Animated.spring(desplazamiento, { toValue: destino, stiffness: 340, damping: 21, mass: 0.65, useNativeDriver: true }).start();
      posicionActual.current = destino;
      propsRef.current.onCambiarAbierta(destino === 0 ? null : propsRef.current.notificacion.id);
    },
    onPanResponderTerminate: () => {
      vibroEnEsteGesto.current = false;
      const destino = abierta ? -ANCHO_ACCION_ELIMINAR : 0;
      posicionActual.current = destino;
      Animated.spring(desplazamiento, { toValue: destino, stiffness: 300, damping: 24, useNativeDriver: true }).start();
    },
  }), [abierta, desplazamiento, iniciarEliminacion]);

  const abrirDesdeAccion = (evento: GestureResponderEvent) => {
    evento.stopPropagation();
    onAbrir();
  };
  const marcarDesdeAccion = (evento: GestureResponderEvent) => {
    evento.stopPropagation();
    onMarcarLeida?.();
  };
  const leerAccionAccesible = (evento: NativeSyntheticEvent<{ actionName: string }>) => {
    if (evento.nativeEvent.actionName === 'delete') iniciarEliminacion();
  };
  const medir = (evento: LayoutChangeEvent) => { anchoRef.current = evento.nativeEvent.layout.width; };
  const leida = Boolean(notificacion.leida);
  const opacidadNoLeida = progresoLectura.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const opacidadLeida = progresoLectura.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });

  return (
    <View style={styles.contenedor} onLayout={medir}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={'Eliminar notificación de ' + presentacion.titulo}
        accessibilityHint="Esta acción elimina la notificación."
        accessibilityElementsHidden={!abierta}
        importantForAccessibility={abierta ? 'auto' : 'no-hide-descendants'}
        onPress={iniciarEliminacion}
        style={styles.fondoEliminar}
      >
        <Icono nombre="trash-2" tamano={19} color={colors.text} />
        <Text style={styles.textoEliminar}>Eliminar</Text>
      </Pressable>

      <Animated.View
        {...panResponder.panHandlers}
        style={[styles.tarjetaFrente, {
          backgroundColor: colors.surface,
          borderLeftWidth: 0,
          borderLeftColor: leida ? colors.border : colors.primarySoftBorder,
          transform: [{ translateX: desplazamiento }],
        }]}
      >
        <Pressable
          onPress={abrirDesdeAccion}
          accessibilityRole="button"
          accessibilityLabel={tipoVisual.etiqueta + '. ' + presentacion.titulo + '. ' + presentacion.descripcion + '. ' + fechaCorta(notificacion.creado) + '. ' + (leida ? 'Leída.' : 'No leída.')}
          accessibilityHint="Abrí la notificación. Usá el botón de tilde para marcarla como leída sin abrirla, o deslizá hacia la izquierda para eliminarla."
          accessibilityActions={[{ name: 'delete', label: 'Eliminar notificación' }]}
          onAccessibilityAction={leerAccionAccesible}
          style={styles.areaTocable}
        >
          <View style={styles.filaPrincipal}>
            <View style={styles.avatarContenedor}>
              <Animated.View style={[styles.avatar, { backgroundColor: colores.avatar }]}>
                <Animated.Text style={[styles.avatarTexto, { color: colores.iniciales }]}>{iniciales(presentacion.nombreAvatar)}</Animated.Text>
              </Animated.View>
              <View style={[styles.tipoBadge, { borderColor: colors.surface, backgroundColor: colors.surface }]}>
                <Icono nombre={tipoVisual.icono} tamano={10} color={paleta.acento} />
              </View>
              <Animated.View style={[styles.puntoNoLeido, { opacity: colores.punto, backgroundColor: paleta.acento }]} />
            </View>
            <View style={styles.datos}>
              <View style={styles.filaTituloFecha}>
                <Animated.Text numberOfLines={2} style={[styles.titulo, { color: colores.titulo, fontWeight: leida ? '500' : '700' }]}>
                  {presentacion.titulo}
                </Animated.Text>
                <Animated.Text style={[styles.fecha, { color: colores.fecha }]}>{fechaCorta(notificacion.creado)}</Animated.Text>
                {!leida && onMarcarLeida ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={marcando ? 'Marcando como leída' : 'Marcar como leída'}
                    accessibilityHint="Marca esta notificación como leída sin abrir la conversación o el viaje."
                    accessibilityState={{ disabled: marcando, busy: marcando }}
                    disabled={marcando}
                    onPress={marcarDesdeAccion}
                    style={({ pressed }) => [styles.botonMarcarLeida, pressed && styles.botonPresionado]}
                  >
                    {marcando
                      ? <ActivityIndicator size="small" color={colors.success} />
                      : <Icono nombre="check" tamano={16} color={colors.success} />
                    }
                  </Pressable>
                ) : null}
              </View>
              <Animated.Text style={[styles.descripcion, { color: colores.descripcion }]}>{presentacion.descripcion}</Animated.Text>
              {presentacion.accion ? (
                <View style={styles.contenedorAccion}>
                  <Animated.View pointerEvents={leida ? 'none' : 'auto'} style={[styles.capaAccion, { opacity: opacidadNoLeida }]}>
                    <Pressable accessibilityRole="button" accessibilityLabel={presentacion.accion} onPress={abrirDesdeAccion}
                      style={({ pressed }) => [styles.botonPrimario, pressed && styles.botonPresionado]}>
                      <Text style={styles.textoBotonPrimario}>{presentacion.accion} ›</Text>
                    </Pressable>
                  </Animated.View>
                  <Animated.View pointerEvents={leida ? 'auto' : 'none'} style={[styles.capaAccion, { opacity: opacidadLeida }]}>
                    <Pressable accessibilityRole="button" accessibilityLabel={presentacion.accion} onPress={abrirDesdeAccion}
                      style={({ pressed }) => [styles.enlaceLeido, pressed && styles.botonPresionado]}>
                      <Text style={styles.textoEnlaceLeido}>{presentacion.accion} ›</Text>
                    </Pressable>
                  </Animated.View>
                </View>
              ) : null}
            </View>
          </View>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { position: 'relative', borderRadius: 0, marginBottom: 0, overflow: 'hidden', backgroundColor: colors.surface },
  fondoEliminar: {
    ...StyleSheet.absoluteFill, width: ANCHO_ACCION_ELIMINAR, left: undefined,
    alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 7,
    backgroundColor: colors.neutralSoftBg, borderRadius: 16,
  },
  textoEliminar: { color: colors.text, fontSize: 13, fontWeight: '700' },
  tarjetaFrente: {
    borderRadius: 0, backgroundColor: colors.surface, borderWidth: 0,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border,
    shadowColor: 'transparent', shadowOpacity: 0, shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 }, elevation: 0,
  },
  areaTocable: { minHeight: 84, paddingHorizontal: 5, paddingVertical: 11, borderRadius: 0 },
  filaPrincipal: { flexDirection: 'row', alignItems: 'flex-start', gap: 11 },
  avatarContenedor: { width: 40, height: 40, position: 'relative', marginTop: 1 },
  avatar: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  avatarTexto: { fontSize: 12, fontWeight: '700' },
  tipoBadge: { position: 'absolute', right: -4, bottom: -4, width: 21, height: 21, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  puntoNoLeido: { position: 'absolute', top: -2, right: -2, width: 11, height: 11, borderRadius: 6, borderWidth: 2, borderColor: colors.surface },
  datos: { flex: 1, minWidth: 0 },
  filaTituloFecha: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 7, rowGap: 3 },
  titulo: { flex: 1, minWidth: 105, fontSize: 15, lineHeight: 22, letterSpacing: -0.25 },
  fecha: {
    flexShrink: 0, maxWidth: 124, overflow: 'hidden', textAlign: 'right', fontSize: 11, lineHeight: 15,
    fontWeight: '600', backgroundColor: 'transparent', paddingHorizontal: 0, paddingVertical: 2,
  },
  botonMarcarLeida: {
    width: 30, height: 30, borderRadius: 15, marginLeft: 1,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.successBg,
    borderWidth: StyleSheet.hairlineWidth, borderColor: colors.successBg,
  },
  descripcion: { marginTop: 6, fontSize: 13, lineHeight: 18, color: colors.textMuted },
  etiquetaCategoria: { alignSelf: 'flex-start', minHeight: 24, flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 8, paddingHorizontal: 8, borderRadius: 8 },
  etiquetaCategoriaTexto: { fontSize: 11, lineHeight: 14, fontWeight: '800', letterSpacing: 0.25 },
  contenedorAccion: { position: 'relative', marginTop: 8, minHeight: 42 },
  capaAccion: { position: 'absolute', left: 0, right: 0, top: 0 },
  botonPrimario: {
    minHeight: 42, alignSelf: 'flex-start', borderRadius: 12, backgroundColor: colors.primaryAction,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 13,
  },
  botonPresionado: { opacity: 0.78 },
  textoBotonPrimario: { color: colors.onPrimary, fontSize: 14, fontWeight: '700' },
  enlaceLeido: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start', paddingHorizontal: 2 },
  textoEnlaceLeido: { color: COLOR_TEXTO_LEIDO, fontSize: 13, fontWeight: '700' },
});
