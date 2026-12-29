// Archivo: mobile/src/modules/eventos/presentation/EventosScreen.tsx
// ¿Para qué sirve? Presenta el listado y el detalle de eventos disponibles.
// ¿Qué hace? Consulta los eventos al módulo, mantiene filtros visuales y muestra sus viajes asociados.

import React, { useEffect, useMemo, useRef, useState } from 'react';
import ReanimatedAnimated, { FadeIn } from 'react-native-reanimated';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, fontSize, radius, shadow, spacing } from '../../../core/theme/theme';
import { localidadVisible } from '../../../core/utils/localidad';
import { fechaEventoCalendarioISO } from '../../../core/utils/formato';
import type { Evento, DetalleEvento, ViajeDeEvento } from '../domain/Evento';
import { CalendarPicker } from '../../../presentation/components/CalendarPicker';
import { Encabezado } from '../../../presentation/components/Encabezado';
import { ErrorBanner } from '../../../presentation/components/errors/BannerError';
import { EstadoVacio } from '../../../presentation/components/EstadoVacio';
import { SkeletonEventos, SkeletonViajesSeleccion } from '../../../presentation/components/SkeletonContenido';
import { Icono } from '../../../presentation/components/Icono';
import { limitarCaracteresUnicode } from '../../../presentation/utils/TextoUnicode';
import { ScreenContainer } from '../../../presentation/components/ScreenContainer';
import { EventoPortada } from '../../../presentation/components/EventoPortada';
import { CATEGORIAS_EVENTO, coincideCategoriaEvento } from '../../../core/utils/categoriasEvento';
import type { CategoriaEvento } from '../../../core/utils/categoriasEvento';

export interface ServiciosEventos {
  listar: (busqueda?: string) => Promise<Evento[]>;
  obtenerDetalle: (eventoId: string) => Promise<DetalleEvento>;
}

interface Props {
  onVolver: () => void;
  eventoInicial?: Evento;
  onAbrirViaje?: (viajeId: string) => void;
  servicios: ServiciosEventos;
}

const TTL_CACHE_EVENTOS_MS = 60_000;
const cacheListadoEventos = new Map<string, { datos: Evento[]; guardadoEn: number }>();
const cacheDetalleEventos = new Map<string, { datos: DetalleEvento; guardadoEn: number }>();

/** Mantiene cachés acotadas durante sesiones largas y prioriza los datos más recientes. */
function guardarCache<T>(
  cache: Map<string, { datos: T; guardadoEn: number }>,
  clave: string,
  datos: T,
  limite: number,
): void {
  cache.delete(clave);
  cache.set(clave, { datos, guardadoEn: Date.now() });
  while (cache.size > limite) {
    const primeraClave = cache.keys().next().value;
    if (primeraClave === undefined) break;
    cache.delete(primeraClave);
  }
}

function leerCache<T>(cache: Map<string, { datos: T; guardadoEn: number }>, clave: string): T | null {
  const valor = cache.get(clave);
  if (!valor) return null;
  if (Date.now() - valor.guardadoEn > TTL_CACHE_EVENTOS_MS) {
    cache.delete(clave);
    return null;
  }
  return valor.datos;
}

export function EventosScreen({ onVolver, eventoInicial, onAbrirViaje, servicios }: Props) {
  const [busqueda, setBusqueda] = useState('');
  const [categoria, setCategoria] = useState<CategoriaEvento>('todos');
  const [fecha, setFecha] = useState('');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [eventosDisponibles, setEventosDisponibles] = useState<Evento[]>(() => leerCache(cacheListadoEventos, '') ?? []);
  const [seleccionado, setSeleccionado] = useState<Evento | null>(eventoInicial ?? null);
  const [detalle, setDetalle] = useState<DetalleEvento | null>(null);
  const [cargando, setCargando] = useState(() => leerCache(cacheListadoEventos, '') === null);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recargaListado, setRecargaListado] = useState(0);
  const [refrescando, setRefrescando] = useState(false);
  const consultaDetalleRef = useRef(0);
  const montadaRef = useRef(true);

  useEffect(() => {
    montadaRef.current = true;
    return () => {
      montadaRef.current = false;
      consultaDetalleRef.current += 1;
    };
  }, []);

  useEffect(() => {
    let vigente = true;
    const clave = busqueda.trim().toLocaleLowerCase('es-AR');
    const cacheado = leerCache(cacheListadoEventos, clave);
    if (cacheado) {
      // Volver a la lista reutiliza resultados recientes sin mostrar un esqueleto ni consultar de nuevo.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setEventosDisponibles(cacheado);
      setCargando(false);
      setError(null);
      return () => { vigente = false; };
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCargando(true);
    setError(null);
    const demoraConsulta = clave ? 220 : 0;
    const temporizador = setTimeout(async () => {
      try {
        const respuesta = await servicios.listar(busqueda.trim() || undefined);
        if (!vigente) return;
        guardarCache(cacheListadoEventos, clave, respuesta, 30);
        setEventosDisponibles(respuesta);
      } catch (e) {
        if (vigente) {
          setEventosDisponibles([]);
          setError(e instanceof Error ? e.message : 'No se pudieron buscar los eventos.');
        }
      } finally {
        if (vigente) setCargando(false);
      }
    }, demoraConsulta);
    return () => {
      vigente = false;
      clearTimeout(temporizador);
    };
  }, [busqueda, recargaListado, servicios]);

  const refrescar = async () => {
    setRefrescando(true);
    const clave = busqueda.trim().toLocaleLowerCase('es-AR');
    try {
      const respuesta = await servicios.listar(busqueda.trim() || undefined);
      if (!montadaRef.current) return;
      guardarCache(cacheListadoEventos, clave, respuesta, 30);
      setEventosDisponibles(respuesta);
      setError(null);
    } catch (e) {
      if (montadaRef.current) setError(e instanceof Error ? e.message : 'No se pudieron actualizar los eventos.');
    } finally {
      if (montadaRef.current) setRefrescando(false);
    }
  };

  // Los chips solo aparecen cuando la búsqueda y el rango actual tienen contenido.
  const eventosPorFecha = useMemo(() => eventosDisponibles.filter(evento => {
    const dia = fechaEventoCalendarioISO(evento.fechaInicio);
    if ((fecha || desde || hasta) && !dia) return false;
    if (fecha && dia !== fecha) return false;
    if (desde && dia && dia < desde) return false;
    if (hasta && dia && dia > hasta) return false;
    return true;
  }), [eventosDisponibles, fecha, desde, hasta]);
  const categoriasVisibles = useMemo(() => CATEGORIAS_EVENTO.filter(item =>
    item.id === 'todos'
    || eventosPorFecha.some(evento => coincideCategoriaEvento(`${evento.nombre} ${evento.descripcion ?? ''}`, item.id)),
  ), [eventosPorFecha]);
  const eventos = useMemo(() => eventosPorFecha.filter(evento =>
    coincideCategoriaEvento(`${evento.nombre} ${evento.descripcion ?? ''}`, categoria),
  ), [eventosPorFecha, categoria]);
  const hayFiltrosActivos = Boolean(busqueda.trim() || categoria !== 'todos' || fecha || desde || hasta);

  useEffect(() => {
    if (!cargando && categoria !== 'todos' && !categoriasVisibles.some(item => item.id === categoria)) {
      // Restablece el filtro si la búsqueda ya no ofrece la categoría seleccionada.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCategoria('todos');
    }
  }, [cargando, categoria, categoriasVisibles]);

  const abrirEvento = async (evento: Evento) => {
    const consulta = ++consultaDetalleRef.current;
    setSeleccionado(evento);
    setDetalle(null);
    setCargandoDetalle(true);
    setError(null);

    const cacheado = leerCache(cacheDetalleEventos, evento.id);
    if (cacheado) {
      if (montadaRef.current && consulta === consultaDetalleRef.current) {
        setDetalle(cacheado);
        setCargandoDetalle(false);
      }
      return;
    }

    try {
      const respuesta = await servicios.obtenerDetalle(evento.id);
      guardarCache(cacheDetalleEventos, evento.id, respuesta, 60);
      // Una respuesta tardía puede alimentar la caché, pero nunca reemplazar otro detalle abierto.
      if (!montadaRef.current || consulta !== consultaDetalleRef.current) return;
      setDetalle(respuesta);
    } catch (e) {
      if (montadaRef.current && consulta === consultaDetalleRef.current) {
        setError(e instanceof Error ? e.message : 'No se pudieron cargar los viajes del evento.');
      }
    } finally {
      if (montadaRef.current && consulta === consultaDetalleRef.current) {
        setCargandoDetalle(false);
      }
    }
  };

  const cerrarDetalleEvento = () => {
    consultaDetalleRef.current += 1;
    setSeleccionado(null);
    setDetalle(null);
    setCargandoDetalle(false);
    setError(null);
  };

  useEffect(() => {
    if (eventoInicial) {
      // Abre el enlace profundo recibido al entrar a la pantalla.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void abrirEvento(eventoInicial);
    }
  // El evento inicial solo debe abrirse cuando se ingresa a esta pantalla.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const restablecerFiltros = () => {
    setBusqueda('');
    setCategoria('todos');
    setFecha('');
    setDesde('');
    setHasta('');
  };

  const reintentar = () => {
    if (seleccionado) {
      void abrirEvento(seleccionado);
      return;
    }
    setRecargaListado(actual => actual + 1);
  };

  const horario = (viaje: ViajeDeEvento) => {
    const valor = viaje.fechaSalida;
    const fecha = new Date(valor);
    return fecha.toLocaleString('es-AR', { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) + ' hs';
  };

  return (
    <ScreenContainer>
      <ScrollView contentContainerStyle={styles.contenido} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
        refreshControl={seleccionado ? undefined : (
          <RefreshControl refreshing={refrescando} onRefresh={() => { void refrescar(); }} tintColor={colors.primaryDark} colors={[colors.primaryDark]} />
        )}
      >
        <Encabezado
          titulo={seleccionado ? 'Detalle del evento' : 'Eventos para compartir'}
          subtitulo={seleccionado ? 'Viajes de ida y vuelta asociados' : 'Descubrí planes, encontrá viajes y organizá cómo llegar'}
          onVolver={seleccionado ? cerrarDetalleEvento : onVolver}
        />

        {!seleccionado ? (
          <>
            <View style={styles.busqueda}>
              <Icono nombre="search" tamano={19} color={colors.primary} />
              <TextInput
                value={busqueda}
                onChangeText={valor => setBusqueda(limitarCaracteresUnicode(valor, 100))}
                placeholder="Buscar evento o localidad"
                placeholderTextColor={colors.textMuted}
                accessibilityLabel="Buscar eventos por nombre o localidad"
                accessibilityHint="Escribí parte del nombre o la localidad para filtrar los eventos."
                autoCapitalize="sentences"
                style={styles.input}
                returnKeyType="search"
              />
              {busqueda.length > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Limpiar búsqueda de eventos"
                  onPress={() => setBusqueda('')}
                  hitSlop={8}
                  style={({ pressed }) => [styles.limpiarBusqueda, pressed && styles.chipPresionado]}
                >
                  <Icono nombre="x" tamano={17} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </View>
            <Text style={styles.etiqueta} accessibilityRole="header">Explorá por categoría</Text>
            <View style={styles.categorias}>
              {categoriasVisibles.map(item => (
                <Pressable
                  key={item.id}
                  accessibilityRole="radio"
                  accessibilityLabel={`Filtrar eventos por ${item.etiqueta}`}
                  accessibilityState={{ selected: categoria === item.id }}
                  onPress={() => setCategoria(item.id)}
                  style={({ pressed }) => [styles.chipCategoria, categoria === item.id && styles.chipCategoriaActivo, pressed && styles.chipPresionado]}
                >
                  <Text style={[styles.chipCategoriaTexto, categoria === item.id && styles.chipCategoriaTextoActivo]}>
                    {item.etiqueta}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.etiqueta} accessibilityRole="header">Fecha del evento</Text>
            <CalendarPicker
              fecha={fecha}
              desde={desde}
              hasta={hasta}
              placeholder="Elegir un día o rango"
              onChange={seleccion => {
                setFecha(seleccion.fecha);
                setDesde(seleccion.desde);
                setHasta(seleccion.hasta);
              }}
            />
            {hayFiltrosActivos ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Limpiar todos los filtros de eventos"
                accessibilityHint="Quita la búsqueda, la categoría y las fechas seleccionadas."
                onPress={restablecerFiltros}
                style={({ pressed }) => [styles.limpiar, pressed && styles.limpiarPresionado]}
              >
                <Icono nombre="x" tamano={14} color={colors.primary} />
                <Text style={styles.limpiarTexto}>Limpiar filtros</Text>
              </Pressable>
            ) : null}
            {cargando ? (
              <View style={styles.esqueletoEventos}>
                <View style={styles.cargandoEventosTextos}>
                  <Text style={styles.cargandoEventosTitulo}>Buscando eventos</Text>
                  <Text style={styles.cargandoEventosDetalle}>Estamos actualizando los eventos disponibles.</Text>
                </View>
                <SkeletonEventos cantidad={3} />
              </View>
            ) : null}
            {error ? <ErrorBanner mensaje={error} accionTitulo="Reintentar" onAccion={reintentar} /> : null}
            {!cargando && !error && eventos.length === 0 ? (
              <EstadoVacio
                icono="calendar"
                titulo="No encontramos eventos"
                detalle="Probá con otro nombre, localidad o fecha, o limpiá los filtros para ver todas las opciones."
              />
            ) : null}
            {!cargando && eventos.length > 0 ? <Text style={styles.resultados}>{eventos.length} {eventos.length === 1 ? 'evento encontrado' : 'eventos encontrados'}</Text> : null}
            {eventos.map((evento, indice) => (
              <ReanimatedAnimated.View
                key={evento.id}
                entering={FadeIn.delay(Math.min(indice * 24, 96)).duration(150)}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Abrir evento ${evento.nombre}`}
                  accessibilityHint="Muestra los detalles y los viajes asociados al evento."
                  onPress={() => abrirEvento(evento)}
                  style={({ pressed }) => [styles.eventoTarjeta, pressed && styles.eventoTarjetaPresionada]}
                >
                  <EventoPortada evento={evento} altura={230} />
                </Pressable>
              </ReanimatedAnimated.View>
            ))}
          </>
        ) : (
          <>
            <View style={styles.detalleEvento}>
              <EventoPortada evento={detalle?.evento ?? seleccionado} altura={245} />
            </View>
            {(detalle?.evento.descripcion ?? seleccionado.descripcion)?.trim() ? (
              <View style={styles.descripcionEvento}>
                <Text style={styles.descripcionTitulo}>Sobre el evento</Text>
                <Text style={styles.descripcionTexto}>{(detalle?.evento.descripcion ?? seleccionado.descripcion)?.trim()}</Text>
              </View>
            ) : null}
            <Text style={styles.seccion}>Viajes asociados</Text>
            {cargandoDetalle ? <SkeletonViajesSeleccion cantidad={2} /> : null}
            {error ? <ErrorBanner mensaje={error} accionTitulo="Reintentar" onAccion={reintentar} /> : null}
            {detalle && detalle.viajes.length === 0 && !cargandoDetalle ? (
              <EstadoVacio icono="map" titulo="Todavía no hay viajes asociados" detalle="Cuando un conductor publique un viaje asociado a este evento, aparecerá acá." />
            ) : null}
            {detalle?.viajes.map((viaje, indice) => (
              <ReanimatedAnimated.View
                key={viaje.id}
                entering={FadeIn.delay(Math.min(indice * 24, 96)).duration(150)}
              >
              <View style={[
                styles.viajeTarjeta,
                viaje.sentido === 'IDA' ? styles.viajeTarjetaIda : styles.viajeTarjetaVuelta,
              ]}>
                <View style={styles.viajeCabecera}>
                  <View style={[styles.sentidoBadge, viaje.sentido === 'IDA' ? styles.idaBadge : styles.vueltaBadge]}>
                    <Icono nombre={viaje.sentido === 'IDA' ? 'arrow-right' : 'arrow-left'} tamano={14} color={viaje.sentido === 'IDA' ? colors.primaryDark : colors.success} />
                    <Text style={[styles.sentidoTexto, viaje.sentido === 'IDA' ? styles.idaTexto : styles.vueltaTexto]}>{viaje.sentido}</Text>
                  </View>
                  <Text style={styles.precio}>{'$' + Number(viaje.precioPorAsiento).toLocaleString('es-AR') + ' /asiento'}</Text>
                </View>
                <Text style={styles.ruta}>{localidadVisible(viaje.origen)} → {localidadVisible(viaje.destino)}</Text>
                <View style={styles.lineaDetalle}>
                  <Icono nombre="clock" tamano={15} color={colors.textMuted} />
                  <Text style={styles.detalleTexto}>{horario(viaje)}</Text>
                </View>
                <View style={styles.viajePie}>
                  <View style={styles.viajePieDatos}>
                    <Text style={styles.asientos}>{viaje.asientosDisponibles === 1 ? '1 asiento disponible' : `${viaje.asientosDisponibles} asientos disponibles`}</Text>
                    <Text style={styles.conductor}>Conduce {viaje.conductorNombre}</Text>
                  </View>
                  {onAbrirViaje ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Ver viaje de ${localidadVisible(viaje.origen)} a ${localidadVisible(viaje.destino)}`}
                      accessibilityHint="Abre el seguimiento y los detalles del viaje asociado a este evento."
                      onPress={() => onAbrirViaje(viaje.id)}
                      style={({ pressed }) => [styles.botonVerViaje, pressed && styles.botonVerViajePresionado]}
                    >
                      <Text style={styles.botonVerViajeTexto}>Ver viaje</Text>
                      <Icono nombre="arrow-up-right" tamano={15} color={colors.primaryDark} />
                    </Pressable>
                  ) : null}
                </View>
              </View>
              </ReanimatedAnimated.View>
            ))}
          </>
        )}
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  contenido: { paddingBottom: spacing.xl },
  busqueda: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderRadius: radius.lg, backgroundColor: colors.surface, paddingHorizontal: spacing.md, marginBottom: spacing.lg, minHeight: 54, borderWidth: 1, borderColor: colors.border },
  limpiarBusqueda: { width: 36, height: 36, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  categorias: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingTop: spacing.xs, paddingBottom: spacing.md },
  esqueletoEventos: { gap: spacing.md, marginTop: spacing.md },
  cargandoEventosTextos: { flex: 1, minWidth: 0, gap: 3 },
  cargandoEventosTitulo: { color: colors.ink, fontSize: fontSize.md, fontWeight: '700' },
  cargandoEventosDetalle: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 19 },
  esqueletoEvento: { height: 150, borderRadius: radius.lg, backgroundColor: colors.border, opacity: 0.45 },
  chipCategoria: { alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs + 2, minHeight: 40, justifyContent: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  chipCategoriaActivo: { backgroundColor: colors.primaryAction, borderColor: colors.primaryAction },
  chipPresionado: { opacity: 0.78 },
  chipCategoriaTexto: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  chipCategoriaTextoActivo: { color: colors.onPrimary },
  resultados: { color: colors.ink, fontSize: 13, lineHeight: 18, fontWeight: '800', marginBottom: spacing.md, marginTop: spacing.xs },
  input: { flex: 1, color: colors.text, paddingVertical: spacing.md, fontSize: fontSize.sm },
  etiqueta: { color: colors.ink, fontSize: 13, fontWeight: '700', marginBottom: spacing.xs },
  limpiar: { alignSelf: 'flex-start', minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, paddingHorizontal: spacing.xs, paddingVertical: spacing.xs, marginBottom: spacing.sm, borderRadius: radius.sm },
  limpiarPresionado: { backgroundColor: colors.primarySoft },
  limpiarTexto: { color: colors.primary, fontSize: 13, fontWeight: '700' },
  error: { color: colors.danger, fontSize: 13, lineHeight: 19, marginVertical: spacing.sm },
  eventoTarjeta: { marginBottom: spacing.lg, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, ...shadow.card },
  eventoTarjetaPresionada: { opacity: 0.82, transform: [{ scale: 0.99 }] },
  eventoIcono: { width: 42, height: 42, borderRadius: 13, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  eventoDatos: { flex: 1 },
  eventoNombre: { color: colors.ink, fontSize: 17, lineHeight: 22, fontWeight: '800', letterSpacing: -0.2 },
  eventoUbicacion: { color: colors.textMuted, fontSize: 13, lineHeight: 18, marginTop: 4 },
  eventoFecha: { color: colors.primaryDark, fontSize: 13, lineHeight: 18, fontWeight: '800', marginTop: 6, textTransform: 'capitalize' },
  eventoDescripcion: { color: colors.textMuted, fontSize: 13, lineHeight: 19, marginTop: spacing.sm },
  detalleEvento: { marginBottom: spacing.lg, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
  descripcionEvento: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.lg, borderWidth: 1, borderColor: colors.border },
  descripcionTitulo: { color: colors.ink, fontWeight: '800', fontSize: fontSize.md, lineHeight: 21, marginBottom: spacing.xs },
  descripcionTexto: { color: colors.textMuted, fontSize: 13, lineHeight: 20 },
  detalleIcono: { width: 48, height: 48, borderRadius: 15, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md },
  detalleNombre: { color: colors.ink, fontWeight: '800', fontSize: 22, lineHeight: 28, letterSpacing: -0.45, marginBottom: spacing.sm },
  lineaDetalle: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: 5 },
  detalleTexto: { color: colors.text, flex: 1, fontSize: 13 },
  seccion: { color: colors.ink, fontWeight: '800', fontSize: fontSize.md, lineHeight: 22, marginBottom: spacing.md },
  viajeTarjeta: { padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, marginBottom: spacing.md, ...shadow.card },
  viajeTarjetaIda: { borderLeftWidth: 4, borderLeftColor: colors.primaryAction, backgroundColor: colors.surface },
  viajeTarjetaVuelta: { borderLeftWidth: 4, borderLeftColor: colors.success, backgroundColor: colors.surface },
  viajeCabecera: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  sentidoBadge: { minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: spacing.sm, paddingVertical: 5, borderRadius: radius.pill },
  idaBadge: { backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primarySoftBorder },
  vueltaBadge: { backgroundColor: colors.successBg, borderWidth: 1, borderColor: colors.successSoftBorder },
  sentidoTexto: { fontSize: 12, fontWeight: '700' },
  idaTexto: { color: colors.primaryDark },
  vueltaTexto: { color: colors.success },
  precio: { color: colors.success, fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'] },
  ruta: { color: colors.ink, fontSize: 16, lineHeight: 22, fontWeight: '800', marginBottom: spacing.xs },
  viajePie: { marginTop: spacing.md, paddingTop: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  viajePieDatos: { flex: 1, minWidth: 0, gap: 3 },
  botonVerViaje: { minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.primarySoft, flexShrink: 0 },
  botonVerViajePresionado: { opacity: 0.78 },
  botonVerViajeTexto: { color: colors.primaryDark, fontSize: 12, fontWeight: '800' },
  asientos: { color: colors.primaryDark, fontSize: 13, fontWeight: '800' },
  conductor: { color: colors.textMuted, fontSize: 13, lineHeight: 18, marginTop: 4 },
});
