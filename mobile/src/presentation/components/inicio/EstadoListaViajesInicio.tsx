// Archivo: mobile/src/presentation/components/inicio/EstadoListaViajesInicio.tsx
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { radius, spacing } from '../../../core/theme/design-system';
import { useTema } from '../../context/TemaContext';
import type { PaletaApp } from '../../context/TemaContext';
import { CIUDADES_FRECUENTES, TripCardSkeleton } from '../../../modules/viajes';
import type { LocalidadArgentina } from '../../../modules/localidades';
import { BotonAccion } from '../BotonAccion';
import { Icono } from '../Icono';
import { SkeletonFrame } from '../SkeletonFrame';


interface RutaFrecuente {
  origen: LocalidadArgentina;
  destino: LocalidadArgentina;
}

interface Props {
  cargando: boolean;
  esPasajero: boolean;
  hayBusquedaSinResultados: boolean;
  error: string | null;
  cantidadViajes: number;
  onExplorarEventos: () => void;
  onElegirRuta: (origen: LocalidadArgentina, destino: LocalidadArgentina) => void;
}

const buscarCiudadFrecuente = (id: string) =>
  CIUDADES_FRECUENTES.find(ciudad => ciudad.id === id);

const RUTAS_FRECUENTES: RutaFrecuente[] = [
  {
    origen: buscarCiudadFrecuente('frecuente-leones'),
    destino: buscarCiudadFrecuente('frecuente-cordoba'),
  },
  {
    origen: buscarCiudadFrecuente('frecuente-cordoba'),
    destino: buscarCiudadFrecuente('frecuente-villa-maria'),
  },
  {
    origen: buscarCiudadFrecuente('frecuente-bell-ville'),
    destino: buscarCiudadFrecuente('frecuente-leones'),
  },
].filter((ruta): ruta is RutaFrecuente => Boolean(ruta.origen && ruta.destino));

/** Presenta un estado inicial útil con rutas sugeridas en lugar de una ilustración vacía. */
export function EstadoListaViajesInicio({
  cargando,
  esPasajero,
  hayBusquedaSinResultados,
  error,
  cantidadViajes,
  onExplorarEventos,
  onElegirRuta,
}: Props) {
  const { palette } = useTema();
  const styles = React.useMemo(() => crearEstilos(palette), [palette]);

  if (cargando) {
    return (
      <SkeletonFrame etiqueta="Cargando viajes disponibles">
        <View style={{ marginHorizontal: spacing.md, marginTop: spacing.md, marginBottom: spacing.lg, gap: spacing.md }}>
          {Array.from({ length: 3 }, (_, indice) => <TripCardSkeleton key={indice} />)}
        </View>
      </SkeletonFrame>
    );
  }

  const mostrarVacio = esPasajero
    && !hayBusquedaSinResultados
    && !error
    && cantidadViajes === 0;

  if (!mostrarVacio) return null;

  return (
    <View style={styles.tarjeta}>
      <View style={styles.cabecera}>
        <View style={styles.iconoCabecera}>
          <Icono nombre="map-pin" tamano={20} color={palette.onPrimary} />
        </View>
        <View style={styles.textosCabecera}>
          <Text style={styles.titulo}>Elegí una ruta para empezar</Text>
          <Text style={styles.descripcionCabecera}>
            Elegí un recorrido frecuente o explorá eventos para encontrar viajes disponibles.
          </Text>
        </View>
      </View>

      {RUTAS_FRECUENTES.length ? (
        <>
          <View style={styles.encabezadoRutas}>
            <Text style={styles.seccion}>Rutas frecuentes</Text>
          </View>
          <View style={styles.listaRutas}>
            {RUTAS_FRECUENTES.map(ruta => (
              <Pressable
                key={ruta.origen.id + '-' + ruta.destino.id}
                accessibilityRole="button"
                accessibilityLabel={`Buscar viajes de ${ruta.origen.etiqueta} a ${ruta.destino.etiqueta}`}
                accessibilityHint="Completa el recorrido en el buscador para que puedas ajustar la fecha y los pasajeros."
                onPress={() => onElegirRuta(ruta.origen, ruta.destino)}
                style={({ pressed }) => [styles.ruta, pressed && styles.rutaPresionada]}
              >
                <View style={styles.rutaMarcadores}>
                  <View style={styles.origen} />
                  <View style={styles.conector} />
                  <View style={styles.destino} />
                </View>
                <View style={styles.rutaTextos}>
                  <Text style={styles.rutaOrigen} numberOfLines={1}>{ruta.origen.nombre}</Text>
                  <Text style={styles.rutaDestino} numberOfLines={1}>{ruta.destino.nombre}</Text>
                </View>
                <View style={styles.rutaAccion}>
                  <Icono nombre="arrow-up-right" tamano={17} color={palette.onPrimary} />
                </View>
              </Pressable>
            ))}
          </View>
        </>
      ) : null}

      <BotonAccion
        label="Explorar eventos cercanos"
        variante="secundario"
        onPress={onExplorarEventos}
        leadingIcon={<Icono nombre="calendar" tamano={17} color={palette.primaryDark} />}
        style={styles.eventos}
      />
    </View>
  );
}

const crearEstilos = (palette: PaletaApp) => StyleSheet.create({
  tarjeta: {
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    marginBottom: spacing.lg,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.surface,
    gap: spacing.sm,
  },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  iconoCabecera: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.primaryTint },
  textosCabecera: { flex: 1, minWidth: 0, gap: 3 },
  titulo: { color: palette.ink, fontSize: 17, lineHeight: 22, fontWeight: '800' },
  descripcionCabecera: { color: palette.textMuted, fontSize: 12, lineHeight: 17, marginTop: 3 },
  encabezadoRutas: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs, marginTop: spacing.xs },
  seccion: { color: palette.ink, fontSize: 14, fontWeight: '800' },
  listaRutas: { gap: spacing.xs },
  ruta: { minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.md, backgroundColor: palette.background },
  rutaPresionada: { opacity: 0.75, transform: [{ scale: 0.99 }] },
  rutaMarcadores: { width: 16, height: 40, alignItems: 'center', justifyContent: 'space-between' },
  origen: { width: 11, height: 11, borderRadius: 6, borderWidth: 2, borderColor: palette.primaryAction, backgroundColor: palette.primarySoft },
  conector: { flex: 1, width: 2, backgroundColor: palette.border },
  destino: { width: 9, height: 9, borderRadius: 2, borderWidth: 1.5, borderColor: palette.primaryAction, backgroundColor: palette.primarySoft, transform: [{ rotate: '45deg' }] },
  rutaTextos: { flex: 1, minWidth: 0, gap: 2 },
  rutaOrigen: { color: palette.ink, fontSize: 15, lineHeight: 19, fontWeight: '800' },
  rutaDestino: { color: palette.textMuted, fontSize: 14, lineHeight: 18, fontWeight: '600' },
  rutaAccion: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.primaryAction },
  eventos: { minHeight: 48, marginTop: spacing.xs },
});
