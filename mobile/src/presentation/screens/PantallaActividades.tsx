// Archivo: mobile/src/presentation/screens/PantallaActividades.tsx
/** Historial personal de acciones realizadas en Ruta Compartida. */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../../core/theme/theme';
import type { ActividadDto } from '../../data/datasources/ViajesApi';
import {
  agruparHistorialActividad,
  categorizarActividad,
  filtrarHistorialActividad,
  type FiltroHistorialActividad,
} from '../../modules/actividades/application/PrepararHistorialVisual';
import { Encabezado } from '../components/Encabezado';
import { EstadoVacio } from '../components/EstadoVacio';
import { ErrorBanner } from '../components/errors/BannerError';
import { useServiciosActividades } from '../hooks/useServiciosActividades';
import { Icono } from '../components/Icono';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { SkeletonActividades } from '../components/SkeletonContenido';
import { useDialogosAplicacion } from '../hooks/useDialogosAplicacion';

interface Props { onVolver: () => void; }

const FILTROS: { id: FiltroHistorialActividad; titulo: string }[] = [
  { id: 'todas', titulo: 'Todo' },
  { id: 'reservas', titulo: 'Reservas' },
  { id: 'viajes', titulo: 'Viajes' },
  { id: 'cancelaciones', titulo: 'Cancelaciones' },
];

function fechaLegible(valor: string): string {
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime())
    ? 'Fecha desconocida'
    : fecha.toLocaleString('es-AR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    });
}

function etiquetaActividad(tipo: string): string {
  const categoria = categorizarActividad(tipo);
  if (categoria === 'cancelacion') return 'Cancelación';
  if (categoria === 'reserva') return 'Reserva';
  if (categoria === 'viaje') return 'Viaje';
  return 'Actividad';
}

function iconoActividad(tipo: string): 'x-circle' | 'users' | 'map-pin' | 'activity' {
  const categoria = categorizarActividad(tipo);
  if (categoria === 'cancelacion') return 'x-circle';
  if (categoria === 'reserva') return 'users';
  if (categoria === 'viaje') return 'map-pin';
  return 'activity';
}

function cantidadFiltro(actividades: ActividadDto[], filtro: FiltroHistorialActividad): number {
  return filtrarHistorialActividad(actividades, filtro).length;
}

export function ActividadesScreen({ onVolver }: Props) {
  const servicios = useServiciosActividades();
  const { alertar, renderDialogo, renderToast } = useDialogosAplicacion();
  const [actividades, setActividades] = useState<ActividadDto[]>([]);
  const [filtro, setFiltro] = useState<FiltroHistorialActividad>('todas');
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [limpiando, setLimpiando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const consultaRef = useRef(0);
  const montadaRef = useRef(true);
  const limpiandoRef = useRef(false);

  const actividadesFiltradas = useMemo(
    () => filtrarHistorialActividad(actividades, filtro),
    [actividades, filtro],
  );
  const grupos = useMemo(
    () => agruparHistorialActividad(actividadesFiltradas),
    [actividadesFiltradas],
  );

  const cargar = useCallback(async (manual = false) => {
    if (limpiandoRef.current || !montadaRef.current) return;
    const consulta = ++consultaRef.current;
    if (manual) setRefrescando(true);
    try {
      const resultado = await servicios.obtener();
      if (!montadaRef.current || consulta !== consultaRef.current) return;
      setActividades(resultado);
    } catch (e) {
      if (montadaRef.current && consulta === consultaRef.current) {
        setError(e instanceof Error ? e.message : 'No se pudo cargar tu actividad.');
      }
    } finally {
      if (montadaRef.current && consulta === consultaRef.current) {
        setCargando(false);
        setRefrescando(false);
      }
    }
  }, []);

  useEffect(() => {
    montadaRef.current = true;
    void Promise.resolve().then(() => {
      if (montadaRef.current) void cargar();
    });
    return () => {
      montadaRef.current = false;
      consultaRef.current += 1;
    };
  }, [cargar]);

  const limpiar = () => {
    alertar('Limpiar actividad', 'Se eliminará tu historial de acciones. Esto no modifica viajes ni reservas.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Limpiar historial', style: 'destructive', onPress: () => {
        void (async () => {
          if (limpiandoRef.current) return;
          limpiandoRef.current = true;
          consultaRef.current += 1;
          setRefrescando(false);
          setLimpiando(true);
          setError(null);
          try {
            await servicios.eliminarTodas();
            if (montadaRef.current) {
              setActividades([]);
              setFiltro('todas');
            }
          } catch (e) {
            if (montadaRef.current) setError(e instanceof Error ? e.message : 'No se pudo limpiar el historial.');
          } finally {
            limpiandoRef.current = false;
            if (montadaRef.current) setLimpiando(false);
          }
        })();
      }},
    ]);
  };

  return (
    <ScreenContainer>
      <ScrollView
        contentContainerStyle={styles.contenido}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refrescando} onRefresh={() => { setError(null); void cargar(true); }} tintColor={colors.primary} colors={[colors.primary]} />}
      >
        <Encabezado titulo="Mi actividad" subtitulo="Un resumen de los movimientos de tu cuenta" onVolver={onVolver} />
        {error ? <ErrorBanner mensaje={error} onCerrar={() => setError(null)} accionTitulo="Reintentar" onAccion={() => { setError(null); void cargar(true); }} /> : null}

        {!cargando && actividades.length > 0 ? (
          <>
            <View style={styles.resumenActividad}>
              <View style={styles.resumenIcono}>
                <Icono nombre="activity" tamano={18} color={colors.primaryDark} />
              </View>
              <View style={styles.resumenTextos}>
                <Text style={styles.resumenCantidad}>{actividades.length}</Text>
                <Text style={styles.resumenDetalle}>
                  {actividades.length === 1 ? 'acción registrada' : 'acciones registradas'}
                </Text>
              </View>
              <View style={styles.resumenIndicador}>
                <Icono nombre="calendar" tamano={15} color={colors.primaryDark} />
                <Text style={styles.resumenIndicadorTexto}>Historial</Text>
              </View>
            </View>

            <Text style={styles.tituloFiltros}>Filtrar por tipo</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filtros}
              accessibilityLabel="Filtros del historial"
            >
              {FILTROS.map(opcion => {
                const activo = filtro === opcion.id;
                const cantidad = cantidadFiltro(actividades, opcion.id);
                return (
                  <Pressable
                    key={opcion.id}
                    onPress={() => setFiltro(opcion.id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: activo }}
                    accessibilityLabel={`${opcion.titulo}, ${cantidad} ${cantidad === 1 ? 'actividad' : 'actividades'}`}
                    style={({ pressed }) => [
                      styles.chipFiltro,
                      activo && styles.chipFiltroActivo,
                      pressed && styles.chipFiltroPresionado,
                    ]}
                  >
                    <Text style={[styles.chipFiltroTexto, activo && styles.chipFiltroTextoActivo]}>
                      {opcion.titulo}
                    </Text>
                    <View style={[styles.contadorFiltro, activo && styles.contadorFiltroActivo]}>
                      <Text style={[styles.contadorFiltroTexto, activo && styles.contadorFiltroTextoActivo]}>
                        {cantidad}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
            <Text style={styles.resultadoFiltro}>
              {actividadesFiltradas.length === actividades.length
                ? 'Mostrando toda tu actividad'
                : `Mostrando ${actividadesFiltradas.length} de ${actividades.length} acciones`}
            </Text>
          </>
        ) : null}

        {cargando ? (
          <SkeletonActividades cantidad={4} />
        ) : actividades.length === 0 && !error ? (
          <EstadoVacio icono="activity" titulo="Todavía no hay actividad" detalle="Cuando publiques un viaje o solicites una reserva, vas a encontrar el registro acá." />
        ) : actividades.length > 0 && actividadesFiltradas.length === 0 ? (
          <EstadoVacio
            icono="filter"
            titulo="No hay resultados para este filtro"
            accionTitulo="Ver toda la actividad"
            onAccion={() => setFiltro('todas')}
          />
        ) : actividadesFiltradas.length > 0 ? (
          <View style={styles.lista}>
            {grupos.map(grupo => (
              <View key={grupo.clave} style={styles.grupo}>
                <View style={styles.encabezadoGrupo}>
                  <Text style={styles.tituloGrupo} accessibilityRole="header">{grupo.titulo}</Text>
                  <Text style={styles.cantidadGrupo}>
                    {grupo.actividades.length} {grupo.actividades.length === 1 ? 'acción' : 'acciones'}
                  </Text>
                </View>
                <View style={styles.listaGrupo}>
                  {grupo.actividades.map(actividad => {
                    const cancelada = categorizarActividad(actividad.tipo) === 'cancelacion';
                    return (
                      <View key={actividad.id} style={styles.fila}>
                        <View style={[styles.icono, cancelada && styles.iconoCancelacion]}>
                          <Icono
                            nombre={iconoActividad(actividad.tipo)}
                            tamano={18}
                            color={cancelada ? colors.danger : colors.primaryDark}
                          />
                        </View>
                        <View style={styles.detalle}>
                          <Text style={[styles.etiquetaTipo, cancelada && styles.etiquetaCancelacion]}>
                            {etiquetaActividad(actividad.tipo)}
                          </Text>
                          <Text style={styles.titulo}>{actividad.titulo}</Text>
                          {actividad.detalle ? <Text style={styles.descripcion}>{actividad.detalle}</Text> : null}
                          <View style={styles.fechaFila}>
                            <Icono nombre="clock" tamano={12} color={colors.textMuted} />
                            <Text style={styles.fecha}>{fechaLegible(actividad.creado)}</Text>
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            ))}
          </View>
        ) : null}

        {actividades.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: limpiando || cargando, busy: limpiando }}
            disabled={limpiando || cargando}
            onPress={limpiar}
            style={({ pressed }) => [{ minHeight: 48, alignItems: 'center', justifyContent: 'center' }, (pressed || limpiando || cargando) && { opacity: 0.5 }]}
          >
            <Text style={{ color: colors.danger, fontSize: fontSize.sm, fontWeight: '700' }}>
              {limpiando ? 'Limpiando…' : 'Limpiar mi actividad'}
            </Text>
          </Pressable>
        ) : null}
      </ScrollView>
      {renderDialogo}
      {renderToast}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  contenido: { flexGrow: 1, paddingBottom: spacing.xl },
  resumenActividad: {
    minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm, marginTop: spacing.sm,
    marginBottom: spacing.md, borderRadius: radius.lg, borderWidth: 1,
    borderColor: colors.primarySoftBorder, backgroundColor: colors.primarySoftSurface,
  },
  resumenIcono: { width: 46, height: 46, borderRadius: 16, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  resumenTextos: { flex: 1, minWidth: 0, gap: 1 },
  resumenCantidad: { color: colors.ink, fontSize: 23, lineHeight: 27, fontWeight: '800', fontVariant: ['tabular-nums'] },
  resumenDetalle: { color: colors.textMuted, fontSize: 12, lineHeight: 17, fontWeight: '600' },
  resumenIndicador: { minHeight: 34, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, borderRadius: 999, backgroundColor: colors.surface },
  resumenIndicadorTexto: { color: colors.primaryDark, fontSize: 11, fontWeight: '700' },
  tituloFiltros: { color: colors.ink, fontSize: 13, fontWeight: '700', marginBottom: spacing.sm },
  filtros: { flexDirection: 'row', gap: spacing.xs, paddingRight: spacing.md, paddingBottom: 2 },
  chipFiltro: {
    minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 7,
    paddingHorizontal: 12, borderRadius: radius.pill, borderWidth: 1,
    borderColor: colors.border, backgroundColor: colors.surface,
  },
  chipFiltroActivo: { backgroundColor: colors.primaryAction, borderColor: colors.primaryAction },
  chipFiltroPresionado: { opacity: 0.78, transform: [{ scale: 0.98 }] },
  chipFiltroTexto: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  chipFiltroTextoActivo: { color: colors.onPrimary },
  contadorFiltro: { minWidth: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5, backgroundColor: colors.primarySoft },
  contadorFiltroActivo: { backgroundColor: 'rgba(255,255,255,0.2)' },
  contadorFiltroTexto: { color: colors.primaryDark, fontSize: 11, lineHeight: 15, fontWeight: '800', fontVariant: ['tabular-nums'] },
  contadorFiltroTextoActivo: { color: colors.onPrimary },
  resultadoFiltro: { color: colors.textMuted, fontSize: 11, lineHeight: 16, marginTop: spacing.xs, marginBottom: spacing.md },
  lista: { gap: spacing.lg, marginTop: spacing.xs, marginBottom: spacing.lg },
  grupo: { gap: spacing.sm },
  encabezadoGrupo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
  tituloGrupo: { color: colors.ink, fontSize: 13, fontWeight: '800', letterSpacing: 0.1 },
  cantidadGrupo: { color: colors.textMuted, fontSize: 11, fontWeight: '600' },
  listaGrupo: { gap: spacing.sm },
  fila: {
    flexDirection: 'row', alignItems: 'flex-start', padding: spacing.md, gap: spacing.md,
    borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border,
    backgroundColor: colors.surface, shadowColor: colors.primaryDark, shadowOpacity: 0.035,
    shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 1,
  },
  icono: {
    width: 44, height: 44, borderRadius: 15, backgroundColor: colors.primarySoftSurface,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.primarySoftBorder,
  },
  iconoCancelacion: { backgroundColor: colors.dangerBg, borderColor: colors.dangerBorder },
  detalle: { flex: 1, minWidth: 0, gap: 5 },
  etiquetaTipo: {
    alignSelf: 'flex-start', overflow: 'hidden', color: colors.primaryDark,
    backgroundColor: colors.primarySoft, borderRadius: 999, paddingHorizontal: 9,
    paddingVertical: 3, fontSize: 11, lineHeight: 15, fontWeight: '800',
    letterSpacing: 0.25,
  },
  etiquetaCancelacion: { color: colors.danger, backgroundColor: colors.dangerBg },
  titulo: { fontSize: fontSize.md, lineHeight: 21, color: colors.ink, fontWeight: '700' },
  descripcion: { fontSize: fontSize.sm, color: colors.text, lineHeight: 20 },
  fechaFila: {
    flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3,
    paddingTop: 7, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border,
  },
  fecha: { flexShrink: 1, fontSize: 12, lineHeight: 16, color: colors.textMuted },
});
