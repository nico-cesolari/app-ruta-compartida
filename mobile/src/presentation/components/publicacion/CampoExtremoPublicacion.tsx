// Archivo: mobile/src/presentation/components/publicacion/CampoExtremoPublicacion.tsx
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Evento } from '../../../modules/eventos';
import type { LocalidadArgentina } from '../../../modules/localidades';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import { Icono } from '../Icono';
import { LocalidadAutocomplete } from '../LocalidadAutocomplete';

type Extremo = 'origen' | 'destino';
type TipoExtremo = 'lugar' | 'evento';

interface Props {
  extremo: Extremo;
  tipo: TipoExtremo;
  evento: Evento | null;
  localidad: LocalidadArgentina | null;
  error?: string;
  onCambiarTipo: (extremo: Extremo, tipo: TipoExtremo) => void;
  onSeleccionarLocalidad: (extremo: Extremo, localidad: LocalidadArgentina | null) => void;
  onAbrirEventos: (extremo: Extremo) => void;
}

/** Controla un único extremo de la ruta: localidad o evento. */
export function CampoExtremoPublicacion({
  extremo,
  tipo,
  evento,
  localidad,
  error,
  onCambiarTipo,
  onSeleccionarLocalidad,
  onAbrirEventos,
}: Props) {
  const esOrigen = extremo === 'origen';
  const etiqueta = tipo === 'evento'
    ? esOrigen ? 'Evento de VUELTA (salís del evento)' : 'Evento de IDA (llegás al evento)'
    : esOrigen ? 'Origen' : 'Destino';

  return (
    <View style={styles.seccion}>
      <Text style={styles.etiqueta} accessibilityRole="header">{etiqueta}</Text>
      <View style={styles.tipos} accessibilityRole="radiogroup" accessibilityLabel={`Tipo de ${esOrigen ? 'origen' : 'destino'}`}>
        <OpcionTipo
          valor="lugar"
          etiqueta="Lugar"
          seleccionada={tipo === 'lugar'}
          onPress={() => onCambiarTipo(extremo, 'lugar')}
        />
        <OpcionTipo
          valor="evento"
          etiqueta="Evento"
          seleccionada={tipo === 'evento'}
          onPress={() => onCambiarTipo(extremo, 'evento')}
        />
      </View>

      {tipo === 'lugar' ? (
        <LocalidadAutocomplete
          placeholder={esOrigen ? 'Buscar localidad de salida' : 'Buscar localidad de llegada'}
          mostrarIcono={false}
          value={localidad}
          target={extremo}
          onSeleccionar={seleccion => onSeleccionarLocalidad(extremo, seleccion)}
        />
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={evento
            ? `Evento seleccionado: ${evento.nombre}, ${evento.ubicacion}. Cambiar evento.`
            : `Seleccionar evento para ${esOrigen ? 'el origen' : 'el destino'}`}
          accessibilityHint="Abre la lista de eventos disponibles."
          accessibilityState={{ selected: Boolean(evento) }}
          hitSlop={3}
          style={({ pressed }) => [styles.selectorEvento, pressed && styles.selectorEventoPresionado]}
          onPress={() => onAbrirEventos(extremo)}
        >
          <View style={styles.selectorEventoIconoContenedor}>
            <Icono nombre="calendar" tamano={18} color={colors.primaryDark} />
          </View>
          <View style={styles.selectorEventoTextos}>
            <Text style={styles.selectorEventoTitulo} numberOfLines={2}>
              {evento?.nombre ?? 'Seleccionar evento'}
            </Text>
            <Text style={styles.selectorEventoSubtitulo} numberOfLines={1}>
              {evento?.ubicacion ?? 'Elegí un evento como punto de la ruta'}
            </Text>
          </View>
          <Icono nombre="chevron-right" tamano={19} color={colors.textMuted} />
        </Pressable>
      )}

      {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
    </View>
  );
}

function OpcionTipo({
  valor,
  etiqueta: nombreOpcion,
  seleccionada,
  onPress,
}: {
  valor: TipoExtremo;
  etiqueta: string;
  seleccionada: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={nombreOpcion}
      accessibilityHint={seleccionada ? 'Opción seleccionada.' : `Cambiar a ${nombreOpcion.toLowerCase()}.`}
      accessibilityState={{ selected: seleccionada }}
      hitSlop={4}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tipo,
        seleccionada && styles.tipoActivo,
        pressed && styles.tipoPresionado,
      ]}
    >
      <Text style={[styles.tipoTexto, seleccionada && styles.tipoTextoActivo]}>
        {nombreOpcion}
      </Text>
      {seleccionada ? <Icono nombre="check" tamano={15} color={colors.primaryDark} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  seccion: { marginTop: spacing.md, padding: spacing.md, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, backgroundColor: colors.surface },
  etiqueta: { color: colors.ink, fontWeight: '800', fontSize: 14, lineHeight: 19, marginBottom: spacing.sm },
  tipos: { flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.sm, padding: 3, borderRadius: radius.md, backgroundColor: colors.background, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  tipo: { flex: 1, flexDirection: 'row', gap: spacing.xs, paddingHorizontal: spacing.sm, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm, backgroundColor: 'transparent' },
  tipoActivo: { backgroundColor: colors.primaryTint, borderWidth: 1, borderColor: colors.primary },
  tipoPresionado: { opacity: 0.78, transform: [{ scale: 0.985 }] },
  tipoTexto: { color: colors.textMuted, fontSize: 13, fontWeight: '700' },
  tipoTextoActivo: { color: colors.primaryDark },
  selectorEvento: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderRadius: radius.md, padding: spacing.sm, marginBottom: spacing.xs, minHeight: 66, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border },
  selectorEventoPresionado: { opacity: 0.76, transform: [{ scale: 0.99 }] },
  selectorEventoIconoContenedor: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  selectorEventoTextos: { flex: 1, minWidth: 0, gap: 3 },
  selectorEventoTitulo: { color: colors.ink, fontSize: 14, lineHeight: 19, fontWeight: '700' },
  selectorEventoSubtitulo: { color: colors.textMuted, fontSize: 11, lineHeight: 15, fontWeight: '500' },
  error: { color: colors.danger, fontSize: 12, lineHeight: 17, fontWeight: '600', marginTop: spacing.xs },
});
