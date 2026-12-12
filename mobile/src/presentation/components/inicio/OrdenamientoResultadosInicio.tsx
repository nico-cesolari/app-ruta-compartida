// Archivo: mobile/src/presentation/components/inicio/OrdenamientoResultadosInicio.tsx
/**
 * Responsabilidad: permite ordenar la lista de viajes por salida, precio o valoración.
 * Mantiene la indicación accesible del sentido aplicado.
 */
import { ArrowDown, ArrowUp, Award, ChevronDown, ChevronUp, Star } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/design-system';

export type CriterioOrdenamientoInicio = 'recomendado' | 'salida' | 'precio' | 'valoracion';
export type DireccionesOrdenamientoInicio = Record<Exclude<CriterioOrdenamientoInicio, 'recomendado'>, 'asc' | 'desc'>;

interface Props {
  criterio: CriterioOrdenamientoInicio;
  direcciones: DireccionesOrdenamientoInicio;
  onCambiar: (criterio: CriterioOrdenamientoInicio) => void;
}

const OPCIONES: { valor: CriterioOrdenamientoInicio; etiqueta: string; etiquetaCompacta: string }[] = [
  { valor: 'recomendado', etiqueta: 'Recomendados', etiquetaCompacta: 'Recom.' },
  { valor: 'salida', etiqueta: 'Salida', etiquetaCompacta: 'Salida' },
  { valor: 'precio', etiqueta: 'Precio', etiquetaCompacta: 'Precio' },
  { valor: 'valoracion', etiqueta: 'Valoración', etiquetaCompacta: 'Valorac.' },
];

function textoDireccion(
  criterio: CriterioOrdenamientoInicio,
  direccion: 'asc' | 'desc' = 'asc',
): string {
  if (criterio === 'recomendado') return 'Mejores viajes';
  if (criterio === 'precio') return direccion === 'asc' ? 'Menor precio' : 'Mayor precio';
  if (criterio === 'valoracion') return direccion === 'asc' ? 'Menor valoración' : 'Mayor valoración';
  return direccion === 'asc' ? 'Salidas más tempranas' : 'Salidas más tardías';
}

export function OrdenamientoResultadosInicio({
  criterio,
  direcciones,
  onCambiar,
}: Props) {
  const direccionActiva = criterio === 'recomendado' ? 'asc' : direcciones[criterio];
  const [expandido, setExpandido] = useState(false);

  return (
    <View style={styles.contenedor} accessibilityLabel="Orden de los viajes">
      <View style={styles.filaCompacta}>
        <View style={styles.etiquetaGrupo}>
          <Text style={styles.titulo}>Ordenar por</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={expandido ? 'Ocultar opciones para ordenar' : 'Cambiar orden de los viajes'}
          accessibilityState={{ expanded: expandido }}
          onPress={() => setExpandido(actual => !actual)}
          style={({ pressed }) => [styles.selectorActual, pressed && styles.opcionPresionada]}
        >
          {criterio === 'recomendado'
            ? <Award size={14} color={colors.primaryDark} strokeWidth={2.1} />
            : criterio === 'precio'
              ? (direccionActiva === 'asc'
                ? <ArrowUp size={14} color={colors.primaryDark} />
                : <ArrowDown size={14} color={colors.primaryDark} />)
              : criterio === 'valoracion'
                ? <Star size={14} color={colors.primaryDark} strokeWidth={2.1} />
                : (direccionActiva === 'asc'
                  ? <ArrowUp size={14} color={colors.primaryDark} />
                  : <ArrowDown size={14} color={colors.primaryDark} />)}
          <Text numberOfLines={1} style={styles.selectorActualTexto}>
            {OPCIONES.find(opcion => opcion.valor === criterio)?.etiqueta ?? 'Recomendados'}
          </Text>
          {expandido
            ? <ChevronUp size={15} color={colors.primaryDark} />
            : <ChevronDown size={15} color={colors.primaryDark} />}
        </Pressable>
      </View>
      {expandido ? (
        <View
          style={styles.opciones}
          accessibilityRole="radiogroup"
          accessibilityLabel="Ordenar los viajes por"
        >
          {OPCIONES.map(opcion => {
            const activa = criterio === opcion.valor;
            const direccion = opcion.valor === 'recomendado' ? 'asc' : direcciones[opcion.valor];
            return (
              <Pressable
                key={opcion.valor}
                accessibilityLabel={opcion.valor === 'recomendado'
                  ? `Ordenar por ${opcion.etiqueta}${activa ? ', seleccionado' : ''}`
                  : `Ordenar por ${opcion.etiqueta}, ${direccion === 'asc' ? 'ascendente' : 'descendente'}${activa ? ', seleccionado' : ''}`}
                accessibilityRole="radio"
                accessibilityState={{ selected: activa }}
                accessibilityHint={opcion.valor === 'recomendado'
                  ? 'Prioriza precio, reputación del conductor y asientos disponibles.'
                  : activa
                    ? `Orden actual: ${textoDireccion(opcion.valor, direccion)}. Volvé a tocar para invertirlo.`
                    : `Aplicar orden por ${opcion.etiqueta.toLowerCase()}`}
                hitSlop={6}
                onPress={() => {
                  onCambiar(opcion.valor);
                  setExpandido(true);
                }}
                style={({ pressed }) => [
                  styles.opcion,
                  activa && styles.opcionActiva,
                  pressed && styles.opcionPresionada,
                ]}
              >
                <Text numberOfLines={1} style={[styles.opcionTexto, activa && styles.opcionTextoActiva]}>
                  {opcion.etiquetaCompacta}
                </Text>
                {opcion.valor === 'recomendado' ? (
                  <Award size={12} color={activa ? colors.primaryDark : colors.textMuted} />
                ) : opcion.valor === 'valoracion'
                  ? <Star size={12} color={activa ? colors.primaryDark : colors.textMuted} />
                  : direccion === 'asc'
                    ? <ArrowUp size={12} color={activa ? colors.primaryDark : colors.textMuted} />
                    : <ArrowDown size={12} color={activa ? colors.primaryDark : colors.textMuted} />}
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { marginBottom: spacing.xs, overflow: 'visible' },
  filaCompacta: { minHeight: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  etiquetaGrupo: { flex: 1, minWidth: 0, gap: 1 },
  titulo: { color: colors.textMuted, fontSize: 11, lineHeight: 14, fontWeight: '700' },
  textoDireccion: { color: colors.ink, fontSize: 12, lineHeight: 16, fontWeight: '800' },
  selectorActual: { minHeight: 34, maxWidth: '56%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: spacing.sm, borderRadius: radius.md, backgroundColor: colors.primarySoft },
  selectorActualTexto: { flexShrink: 1, color: colors.primaryDark, fontSize: 12, lineHeight: 16, fontWeight: '800' },
  opciones: { width: '100%', minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 4, paddingTop: spacing.xs, paddingBottom: spacing.sm },
  opcion: { flex: 1, minWidth: 0, minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, paddingHorizontal: 4, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  opcionActiva: { borderColor: colors.primaryAction, backgroundColor: colors.primarySoft },
  opcionPresionada: { opacity: 0.76 },
  opcionTexto: { flexShrink: 1, color: colors.textMuted, fontSize: 10, lineHeight: 13, fontWeight: '700' },
  opcionTextoActiva: { color: colors.primaryDark, fontWeight: '800' },
});
