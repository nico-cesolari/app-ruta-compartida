// Archivo: mobile/src/presentation/components/publicacion/PasoRutaPublicacion.tsx
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Evento } from '../../../modules/eventos';
import type { LocalidadArgentina } from '../../../modules/localidades';
import type {
  SugerenciaUbicacionPublicacionDto,
  UbicacionPublicacionDto,
} from '../../../modules/viajes';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import { Icono } from '../Icono';
import { SelectorUbicacionPublicacion } from './SelectorUbicacionPublicacion';
import type { ExtremoRuta } from '../../hooks/useRutaPublicacion';

interface Props {
  origenLocalidad: LocalidadArgentina | null;
  destinoLocalidad: LocalidadArgentina | null;
  origenDireccion: string;
  destinoDireccion: string;
  origenEvento: Evento | null;
  destinoEvento: Evento | null;
  errorOrigen?: string;
  errorDestino?: string;
  onSeleccionarLocalidad: (extremo: ExtremoRuta, localidad: LocalidadArgentina, direccion: string) => void;
  onAbrirEventos: (extremo: ExtremoRuta) => void;
  onIntercambiar: () => void;
  buscarUbicaciones: (consulta: string) => Promise<SugerenciaUbicacionPublicacionDto[]>;
  obtenerDetalleUbicacion: (placeId: string) => Promise<UbicacionPublicacionDto>;
  obtenerUbicacionPorCoordenadas: (latitud: number, longitud: number) => Promise<UbicacionPublicacionDto>;
}

export function PasoRutaPublicacion(props: Props) {
  const [extremoEditando, setExtremoEditando] = useState<ExtremoRuta | null>(null);
  const seleccionada = extremoEditando === 'origen' ? props.origenLocalidad : props.destinoLocalidad;
  const direccion = extremoEditando === 'origen' ? props.origenDireccion : props.destinoDireccion;

  const confirmarUbicacion = (localidad: LocalidadArgentina, direccionElegida: string) => {
    if (!extremoEditando) return;
    props.onSeleccionarLocalidad(extremoEditando, localidad, direccionElegida);
    setExtremoEditando(null);
  };

  const renderPunto = (extremo: ExtremoRuta) => {
    const lugar = extremo === 'origen' ? props.origenLocalidad : props.destinoLocalidad;
    const direccionPunto = extremo === 'origen' ? props.origenDireccion : props.destinoDireccion;
    const eventoPunto = extremo === 'origen' ? props.origenEvento : props.destinoEvento;
    const error = extremo === 'origen' ? props.errorOrigen : props.errorDestino;
    const seleccionado = Boolean(lugar || eventoPunto);
    const titulo = extremo === 'origen' ? 'Punto de partida' : 'Destino';
    return (
      <View style={styles.bloque}>
        <Text style={styles.etiqueta}>{titulo}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={seleccionado
            ? `Cambiar ${titulo.toLocaleLowerCase('es-AR')}: ${eventoPunto?.nombre || direccionPunto || lugar?.etiqueta}`
            : `Elegir ${titulo.toLocaleLowerCase('es-AR')}`}
          onPress={() => setExtremoEditando(extremo)}
          style={({ pressed }) => [styles.selector, pressed && styles.selectorPresionado, error && styles.selectorError]}
        >
          <View style={styles.icono}>
            <Icono nombre="map-pin" tamano={18} color={colors.primaryDark} />
          </View>
          <View style={styles.textos}>
            <Text style={[styles.valor, !seleccionado && styles.placeholder]} numberOfLines={1}>
              {eventoPunto?.nombre || (lugar ? direccionPunto || lugar.etiqueta : 'Buscar calle, barrio o localidad')}
            </Text>
            {lugar && direccionPunto ? (
              <Text style={styles.detalle} numberOfLines={1}>{lugar.etiqueta}</Text>
            ) : eventoPunto ? (
              <Text style={styles.detalle} numberOfLines={1}>{eventoPunto.ubicacion}</Text>
            ) : (
              <Text style={styles.detalle}>Elegí un punto en el mapa</Text>
            )}
          </View>
          <Icono nombre="chevron-right" tamano={19} color={colors.textMuted} />
        </Pressable>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => props.onAbrirEventos(extremo)}
          style={styles.eventoAccion}
        >
          <Icono nombre="calendar" tamano={14} color={colors.primaryDark} />
          <Text style={styles.eventoTexto}>Elegir un evento</Text>
        </Pressable>
      </View>
    );
  };

  return (
    <View style={styles.contenedor}>
      {renderPunto('origen')}
      <View style={styles.intercambiarFila}>
        <View style={styles.linea} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Intercambiar origen y destino"
          onPress={props.onIntercambiar}
          style={({ pressed }) => [styles.intercambiar, pressed && styles.selectorPresionado]}
        >
          <Icono nombre="repeat" tamano={17} color={colors.primaryDark} />
          <Text style={styles.intercambiarTexto}>Intercambiar</Text>
        </Pressable>
        <View style={styles.linea} />
      </View>
      {renderPunto('destino')}

      <SelectorUbicacionPublicacion
        visible={extremoEditando !== null}
        titulo={extremoEditando === 'origen' ? 'Elegí el punto de partida' : 'Elegí el destino'}
        localidadInicial={seleccionada}
        direccionInicial={direccion}
        buscarUbicaciones={props.buscarUbicaciones}
        obtenerDetalle={props.obtenerDetalleUbicacion}
        obtenerPorCoordenadas={props.obtenerUbicacionPorCoordenadas}
        onCerrar={() => setExtremoEditando(null)}
        onConfirmar={confirmarUbicacion}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { gap: spacing.sm },
  bloque: { gap: spacing.xs },
  etiqueta: { color: colors.ink, fontSize: 13, fontWeight: '800' },
  selector: { minHeight: 70, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  selectorPresionado: { backgroundColor: colors.primarySoft },
  selectorError: { borderColor: colors.danger },
  icono: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  textos: { flex: 1, minWidth: 0, gap: 3 },
  valor: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  placeholder: { color: colors.textMuted, fontWeight: '500' },
  detalle: { color: colors.textMuted, fontSize: 12, lineHeight: 16 },
  error: { color: colors.danger, fontSize: 12, lineHeight: 17 },
  eventoAccion: { minHeight: 30, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: spacing.xs, paddingHorizontal: spacing.xs },
  eventoTexto: { color: colors.primaryDark, fontSize: 12, fontWeight: '700' },
  intercambiarFila: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xs },
  linea: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  intercambiar: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.pill, backgroundColor: colors.primarySoft },
  intercambiarTexto: { color: colors.primaryDark, fontSize: 11, fontWeight: '700' },
});
