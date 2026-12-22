// Archivo: mobile/src/presentation/components/publicacion/PasoRutaPublicacion.tsx
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Evento } from '../../../modules/eventos';
import type { LocalidadArgentina } from '../../../modules/localidades';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import { CalendarPicker } from '../CalendarPicker';
import { Icono } from '../Icono';
import { CampoExtremoPublicacion } from './CampoExtremoPublicacion';

type TipoExtremo = 'lugar' | 'evento';
type Extremo = 'origen' | 'destino';

interface Props {
  fecha: string;
  errorFecha?: string;
  hora: string;
  errorHora?: string;
  origenTipo: TipoExtremo;
  destinoTipo: TipoExtremo;
  origenLocalidad: LocalidadArgentina | null;
  destinoLocalidad: LocalidadArgentina | null;
  origenEvento: Evento | null;
  destinoEvento: Evento | null;
  errorOrigen?: string;
  errorDestino?: string;
  onCambiarFecha: (fecha: string) => void;
  onAbrirHora: () => void;
  onCambiarTipo: (extremo: Extremo, tipo: TipoExtremo) => void;
  onSeleccionarLocalidad: (extremo: Extremo, localidad: LocalidadArgentina | null) => void;
  onAbrirEventos: (extremo: Extremo) => void;
  onIntercambiar: () => void;
}

/** Presenta los datos de salida y los dos extremos de una ruta. */
export function PasoRutaPublicacion({
  fecha,
  errorFecha,
  hora,
  errorHora,
  origenTipo,
  destinoTipo,
  origenLocalidad,
  destinoLocalidad,
  origenEvento,
  destinoEvento,
  errorOrigen,
  errorDestino,
  onCambiarFecha,
  onAbrirHora,
  onCambiarTipo,
  onSeleccionarLocalidad,
  onAbrirEventos,
  onIntercambiar,
}: Props) {
  const partesHoy = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Argentina/Cordoba',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const parte = (tipo: string) => partesHoy.find(item => item.type === tipo)?.value ?? '';
  const fechaMinima = `${parte('year')}-${parte('month')}-${parte('day')}`;
  return (
    <View>
      <CampoExtremoPublicacion
        extremo="origen"
        tipo={origenTipo}
        evento={origenEvento}
        localidad={origenLocalidad}
        error={errorOrigen}
        onCambiarTipo={onCambiarTipo}
        onSeleccionarLocalidad={onSeleccionarLocalidad}
        onAbrirEventos={onAbrirEventos}
      />
      <View style={styles.intercambiarFila}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Intercambiar origen y destino"
          accessibilityHint="Invierte los dos extremos del recorrido."
          onPress={onIntercambiar}
          disabled={!(origenLocalidad || origenEvento) || !(destinoLocalidad || destinoEvento)}
          style={({ pressed }) => [
            styles.intercambiar,
            (!(origenLocalidad || origenEvento) || !(destinoLocalidad || destinoEvento)) && styles.intercambiarDeshabilitado,
            pressed && styles.intercambiarPresionado,
          ]}
        >
          <Icono nombre="repeat" tamano={15} color={colors.primaryDark} />
          <Text style={styles.intercambiarTexto}>Invertir origen y destino</Text>
        </Pressable>
      </View>
      <CampoExtremoPublicacion
        extremo="destino"
        tipo={destinoTipo}
        evento={destinoEvento}
        localidad={destinoLocalidad}
        error={errorDestino}
        onCambiarTipo={onCambiarTipo}
        onSeleccionarLocalidad={onSeleccionarLocalidad}
        onAbrirEventos={onAbrirEventos}
      />
      <View style={styles.programacion}>
        <View style={styles.programacionCabecera}>
          <View style={styles.programacionIcono}>
            <Icono nombre="calendar" tamano={18} color={colors.primaryDark} />
          </View>
          <View style={styles.programacionTextos}>
            <Text style={styles.programacionTitulo}>Fecha y hora de salida</Text>
          </View>
        </View>
        <Text style={styles.etiqueta}>Fecha</Text>
        <CalendarPicker
          fecha={fecha}
          permitirRango={false}
          minDate={fechaMinima}
          placeholder="Elegir fecha"
          onChange={seleccion => onCambiarFecha(seleccion.fecha)}
        />
        {errorFecha ? <ErrorCampo>{errorFecha}</ErrorCampo> : null}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Hora de salida: ${hora}`}
          accessibilityHint="Abre el selector para cambiar la hora de salida."
          hitSlop={4}
          onPress={onAbrirHora}
          style={[styles.selectorHora, errorHora ? styles.selectorHoraError : null]}
        >
          <View style={styles.horaIcono}>
            <Icono nombre="clock" tamano={17} color={colors.primaryDark} />
          </View>
          <View style={styles.horaTextos}>
            <Text style={styles.horaEtiqueta}>HORA</Text>
            <Text style={styles.hora}>{hora} hs</Text>
          </View>
          <Icono nombre="chevron-right" tamano={19} color={colors.textMuted} />
        </Pressable>
        {errorHora ? <ErrorCampo>{errorHora}</ErrorCampo> : null}
      </View>
    </View>
  );
}

function ErrorCampo({ children }: { children: React.ReactNode }) {
  return <Text style={styles.error} accessibilityRole="alert">{children}</Text>;
}

const styles = StyleSheet.create({
  intercambiarFila: { alignItems: 'flex-end', marginTop: -spacing.xs, marginBottom: spacing.xs },
  intercambiar: { minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.sm, borderRadius: radius.pill, backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primarySoftBorder },
  intercambiarDeshabilitado: { opacity: 0.4 },
  intercambiarPresionado: { opacity: 0.7 },
  intercambiarTexto: { color: colors.primaryDark, fontSize: 11, fontWeight: '800' },
  programacion: { padding: spacing.md, marginTop: spacing.md, marginBottom: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  programacionCabecera: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  programacionIcono: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  programacionTextos: { flex: 1, minWidth: 0, gap: 2 },
  programacionTitulo: { color: colors.ink, fontSize: 14, lineHeight: 19, fontWeight: '800' },
  etiqueta: { color: colors.ink, fontWeight: '700', fontSize: 12, marginBottom: spacing.xs, marginTop: spacing.sm },
  selectorHora: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderRadius: radius.md, padding: spacing.sm, marginBottom: spacing.xs, minHeight: 58, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border },
  selectorHoraError: { borderColor: colors.danger },
  horaIcono: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  horaTextos: { flex: 1, minWidth: 0, gap: 2 },
  horaEtiqueta: { color: colors.textMuted, fontSize: 11, lineHeight: 15, fontWeight: '800', letterSpacing: 0.5 },
  hora: { color: colors.ink, fontSize: 16, lineHeight: 20, fontWeight: '800' },
  error: { color: colors.danger, fontSize: 12, lineHeight: 17, fontWeight: '600', marginTop: spacing.xs },
});
