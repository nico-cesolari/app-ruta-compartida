// Archivo: mobile/src/presentation/components/publicacion/CampoExtremoPublicacion.tsx
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { Evento } from '../../../modules/eventos';
import type { LocalidadArgentina } from '../../../modules/localidades';
import { colors, spacing } from '../../../core/theme/design-system';
import { LocalidadAutocomplete } from '../LocalidadAutocomplete';

type Extremo = 'origen' | 'destino';

interface Props {
  extremo: Extremo;
  evento: Evento | null;
  localidad: LocalidadArgentina | null;
  error?: string;
  eventos: Evento[];
  eventosCargando: boolean;
  errorEventos: string | null;
  onSeleccionarLocalidad: (extremo: Extremo, localidad: LocalidadArgentina | null) => void;
  onBuscarEventos: (extremo: Extremo, consulta: string) => void;
  onReintentarEventos: () => void;
  onSeleccionarEvento: (extremo: Extremo, evento: Evento) => void;
  onAbrirEventos: (extremo: Extremo) => void;
}

/** Un único campo busca localidades y eventos sin cambiar el contrato de otros autocompletados. */
export function CampoExtremoPublicacion({
  extremo,
  evento,
  localidad,
  error,
  eventos,
  eventosCargando,
  errorEventos,
  onSeleccionarLocalidad,
  onBuscarEventos,
  onReintentarEventos,
  onSeleccionarEvento,
  onAbrirEventos,
}: Props) {
  const esOrigen = extremo === 'origen';
  return (
    <View style={styles.seccion}>
      <Text style={styles.etiqueta} accessibilityRole="header">{esOrigen ? 'Origen' : 'Destino'}</Text>
      <LocalidadAutocomplete
        placeholder={esOrigen ? 'Buscar origen: localidad o evento' : 'Buscar destino: localidad o evento'}
        mostrarIcono
        icono="map-pin"
        value={localidad}
        valorAlternativo={evento?.nombre ?? null}
        target={extremo}
        onSeleccionar={seleccion => onSeleccionarLocalidad(extremo, seleccion)}
        eventosInline={eventos}
        eventosCargandoInline={eventosCargando}
        errorEventosInline={errorEventos}
        onBuscarEventosInline={consulta => onBuscarEventos(extremo, consulta)}
        onReintentarEventosInline={onReintentarEventos}
        onSeleccionarEventoInline={seleccion => onSeleccionarEvento(extremo, seleccion)}
        onAbrirSelectorEventos={() => onAbrirEventos(extremo)}
      />
      {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  seccion: { marginTop: spacing.xs },
  etiqueta: { color: colors.ink, fontWeight: '800', fontSize: 13, lineHeight: 18, marginBottom: spacing.xs },
  error: { color: colors.danger, fontSize: 12, lineHeight: 17, fontWeight: '600', marginTop: spacing.xs },
});
