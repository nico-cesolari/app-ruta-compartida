// Archivo: mobile/src/presentation/components/publicacion/SelectorAsientosPublicacion.tsx
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import { crearLayoutAsientosPorVehiculo, SelectorAsientos } from '../SelectorAsientos';
import { BotonAccion } from '../BotonAccion';
import { Icono } from '../Icono';
import { CampoNumeroPublicacion } from './CampoNumeroPublicacion';

interface Props {
  asientos: string;
  error?: string;
  tipoVehiculo: 'auto' | 'colectivo' | 'trafic' | 'camion';
  vehiculoModelo?: string | null;
  noDisponibles: string[];
  onCambiarAsientos: (valor: string) => void;
  onCambiarNoDisponibles: (ids: string[]) => void;
  onCampoEnfocado?: (target: number) => void;
  deshabilitado?: boolean;
}

/** Define capacidad y distribución de plazas, diferenciando conductor y pasajeros. */
export function SelectorAsientosPublicacion({
  asientos,
  error,
  tipoVehiculo,
  vehiculoModelo,
  noDisponibles,
  onCambiarAsientos,
  onCambiarNoDisponibles,
  onCampoEnfocado,
  deshabilitado = false,
}: Props) {
  const cantidad = Number(asientos);
  const modeloParaLayout = [tipoVehiculo, vehiculoModelo].filter(Boolean).join(' ');
  const maximoPlazas = 60;
  const cantidadValida = Number.isSafeInteger(cantidad) && cantidad >= 1 && cantidad <= maximoPlazas;
  const cantidadPreview = cantidadValida ? cantidad : Math.min(4, maximoPlazas);
  const layout = crearLayoutAsientosPorVehiculo(cantidadPreview, modeloParaLayout);

  const pasajeros = new Set(layout.filter(asiento => asiento.rol === 'pasajero').map(asiento => asiento.id));
  const bloqueados = Array.from(new Set(noDisponibles.filter(id => pasajeros.has(id))));
  const plazasTotales = pasajeros.size;
  const plazasDisponibles = Math.max(0, plazasTotales - bloqueados.length);
  const etiquetaAccesiblePlazas = `${plazasDisponibles} ${plazasDisponibles === 1 ? 'plaza disponible' : 'plazas disponibles'} para reservar de ${plazasTotales} ${plazasTotales === 1 ? 'ofrecida' : 'ofrecidas'}`;

  const cambiarCantidad = (delta: number) => {
    const actual = cantidadValida ? cantidad : delta > 0 ? 0 : 1;
    const siguiente = Math.max(1, Math.min(maximoPlazas, actual + delta));
    onCambiarAsientos(String(siguiente));
  };

  return (
    <View>
      <Text style={styles.etiqueta}>Lugares para pasajeros</Text>
      <View style={styles.control}>
        <View style={styles.campo}>
          <CampoNumeroPublicacion
            value={asientos}
            placeholder="Ej. 4"
            accessibilityLabel="Lugares disponibles para pasajeros"
            onCampoEnfocado={onCampoEnfocado}
            deshabilitado={deshabilitado}
            onChange={onCambiarAsientos}
          />
        </View>
        <BotonAccion
          label=""
          accessibilityLabel="Restar un asiento"
          variante="texto"
          compacto
          disabled={deshabilitado || !cantidadValida || cantidad <= 1}
          onPress={() => cambiarCantidad(-1)}
          leadingIcon={<Icono nombre="minus" tamano={18} color={colors.primaryDark} />}
          style={styles.boton}
        />
        <BotonAccion
          label=""
          accessibilityLabel="Sumar un asiento"
          variante="texto"
          compacto
          disabled={deshabilitado || (cantidadValida && cantidad >= maximoPlazas)}
          onPress={() => cambiarCantidad(1)}
          leadingIcon={<Icono nombre="plus" tamano={18} color={colors.primaryDark} />}
          style={styles.boton}
        />
      </View>
      {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
      <Text style={styles.ayuda}>
        Contá los lugares para pasajeros; el asiento del conductor no se reserva. La distribución se adapta automáticamente a la cantidad que indiques.
      </Text>
      <View
        style={styles.resumenPlazas}
        accessible
        accessibilityRole="text"
        accessibilityLiveRegion="polite"
        accessibilityLabel={etiquetaAccesiblePlazas}
      >
        <View style={styles.resumenPlazasIcono}>
          <Icono nombre="users" tamano={17} color={colors.primaryDark} />
        </View>
        <View style={styles.resumenPlazasTexto}>
          <Text style={styles.resumenPlazasTitulo}>
            {plazasDisponibles} {plazasDisponibles === 1 ? 'plaza disponible' : 'plazas disponibles'}
          </Text>
          <Text style={styles.resumenPlazasDetalle}>
            de {plazasTotales} {plazasTotales === 1 ? 'ofrecida' : 'ofrecidas'}
          </Text>
        </View>
        {bloqueados.length > 0 ? (
          <View style={styles.resumenPlazasBloqueadas}>
            <Text style={styles.resumenPlazasBloqueadasTexto}>{bloqueados.length} no disp.</Text>
          </View>
        ) : (
          <View style={styles.resumenPlazasOk}>
            <Icono nombre="check" tamano={13} color={colors.success} />
          </View>
        )}
      </View>
      <SelectorAsientos
        layout={layout}
        vehiculoModelo={modeloParaLayout}
        modoConductor="no-disponible"
        noDisponibles={bloqueados}
        seleccionados={[]}
        maximoSeleccionable={maximoPlazas}
        precioPorAsiento={0}
        onChange={() => undefined}
        onCambiarNoDisponibles={onCambiarNoDisponibles}
        deshabilitado={deshabilitado}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  etiqueta: { color: colors.ink, fontWeight: '700', fontSize: 13, marginBottom: spacing.xs, marginTop: spacing.xs },
  ayuda: { color: colors.textMuted, fontSize: 12, lineHeight: 18, marginBottom: spacing.md },
  control: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  campo: { flex: 1 },
  boton: { width: 46, height: 46, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft, marginBottom: spacing.md },
  resumenPlazas: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, marginBottom: spacing.sm, borderRadius: radius.md, backgroundColor: colors.primarySoft },
  resumenPlazasIcono: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  resumenPlazasTexto: { flex: 1, minWidth: 0, gap: 1 },
  resumenPlazasTitulo: { color: colors.primaryDark, fontSize: 13, lineHeight: 17, fontWeight: '800' },
  resumenPlazasDetalle: { color: colors.textMuted, fontSize: 11, lineHeight: 15 },
  resumenPlazasBloqueadas: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.pill, backgroundColor: colors.surface },
  resumenPlazasBloqueadasTexto: { color: colors.textMuted, fontSize: 10, fontWeight: '800' },
  resumenPlazasOk: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  error: { color: colors.danger, fontSize: 12, lineHeight: 17, fontWeight: '600', marginTop: spacing.xs },
});
