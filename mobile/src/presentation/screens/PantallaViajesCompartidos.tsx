// Archivo: mobile/src/presentation/screens/PantallaViajesCompartidos.tsx
/** Presenta en la app los viajes que llegaron mediante un enlace compartido. */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, radius, shadow, spacing } from '../../core/theme/theme';
import type { ViajeCompartidoPublicoDto } from '../../modules/viajes';
import { useServiciosViajesCompartidos } from '../hooks/useServiciosViajesCompartidos';
import { Avatar } from '../components/Avatar';
import { BotonAccion } from '../components/BotonAccion';
import { Icono } from '../components/Icono';
import { ScreenContainer } from '../components/ScreenContainer';
import { formatearPrecio, formatearFechaHoraRuta } from '../../core/utils/formato';
import { normalizarIdsViajesCompartidos } from '../../core/utils/enlacesViajesCompartidos';

interface Props {
  ids: string[];
  onCerrar: () => void;
}

function fechaSalida(viaje: ViajeCompartidoPublicoDto): string {
  const fecha = new Date(viaje.fecha_salida);
  return Number.isNaN(fecha.getTime()) ? 'Fecha a confirmar' : formatearFechaHoraRuta(fecha);
}

function TarjetaViajeCompartido({ viaje }: { viaje: ViajeCompartidoPublicoDto }) {
  return (
    <View style={styles.tarjeta}>
      <View style={styles.estadoFila}>
        <View style={[styles.estado, viaje.estado === 'completo' && styles.estadoCompleto]}>
          <View style={[styles.estadoPunto, viaje.estado === 'completo' && styles.estadoPuntoCompleto]} />
          <Text style={[styles.estadoTexto, viaje.estado === 'completo' && styles.estadoTextoCompleto]}>
            {viaje.estado === 'completo' ? 'COMPLETO' : 'PUBLICADO'}
          </Text>
        </View>
        <Text style={styles.fecha}>{fechaSalida(viaje)}</Text>
      </View>

      <View style={styles.ruta}>
        <View style={styles.conector}>
          <View style={styles.marcadorOrigen} />
          <View style={styles.lineaConector} />
          <View style={styles.marcadorDestino} />
        </View>
        <View style={styles.localidades}>
          <View style={styles.localidad}>
            <Text style={styles.etiqueta}>ORIGEN</Text>
            <Text style={styles.localidadNombre}>{viaje.origen}</Text>
          </View>
          <View style={styles.localidad}>
            <Text style={styles.etiqueta}>DESTINO</Text>
            <Text style={styles.localidadNombre}>{viaje.destino}</Text>
          </View>
        </View>
      </View>

      <View style={styles.datos}>
        <View style={styles.dato}>
          <Text style={styles.etiqueta}>PRECIO POR PLAZA</Text>
          <Text style={styles.precio}>
            {Number(viaje.precio_por_asiento) === 0
              ? 'GRATIS'
              : formatearPrecio(viaje.precio_por_asiento, viaje.moneda_codigo ?? 'ARS', viaje.moneda_decimales ?? 0)}
          </Text>
        </View>
        <View style={styles.dato}>
          <Text style={styles.etiqueta}>PLAZAS DISPONIBLES</Text>
          <Text style={styles.valor}>{viaje.asientos_disponibles} de {viaje.asientos_totales}</Text>
        </View>
      </View>

      <View style={styles.conductor}>
        <Avatar
          nombre={viaje.conductor_nombre?.trim() || 'Conductor de Ruta Compartida'}
          foto={viaje.conductor_foto ?? undefined}
          tamano={38}
        />
        <View style={styles.conductorDatos}>
          <Text style={styles.etiqueta}>CONDUCTOR</Text>
          <Text style={styles.conductorNombre}>{viaje.conductor_nombre || 'Conductor de Ruta Compartida'}</Text>
          {viaje.conductor_verificado ? <Text style={styles.verificado}>Perfil verificado</Text> : null}
        </View>
        {viaje.vehiculo_marca_modelo ? (
          <Text style={styles.vehiculo} numberOfLines={2}>{viaje.vehiculo_marca_modelo}</Text>
        ) : null}
      </View>
      {viaje.descripcion ? <Text style={styles.descripcion}>{viaje.descripcion}</Text> : null}
    </View>
  );
}

/** La ficha se consulta públicamente y no requiere iniciar sesión para ver los datos compartidos. */
export function ViajesCompartidosScreen({ ids, onCerrar }: Props) {
  const { obtenerViajesCompartidosPublicos } = useServiciosViajesCompartidos();
  const [viajes, setViajes] = useState<ViajeCompartidoPublicoDto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const idsNormalizados = useMemo(() => normalizarIdsViajesCompartidos(ids), [ids]);
  // Una clave de contenido evita repetir consultas cuando el router reconstruye el array de IDs.
  const claveIds = JSON.stringify(idsNormalizados);
  const montadaRef = useRef(false);
  const versionConsultaRef = useRef(0);

  useEffect(() => {
    montadaRef.current = true;
    return () => {
      montadaRef.current = false;
      versionConsultaRef.current += 1;
    };
  }, []);

  const cargar = useCallback(async () => {
    const version = ++versionConsultaRef.current;
    const idsConsulta = JSON.parse(claveIds) as string[];
    setError(null);
    setViajes([]);

    if (idsConsulta.length === 0) {
      setCargando(false);
      return;
    }

    setCargando(true);
    try {
      const respuesta = await obtenerViajesCompartidosPublicos(idsConsulta);
      if (!montadaRef.current || version !== versionConsultaRef.current) return;
      setViajes(Array.isArray(respuesta) ? respuesta : []);
    } catch (cause) {
      if (!montadaRef.current || version !== versionConsultaRef.current) return;
      setError(cause instanceof Error ? cause.message : 'No se pudieron cargar los viajes compartidos.');
    } finally {
      if (montadaRef.current && version === versionConsultaRef.current) {
        setCargando(false);
      }
    }
  }, [claveIds, obtenerViajesCompartidosPublicos]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  return (
    <ScreenContainer>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.contenido}
      >
        <View style={styles.cabecera}>
          <Pressable accessibilityRole="button" accessibilityLabel="Cerrar viajes compartidos"
            onPress={onCerrar} style={({ pressed }) => [styles.volver, pressed && styles.presionado]}>
            <Icono nombre="arrow-left" tamano={19} color={colors.primaryDark} />
          </Pressable>
          <View style={styles.cabeceraTexto}>
            <Text style={styles.eyebrow}>RUTA COMPARTIDA</Text>
            <Text accessibilityRole="header" style={styles.titulo}>
              {idsNormalizados.length === 0 ? 'Enlace sin viajes' : idsNormalizados.length === 1 ? 'Te compartieron un viaje' : 'Te compartieron viajes'}
            </Text>
            <Text style={styles.subtitulo}>
              {idsNormalizados.length === 0 ? 'El enlace no contiene identificadores de viajes válidos.' : idsNormalizados.length === 1 ? 'Estos son los detalles del recorrido.' : 'Revisá los recorridos y elegí el que te sirva.'}
            </Text>
          </View>
          <View style={styles.marca}><Icono nombre="navigation" tamano={21} color={colors.primaryDark} /></View>
        </View>

        {cargando ? (
          <View style={styles.estadoCarga}>
            <ActivityIndicator color={colors.primary} size="large" />
            <Text style={styles.estadoTextoSecundario}>Cargando viajes compartidos…</Text>
          </View>
        ) : null}

        {error ? (
          <View style={styles.error}>
            <Icono nombre="alert-circle" tamano={21} color={colors.danger} />
            <Text style={styles.errorTexto}>{error}</Text>
            <BotonAccion label="Reintentar" variante="secundario" compacto onPress={() => { void cargar(); }} />
          </View>
        ) : null}

        {!cargando && !error && viajes.length === 0 ? (
          <View style={styles.vacio}>
            <Icono nombre="map-pin" tamano={19} color={colors.primaryDark} />
            <Text style={styles.vacioTitulo}>{idsNormalizados.length === 0 ? 'No hay viajes para mostrar' : 'Estos viajes ya no están disponibles'}</Text>
            <Text style={styles.estadoTextoSecundario}>
              {idsNormalizados.length === 0
                ? 'Pedile a quien te compartió el enlace que vuelva a enviarlo.'
                : 'Pueden haber sido cancelados o cerrados por el conductor.'}
            </Text>
          </View>
        ) : null}

        {viajes.map(viaje => <TarjetaViajeCompartido key={viaje.id} viaje={viaje} />)}

        <View style={styles.pie}>
          <Icono nombre="shield" tamano={16} color={colors.success} />
          <Text style={styles.pieTexto}>Estás viendo información pública del viaje. Los datos privados del conductor no se comparten.</Text>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  contenido: { paddingTop: spacing.sm, paddingBottom: spacing.xl + 40, gap: spacing.md },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
  volver: { width: 42, height: 42, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  presionado: { opacity: 0.72 },
  cabeceraTexto: { flex: 1, minWidth: 0, gap: 3 },
  eyebrow: { color: colors.primaryDark, fontSize: 11, lineHeight: 15, fontWeight: '900', letterSpacing: 1 },
  titulo: { color: colors.ink, fontSize: 20, lineHeight: 26, fontWeight: '800', letterSpacing: -0.5 },
  subtitulo: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
  marca: { width: 42, height: 42, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  tarjeta: { padding: spacing.md, borderRadius: 19, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, gap: spacing.md, ...shadow.card },
  estadoFila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: spacing.xs },
  estado: { minHeight: 24, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 9, borderRadius: radius.pill, backgroundColor: colors.successBg },
  estadoCompleto: { backgroundColor: colors.warningBg },
  estadoPunto: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.success },
  estadoPuntoCompleto: { backgroundColor: colors.warning },
  estadoTexto: { color: colors.success, fontSize: 11, fontWeight: '900', letterSpacing: .5 },
  estadoTextoCompleto: { color: colors.warning, fontSize: 11, fontWeight: '900' },
  fecha: { color: colors.textMuted, fontSize: 11, fontWeight: '700', textTransform: 'capitalize' },
  ruta: { flexDirection: 'row', gap: spacing.sm },
  conector: { width: 12, alignItems: 'center', paddingVertical: 4 },
  marcadorOrigen: { width: 9, height: 9, borderRadius: 5, borderWidth: 2, borderColor: colors.primaryAction, backgroundColor: colors.surface },
  lineaConector: { flex: 1, minHeight: 27, width: 2, backgroundColor: colors.border },
  marcadorDestino: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.primaryDark },
  localidades: { flex: 1, gap: spacing.md },
  localidad: { gap: 4 },
  etiqueta: { color: colors.textMuted, fontSize: 11, lineHeight: 15, fontWeight: '900', letterSpacing: .7 },
  localidadNombre: { color: colors.ink, fontSize: 17, lineHeight: 22, fontWeight: '800' },
  datos: { flexDirection: 'row', gap: spacing.sm, paddingVertical: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  dato: { flex: 1, minWidth: 0, gap: 5 },
  precio: { color: colors.success, fontSize: 15, fontWeight: '900' },
  valor: { color: colors.ink, fontSize: 14, fontWeight: '800' },
  conductor: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  conductorDatos: { flex: 1, minWidth: 0, gap: 3 },
  conductorNombre: { color: colors.ink, fontSize: 12, fontWeight: '800' },
  verificado: { color: colors.success, fontSize: 11, fontWeight: '700' },
  vehiculo: { maxWidth: '38%', color: colors.textMuted, fontSize: 11, lineHeight: 14, fontWeight: '700', textAlign: 'right' },
  descripcion: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  estadoCarga: { minHeight: 160, alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  estadoTextoSecundario: { color: colors.textMuted, fontSize: 12, lineHeight: 18, textAlign: 'center' },
  error: { padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.dangerBg, gap: spacing.sm, alignItems: 'center' },
  errorTexto: { color: colors.danger, fontSize: 12, textAlign: 'center' },
  vacio: { padding: spacing.xl, alignItems: 'center', gap: spacing.sm, borderRadius: radius.lg, backgroundColor: colors.surface },
  vacioTitulo: { color: colors.ink, fontSize: 15, lineHeight: 20, fontWeight: '800', textAlign: 'center' },
  pie: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs, marginTop: spacing.sm },
  pieTexto: { flex: 1, color: colors.textMuted, fontSize: 11, lineHeight: 15 },
});
