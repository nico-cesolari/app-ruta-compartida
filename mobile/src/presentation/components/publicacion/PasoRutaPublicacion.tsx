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
  extremo: ExtremoRuta;
  localidad: LocalidadArgentina | null;
  direccion: string;
  evento: Evento | null;
  error?: string;
  onSeleccionarLocalidad: (extremo: ExtremoRuta, localidad: LocalidadArgentina, direccion: string) => void;
  onAbrirEventos: () => void;
  buscarUbicaciones: (consulta: string) => Promise<SugerenciaUbicacionPublicacionDto[]>;
  obtenerDetalleUbicacion: (placeId: string) => Promise<UbicacionPublicacionDto>;
  obtenerUbicacionPorCoordenadas: (latitud: number, longitud: number) => Promise<UbicacionPublicacionDto>;
}

/** Permite elegir un único extremo del recorrido por pantalla. */
export function PasoRutaPublicacion(props: Props) {
  const [selectorAbierto, setSelectorAbierto] = useState(false);
  const { extremo, localidad, direccion, evento } = props;
  const titulo = extremo === 'origen' ? 'Punto de partida' : 'Destino';
  const seleccionado = Boolean(localidad || evento);

  const confirmarUbicacion = (nuevaLocalidad: LocalidadArgentina, nuevaDireccion: string) => {
    props.onSeleccionarLocalidad(extremo, nuevaLocalidad, nuevaDireccion);
    setSelectorAbierto(false);
  };

  return (
    <View style={styles.contenedor}>
      <View style={styles.bloque}>
        <Text style={styles.etiqueta}>{titulo}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={seleccionado
            ? `Cambiar ${titulo.toLocaleLowerCase('es-AR')}: ${evento?.nombre || direccion || localidad?.etiqueta}`
            : `Elegir ${titulo.toLocaleLowerCase('es-AR')}`}
          onPress={() => setSelectorAbierto(true)}
          style={({ pressed }) => [styles.selector, pressed && styles.selectorPresionado, props.error && styles.selectorError]}
        >
          <View style={styles.icono}>
            <Icono nombre="map-pin" tamano={18} color={colors.primaryDark} />
          </View>
          <View style={styles.textos}>
            <Text style={[styles.valor, !seleccionado && styles.placeholder]} numberOfLines={2}>
              {evento?.nombre || (localidad ? direccion || localidad.etiqueta : 'Buscar calle, barrio o localidad')}
            </Text>
            {localidad && direccion ? (
              <Text style={styles.detalle} numberOfLines={1}>{localidad.etiqueta}</Text>
            ) : evento ? (
              <Text style={styles.detalle} numberOfLines={1}>{evento.ubicacion}</Text>
            ) : (
              <Text style={styles.detalle}>Elegí un punto en el mapa</Text>
            )}
          </View>
          <Icono nombre="chevron-right" tamano={19} color={colors.textMuted} />
        </Pressable>
        {props.error ? <Text style={styles.error}>{props.error}</Text> : null}
        <Pressable
          accessibilityRole="button"
          onPress={props.onAbrirEventos}
          style={styles.eventoAccion}
        >
          <Icono nombre="calendar" tamano={14} color={colors.primaryDark} />
          <Text style={styles.eventoTexto}>Elegir un evento</Text>
        </Pressable>
      </View>

      <SelectorUbicacionPublicacion
        visible={selectorAbierto}
        titulo={extremo === 'origen' ? 'Elegí el punto de partida' : 'Elegí el destino'}
        localidadInicial={localidad}
        direccionInicial={direccion}
        buscarUbicaciones={props.buscarUbicaciones}
        obtenerDetalle={props.obtenerDetalleUbicacion}
        obtenerPorCoordenadas={props.obtenerUbicacionPorCoordenadas}
        onCerrar={() => setSelectorAbierto(false)}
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
  valor: { color: colors.ink, fontSize: 14, lineHeight: 19, fontWeight: '700' },
  placeholder: { color: colors.textMuted, fontWeight: '500' },
  detalle: { color: colors.textMuted, fontSize: 12, lineHeight: 16 },
  error: { color: colors.danger, fontSize: 12, lineHeight: 17 },
  eventoAccion: { minHeight: 44, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: spacing.xs, paddingHorizontal: spacing.xs },
  eventoTexto: { color: colors.primaryDark, fontSize: 12, fontWeight: '700' },
});
