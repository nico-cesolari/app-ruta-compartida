// Archivo: mobile/src/presentation/components/inicio/BusquedasRecientesInicio.tsx
/**
 * Responsabilidad: presenta y permite repetir búsquedas guardadas recientemente.
 * No conoce cómo se reconstruye el formulario ni cómo se consulta la API.
 */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { BusquedaReciente } from '../../../modules/viajes';
import { colors, radius, spacing } from '../../../core/theme/theme';
import { fechaCortaFiltro } from '../../hooks/useBusquedasRecientes';
import { Icono } from '../Icono';

interface Props {
  busquedas: BusquedaReciente[];
  busquedaEnCurso: boolean;
  onLimpiar: () => void;
  onRepetir: (busqueda: BusquedaReciente) => void;
}

function claveBusqueda(busqueda: BusquedaReciente): string {
  return JSON.stringify([
    busqueda.origen.id,
    busqueda.destino.id,
    busqueda.fecha,
    busqueda.desde,
    busqueda.hasta,
    busqueda.eventoElegido?.id ?? busqueda.evento.trim(),
    busqueda.asientosMinimos,
    busqueda.precioMaximo,
  ]);
}

function detalleFecha(busqueda: BusquedaReciente): string {
  if (busqueda.fecha) return fechaCortaFiltro(busqueda.fecha);
  if (busqueda.desde && busqueda.hasta) {
    return `${fechaCortaFiltro(busqueda.desde)} – ${fechaCortaFiltro(busqueda.hasta)}`;
  }
  return 'Fecha flexible';
}

function detallePasajeros(busqueda: BusquedaReciente): string {
  const cantidad = Math.max(1, Number(busqueda.asientosMinimos) || 1);
  return `${cantidad} ${cantidad === 1 ? 'pasajero' : 'pasajeros'}`;
}

/** Lista compacta de recorridos retomables, con la ruta como dato principal. */
export function BusquedasRecientesInicio({
  busquedas,
  busquedaEnCurso,
  onLimpiar,
  onRepetir,
}: Props) {
  if (busquedas.length === 0) return null;

  return (
    <View style={styles.contenedor}>
      <View style={styles.cabecera}>
        <View style={styles.tituloFila}>
          <Icono nombre="clock" tamano={19} color={colors.text} />
          <Text style={styles.titulo}>Búsquedas recientes</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Borrar búsquedas recientes"
          accessibilityHint="Elimina el historial de búsquedas recientes."
          hitSlop={8}
          onPress={onLimpiar}
          style={({ pressed }) => [styles.limpiar, pressed && styles.limpiarPresionado]}
        >
          <Text style={styles.limpiarTexto}>Limpiar</Text>
          <Icono nombre="trash-2" tamano={16} color={colors.textMuted} />
        </Pressable>
      </View>

      <View style={styles.lista}>
        {busquedas.map(busqueda => (
          <Pressable
            key={claveBusqueda(busqueda)}
            accessibilityRole="button"
            accessibilityLabel={`Repetir búsqueda de ${busqueda.origen.nombre} a ${busqueda.destino.nombre}. ${detalleFecha(busqueda)}. ${detallePasajeros(busqueda)}.`}
            accessibilityState={{ disabled: busquedaEnCurso, busy: busquedaEnCurso }}
            accessibilityHint="Restaura este recorrido y sus filtros."
            disabled={busquedaEnCurso}
            onPress={() => onRepetir(busqueda)}
            style={({ pressed }) => [
              styles.tarjeta,
              pressed && !busquedaEnCurso && styles.tarjetaPresionada,
              busquedaEnCurso && styles.tarjetaDeshabilitada,
            ]}
          >
            <View style={styles.iconoRuta}>
              <Icono nombre="map-pin" tamano={20} color={NARANJA} />
            </View>
            <View style={styles.detalles}>
              <Text numberOfLines={1} style={styles.rutaTexto}>
                {busqueda.origen.nombre} <Text style={styles.flecha}>→</Text> {busqueda.destino.nombre}
              </Text>
              <Text numberOfLines={1} style={styles.detalleTexto}>
                {detalleFecha(busqueda)} <Text style={styles.punto}>·</Text> {detallePasajeros(busqueda)}
              </Text>
            </View>
            <View style={styles.botonRepetir}>
              <Icono nombre="search" tamano={19} color={NARANJA} />
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const NARANJA = '#E94B0B';

const styles = StyleSheet.create({
  contenedor: { marginTop: spacing.sm, marginBottom: spacing.mdPlus, gap: spacing.sm },
  cabecera: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  tituloFila: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  titulo: { color: colors.ink, fontSize: 15, lineHeight: 20, fontWeight: '800' },
  limpiar: { minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: spacing.xs },
  limpiarTexto: { color: colors.textMuted, fontSize: 12, fontWeight: '600' },
  limpiarPresionado: { opacity: 0.65 },
  lista: { gap: spacing.sm },
  tarjeta: {
    width: '100%',
    minHeight: 78,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    shadowColor: '#20140D',
    shadowOpacity: 0.03,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  tarjetaPresionada: { opacity: 0.82, transform: [{ scale: 0.99 }] },
  tarjetaDeshabilitada: { opacity: 0.55 },
  iconoRuta: {
    width: 42, height: 42, flexShrink: 0, alignItems: 'center', justifyContent: 'center',
    borderRadius: 14, backgroundColor: colors.primarySoft,
  },
  detalles: { flex: 1, minWidth: 0, gap: 4 },
  rutaTexto: { color: colors.ink, fontSize: 14, lineHeight: 19, fontWeight: '800' },
  flecha: { color: NARANJA, fontWeight: '700' },
  detalleTexto: { color: colors.textMuted, fontSize: 12, lineHeight: 16, fontWeight: '500' },
  punto: { color: NARANJA, fontWeight: '800' },
  botonRepetir: {
    width: 44, height: 44, flexShrink: 0, alignItems: 'center', justifyContent: 'center',
    borderRadius: 14, backgroundColor: colors.primarySoft,
  },
});
