// Archivo: mobile/src/presentation/components/inicio/RutasMasSolicitadasConductor.tsx
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../../../core/theme/theme';
import { useIdioma } from '../../context/IdiomaContext';
import { useServiciosInicio } from '../../hooks/useServiciosInicio';
import { Icono } from '../Icono';

interface Props {
  visible: boolean;
  onAbrirSolicitudes: () => void;
}

interface RutaSolicitada {
  clave: string;
  origen: string;
  destino: string;
  solicitudes: number;
  pasajeros: number;
}

function normalizarRuta(valor: string): string {
  return valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLocaleLowerCase('es-AR');
}

/** Resume la demanda activa de pasajeros que el backend ya filtra por la localidad del conductor. */
export function RutasMasSolicitadasConductor({ visible, onAbrirSolicitudes }: Props) {
  const { t } = useIdioma();
  const servicios = useServiciosInicio();
  const obtenerAlertasRuta = servicios.obtenerAlertasRuta;
  const [rutas, setRutas] = useState<RutaSolicitada[]>([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!visible) return;
    let vigente = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCargando(true);
    setError(false);

    void obtenerAlertasRuta('conductor')
      .then(respuesta => {
        if (!vigente) return;
        const solicitudes = Array.isArray(respuesta?.solicitudes) ? respuesta.solicitudes : [];
        const agrupadas = new Map<string, RutaSolicitada>();
        solicitudes
          .filter(solicitud => solicitud.estado === 'activa')
          .forEach(solicitud => {
            const origen = String(solicitud.origen ?? '').trim();
            const destino = String(solicitud.destino ?? '').trim();
            if (!origen || !destino) return;
            const clave = `${normalizarRuta(origen)}::${normalizarRuta(destino)}`;
            const actual = agrupadas.get(clave) ?? {
              clave,
              origen,
              destino,
              solicitudes: 0,
              pasajeros: 0,
            };
            actual.solicitudes += 1;
            actual.pasajeros += Math.max(1, Number(solicitud.cantidad_pasajeros) || 1);
            agrupadas.set(clave, actual);
          });
        const ordenadas = [...agrupadas.values()]
          .sort((a, b) => b.solicitudes - a.solicitudes || b.pasajeros - a.pasajeros || a.origen.localeCompare(b.origen))
          .slice(0, 3);
        setRutas(ordenadas);
      })
      .catch(() => {
        if (!vigente) return;
        setRutas([]);
        setError(true);
      })
      .finally(() => {
        if (vigente) setCargando(false);
      });

    return () => { vigente = false; };
  }, [visible, revision, obtenerAlertasRuta]);

  if (!visible) return null;

  const reintentar = () => setRevision(actual => actual + 1);
  const solicitudesTexto = (cantidad: number) => (cantidad === 1
    ? t('home.nearbyDemandRequestOne')
    : t('home.nearbyDemandRequestMany').replace('{count}', String(cantidad)));
  const pasajerosTexto = (cantidad: number) => (cantidad === 1
    ? t('home.nearbyDemandPassengerOne')
    : t('home.nearbyDemandPassengerMany').replace('{count}', String(cantidad)));

  return (
    <View style={styles.tarjeta}>
      <View style={styles.encabezado}>
        <View style={styles.iconoEncabezado}>
          <Icono nombre="map-pin" tamano={18} color={colors.primaryDark} />
        </View>
        <View style={styles.encabezadoTextos}>
          <Text accessibilityRole="header" style={styles.titulo}>{t('home.nearbyDemandTitle')}</Text>
          <Text style={styles.subtitulo}>{t('home.nearbyDemandSubtitle')}</Text>
        </View>
      </View>

      {cargando ? (
        <View style={styles.estado} accessibilityRole="progressbar">
          <ActivityIndicator size="small" color={colors.primaryAction} />
          <Text style={styles.estadoTexto}>{t('home.nearbyDemandLoading')}</Text>
        </View>
      ) : error ? (
        <View style={styles.estadoError} accessibilityRole="alert">
          <Text style={styles.estadoTexto}>{t('home.nearbyDemandError')}</Text>
          <Pressable accessibilityRole="button" onPress={reintentar} hitSlop={6}>
            <Text style={styles.accionTexto}>{t('home.nearbyDemandRetry')}</Text>
          </Pressable>
        </View>
      ) : rutas.length ? (
        <View style={styles.lista}>
          {rutas.map(ruta => (
            <Pressable
              key={ruta.clave}
              accessibilityRole="button"
              accessibilityLabel={`${ruta.origen} a ${ruta.destino}. ${solicitudesTexto(ruta.solicitudes)}. ${pasajerosTexto(ruta.pasajeros)}.`}
              accessibilityHint={t('home.nearbyDemandViewAll')}
              onPress={onAbrirSolicitudes}
              style={({ pressed }) => [styles.filaRuta, pressed && styles.filaRutaPresionada]}
            >
              <View style={styles.rutaTextos}>
                <Text numberOfLines={2} style={styles.ruta}>{ruta.origen} → {ruta.destino}</Text>
                <Text style={styles.detalle}>{solicitudesTexto(ruta.solicitudes)} · {pasajerosTexto(ruta.pasajeros)}</Text>
              </View>
              <Icono nombre="chevron-right" tamano={17} color={colors.textMuted} />
            </Pressable>
          ))}
        </View>
      ) : (
        <Text style={styles.estadoTexto}>{t('home.nearbyDemandEmpty')}</Text>
      )}

      {!cargando && !error && rutas.length ? (
        <Pressable
          accessibilityRole="button"
          onPress={onAbrirSolicitudes}
          style={({ pressed }) => [styles.verSolicitudes, pressed && styles.filaRutaPresionada]}
        >
          <Text style={styles.accionTexto}>{t('home.nearbyDemandViewAll')}</Text>
          <Icono nombre="arrow-right" tamano={16} color={colors.primaryDark} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tarjeta: {
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    gap: spacing.sm,
  },
  encabezado: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  iconoEncabezado: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  encabezadoTextos: { flex: 1, minWidth: 0, gap: 2 },
  titulo: { color: colors.ink, fontSize: fontSize.md, lineHeight: 20, fontWeight: '800' },
  subtitulo: { color: colors.textMuted, fontSize: 11, lineHeight: 16 },
  estado: { minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  estadoError: { minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  estadoTexto: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 19, flex: 1 },
  lista: { gap: 0 },
  filaRuta: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  filaRutaPresionada: { opacity: 0.72 },
  rutaTextos: { flex: 1, minWidth: 0, gap: 3 },
  ruta: { color: colors.ink, fontSize: 13, lineHeight: 18, fontWeight: '800' },
  detalle: { color: colors.textMuted, fontSize: 11, lineHeight: 15 },
  verSolicitudes: { minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: spacing.xs },
  accionTexto: { color: colors.primaryDark, fontSize: 12, lineHeight: 17, fontWeight: '800' },
});
