// Archivo: mobile/src/presentation/components/publicacion/SelectorAsientosPublicacion.tsx
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import { crearLayoutAsientosPorVehiculo, SelectorAsientos } from '../SelectorAsientos';
import type { ModoGestionAsientos } from '../SelectorAsientos';
import { SelectorModoGestionAsientos } from '../asientos/SelectorModoGestionAsientos';

interface Props {
  asientos: string;
  tipoVehiculo: 'auto' | 'colectivo' | 'trafic' | 'camion';
  vehiculoModelo?: string | null;
  noDisponibles: string[];
  ocupadosConductor: string[];
  onCambiarNoDisponibles: (ids: string[]) => void;
  onCambiarOcupadosConductor: (ids: string[]) => void;
  deshabilitado?: boolean;
}

/** Administra las plazas registradas del vehículo sin modificar su capacidad. */
export function SelectorAsientosPublicacion({
  asientos,
  tipoVehiculo,
  vehiculoModelo,
  noDisponibles,
  ocupadosConductor,
  onCambiarNoDisponibles,
  onCambiarOcupadosConductor,
  deshabilitado = false,
}: Props) {
  const capacidad = Math.max(1, Number(asientos) || 1);
  const modeloParaLayout = [tipoVehiculo, vehiculoModelo].filter(Boolean).join(' ');
  const layout = useMemo(
    () => crearLayoutAsientosPorVehiculo(capacidad, modeloParaLayout),
    [capacidad, modeloParaLayout],
  );
  const idsPasajeros = useMemo(
    () => new Set(layout.filter(asiento => asiento.rol === 'pasajero').map(asiento => asiento.id)),
    [layout],
  );
  const idsNoDisponibles = noDisponibles.filter(id => idsPasajeros.has(id));
  const idsOcupados = ocupadosConductor.filter(id => idsPasajeros.has(id) && !idsNoDisponibles.includes(id));
  const plazasDisponibles = Math.max(0, capacidad - idsNoDisponibles.length - idsOcupados.length);
  const [modoGestion, setModoGestion] = useState<ModoGestionAsientos>('no-disponible');

  return (
    <View style={styles.contenedor}>
      <View
        style={styles.resumen}
        accessible
        accessibilityRole="text"
        accessibilityLabel={`Asientos disponibles: ${plazasDisponibles} de ${capacidad}`}
        accessibilityLiveRegion="polite"
      >
        <Text style={styles.resumenEtiqueta}>Asientos disponibles</Text>
        <Text style={styles.resumenNumero}>{plazasDisponibles}</Text>
      </View>
      <Text style={styles.subtitulo}>Marcá los lugares que no vas a ofrecer.</Text>
      <SelectorModoGestionAsientos valor={modoGestion} onCambiar={setModoGestion} deshabilitado={deshabilitado} />
      <SelectorAsientos
        layout={layout}
        cantidadAsientos={capacidad}
        vehiculoModelo={modeloParaLayout}
        modoConductor={modoGestion}
        noDisponibles={idsNoDisponibles}
        ocupadosConductor={idsOcupados}
        onCambiarNoDisponibles={onCambiarNoDisponibles}
        onCambiarOcupadosConductor={onCambiarOcupadosConductor}
        seleccionados={[]}
        maximoSeleccionable={capacidad}
        precioPorAsiento={0}
        onChange={() => undefined}
        mostrarEncabezado={false}
        mostrarResumenSeleccion={false}
        mostrarPrecioPorAsiento={false}
        mostrarResumenGestion={false}
        mostrarLeyenda
        compacto
        deshabilitado={deshabilitado}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { width: '100%', gap: spacing.sm, marginBottom: spacing.md },
  resumen: { minHeight: 70, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, backgroundColor: colors.primarySoft },
  resumenEtiqueta: { color: colors.primaryDark, fontSize: 15, lineHeight: 20, fontWeight: '800' },
  resumenNumero: { color: colors.ink, fontSize: 31, lineHeight: 36, fontWeight: '900', fontVariant: ['tabular-nums'] },
  subtitulo: { color: colors.textMuted, fontSize: 12, lineHeight: 17 },
});
