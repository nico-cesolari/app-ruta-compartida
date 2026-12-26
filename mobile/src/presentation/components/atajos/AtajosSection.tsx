// Archivo: mobile/src/presentation/components/atajos/AtajosSection.tsx
import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import ReanimatedAnimated, { FadeInDown } from 'react-native-reanimated';
import { colors, spacing } from '../../../core/theme/theme';
import { AtajoCard } from './AtajoCard';
import {
  ATAJOS_POR_MODO,
  CATALOGO_EXTRA_POR_MODO,
  migrarAtajosGuardados,
  CATALOGO_ATAJOS,
  MAXIMO_ATAJOS,
  normalizarAtajos,
  filtrarAtajosPorEstadoRol,
  type IdAtajo,
  type ModoAtajos,
} from './configuracionAtajos';

type EstadoDisponibilidad = { habilitado: boolean; motivo?: string; requiereBackend?: boolean };
export type DisponibilidadAtajos = Partial<Record<IdAtajo, EstadoDisponibilidad>>;

interface Props {
  modo: ModoAtajos;
  usuarioId: string;
  disponibilidad?: DisponibilidadAtajos;
  mostrarHabilitarConductor?: boolean;
  destacarAtajo?: IdAtajo;
  atajoEnCurso?: IdAtajo;
  onAbrirAtajo: (id: IdAtajo) => void;
}

const CLAVE_ATAJOS = '@ruta-compartida/atajos-v5';
const CLAVE_ATAJOS_ANTERIOR_V3 = '@ruta-compartida/atajos-v3';
const CLAVE_ATAJOS_ANTERIOR_V2 = '@ruta-compartida/atajos-v2';
const CLAVE_ATAJOS_ANTERIOR_V1 = '@ruta-compartida/atajos-v1';

function registrarAnalitica(evento: string, datos: Record<string, string | number>) {
  // Instrumentación local sin datos personales. El envío centralizado requiere un servicio de analítica.
  if (__DEV__) console.info('[Ruta Compartida][atajos]', { evento, ...datos });
}

function AtajosSectionComponent({
  modo,
  usuarioId,
  disponibilidad = {},
  mostrarHabilitarConductor = true,
  destacarAtajo,
  atajoEnCurso,
  onAbrirAtajo,
}: Props) {
  const { width: anchoVentana } = useWindowDimensions();
  const [anchoContenido, setAnchoContenido] = useState(0);
  const [ids, setIds] = useState<IdAtajo[]>(ATAJOS_POR_MODO[modo]);
  const [claveCargada, setClaveCargada] = useState<string | null>(null);

  const claveStorage = `${CLAVE_ATAJOS}:${encodeURIComponent(usuarioId)}:${modo}`;
  const claveStorageAnteriorV3 = `${CLAVE_ATAJOS_ANTERIOR_V3}:${encodeURIComponent(usuarioId)}:${modo}`;
  const claveStorageAnteriorV2 = `${CLAVE_ATAJOS_ANTERIOR_V2}:${encodeURIComponent(usuarioId)}:${modo}`;
  const claveStorageAnteriorV1 = `${CLAVE_ATAJOS_ANTERIOR_V1}:${encodeURIComponent(usuarioId)}:${modo}`;
  // Dos columnas dan espacio real a los nombres y evitan que los accesos queden
  // comprimidos en el centro; en tablet se aprovecha el ancho con tres columnas.
  const columnas = anchoVentana >= 700 ? 3 : 2;
  const separacion = spacing.sm;
  const anchoTarjeta = anchoContenido > 0
    ? (anchoContenido - spacing.xs * 2 - separacion * (columnas - 1)) / columnas
    : (anchoVentana - spacing.md * 2 - spacing.xs * 2 - separacion * (columnas - 1)) / columnas;

  useEffect(() => {
    let vigente = true;
    Promise.all([
      AsyncStorage.getItem(claveStorage),
      AsyncStorage.getItem(claveStorageAnteriorV3),
      AsyncStorage.getItem(claveStorageAnteriorV2),
      AsyncStorage.getItem(claveStorageAnteriorV1),
    ])
      .then(([valorActual, valorAnteriorV3, valorAnteriorV2, valorAnteriorV1]) => {
        if (!vigente) return;
        const valor = valorActual ?? valorAnteriorV3 ?? valorAnteriorV2 ?? valorAnteriorV1;
        if (!valor) {
          setIds(ATAJOS_POR_MODO[modo]);
          return;
        }
        const decodificado: unknown = JSON.parse(valor);
        const validados = Array.isArray(decodificado)
          ? normalizarAtajos(decodificado.filter((item): item is string => typeof item === 'string'), modo)
          : [];
        // Completa una única vez los nuevos accesos que reemplazan destinos duplicados.
        const migrados = valorActual
          ? validados
          : migrarAtajosGuardados(validados, modo);
        const configuracionFinal = migrados.length > 0 ? migrados : ATAJOS_POR_MODO[modo];
        setIds(configuracionFinal);
        if (!valorActual || JSON.stringify(configuracionFinal) !== valorActual) {
          void AsyncStorage.setItem(claveStorage, JSON.stringify(configuracionFinal)).catch(() => undefined);
        }
      })
      .catch(() => {
        if (vigente) setIds(ATAJOS_POR_MODO[modo]);
      })
      .finally(() => {
        if (vigente) setClaveCargada(claveStorage);
      });
    return () => { vigente = false; };
  }, [claveStorage, claveStorageAnteriorV1, claveStorageAnteriorV2, claveStorageAnteriorV3, modo]);

  const idsVisibles = useMemo(
    () => filtrarAtajosPorEstadoRol(normalizarAtajos(ids, modo), mostrarHabilitarConductor),
    [ids, modo, mostrarHabilitarConductor],
  );

  const idsParaMostrar = useMemo(() => {
    let orden = idsVisibles;
    if (atajoEnCurso && CATALOGO_EXTRA_POR_MODO[modo].includes(atajoEnCurso) && !orden.includes(atajoEnCurso)) {
      orden = [atajoEnCurso, ...orden.slice(0, MAXIMO_ATAJOS - 1)];
    }
    const prioridad = destacarAtajo ?? atajoEnCurso;
    if (!prioridad || !orden.includes(prioridad)) return orden;
    return [prioridad, ...orden.filter(id => id !== prioridad)];
  }, [idsVisibles, destacarAtajo, atajoEnCurso]);

  const tocarAtajo = useCallback((id: IdAtajo, posicion: number) => {
    registrarAnalitica('atajo_tocado', { id, modo, posicion: posicion + 1 });
    const estado = disponibilidad[id];
    if (estado?.habilitado === false) {
      Alert.alert(
        CATALOGO_ATAJOS[id].etiqueta,
        estado.motivo || 'Esta función todavía no está disponible.',
      );
      return;
    }
    onAbrirAtajo(id);
  }, [disponibilidad, modo, onAbrirAtajo]);

  const manejadoresAtajos = useMemo(
    () => new Map(idsParaMostrar.map((id, indice) => [id, () => tocarAtajo(id, indice)])),
    [idsParaMostrar, tocarAtajo],
  );

  const skeleton = claveCargada !== claveStorage;

  return (
    <ReanimatedAnimated.View
      entering={FadeInDown.duration(200)}
      style={styles.contenedor}
      onLayout={evento => {
        const nuevoAncho = evento.nativeEvent.layout.width;
        if (Math.abs(nuevoAncho - anchoContenido) > 1) setAnchoContenido(nuevoAncho);
      }}
    >
      <View style={styles.encabezado}>
        <View style={styles.encabezadoAcento} />
        <Text accessibilityRole="header" style={styles.titulo}>Tus atajos</Text>
      </View>

      {skeleton ? (
        <View style={styles.grilla}>
          {Array.from({ length: ATAJOS_POR_MODO[modo].length }).map((_, indice) => (
            <View key={indice} style={[styles.skeleton, { width: anchoTarjeta }]} />
          ))}
        </View>
      ) : (
        <View style={styles.grilla}>
          {idsParaMostrar.map((id, indice) => {
            const config = CATALOGO_ATAJOS[id];
            const estado = disponibilidad[id];
            return (
              <AtajoCard
                key={id}
                etiqueta={config.etiqueta}
                icono={config.icono}
                ancho={anchoTarjeta}
                deshabilitado={estado?.habilitado === false}
                motivoDeshabilitado={estado?.motivo}
                onPress={manejadoresAtajos.get(id) ?? (() => tocarAtajo(id, indice))}
              />
            );
          })}
        </View>
      )}

      {!skeleton && idsVisibles.length === 0 ? (
        <Text style={styles.errorVacio}>No pudimos mostrar tus atajos. Volvé a abrir esta sección.</Text>
      ) : null}

    </ReanimatedAnimated.View>
  );
}

export const AtajosSection = memo(AtajosSectionComponent);

const styles = StyleSheet.create({
  contenedor: { marginTop: spacing.sm, marginBottom: spacing.md, gap: spacing.sm, paddingHorizontal: spacing.xs },
  encabezado: { minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  encabezadoAcento: { width: 4, height: 25, borderRadius: 2, backgroundColor: colors.primaryAction },
  titulo: { color: colors.ink, fontSize: 17, lineHeight: 22, fontWeight: '800', letterSpacing: -0.3 },
  grilla: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start', alignItems: 'stretch', gap: spacing.sm, paddingTop: spacing.xs },
  skeleton: { height: 76, borderRadius: 15, backgroundColor: colors.border, opacity: 0.48 },
  errorVacio: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
});
