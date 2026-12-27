// Archivo: mobile/src/presentation/components/publicacion/PasoVehiculoPrecioPublicacion.tsx
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import type { TipoVehiculo, VehiculoConductorDto } from '../../../data/datasources/ViajesApi';
import { detectarTipoVehiculo } from '../SelectorAsientos';
import { SelectorVehiculoRegistradoPublicacion } from './SelectorVehiculoRegistradoPublicacion';
import { SelectorAsientosPublicacion } from './SelectorAsientosPublicacion';
import { PrecioYMediosPagoPublicacion } from './PrecioYMediosPagoPublicacion';
import type { MetodoPagoViaje } from '../../utils/ConstruirSolicitudPublicarViaje';

interface ReferenciaPrecio {
  mediana: number;
  cantidad: number;
}

interface Props {
  vehiculosRegistrados: VehiculoConductorDto[];
  vehiculoSeleccionadoId: string | null;
  onSeleccionarVehiculo: (id: string) => void;
  errorVehiculo?: string;
  tipoVehiculo: TipoVehiculo;
  asientos: string;
  errorAsientos?: string;
  onAsientosChange: (valor: string) => void;
  asientosNoDisponibles: string[];
  onAsientosNoDisponiblesChange: (ids: string[]) => void;
  precio: string;
  monedaCodigo: string;
  monedaNombre: string;
  monedaDecimales: number;
  incrementoPrecio: number;
  errorPrecio?: string;
  onPrecioChange: (valor: string) => void;
  consultandoPrecioReferencia: boolean;
  precioReferencia: ReferenciaPrecio | null;
  metodosPagoSeleccionados: MetodoPagoViaje[];
  errorPago?: string;
  onAlternarMetodoPago: (metodo: MetodoPagoViaje) => void;
  onCampoEnfocado?: (target: number) => void;
  deshabilitado?: boolean;
}

/** Compone las secciones independientes de vehículo, asientos y precio. */
export function PasoVehiculoPrecioPublicacion(props: Props) {
  const vehiculoSeleccionado = props.vehiculosRegistrados.find(vehiculo => vehiculo.id === props.vehiculoSeleccionadoId);
  const tipoVehiculoReal = detectarTipoVehiculo([props.tipoVehiculo, vehiculoSeleccionado?.marca_modelo].filter(Boolean).join(' '));
  const nombreTipoVehiculo = tipoVehiculoReal === 'camion' ? 'Camión' : tipoVehiculoReal === 'transporte' ? 'Colectivo' : tipoVehiculoReal === 'utilitario' ? 'Utilitario / van' : 'Auto';
  const controlesDeshabilitados = props.deshabilitado || !vehiculoSeleccionado;
  return (
    <>
      <SelectorVehiculoRegistradoPublicacion
        vehiculos={props.vehiculosRegistrados}
        seleccionadoId={props.vehiculoSeleccionadoId}
        onSeleccionar={props.onSeleccionarVehiculo}
        error={props.errorVehiculo}
        deshabilitado={props.deshabilitado}
      />
      <View style={styles.tipoVehiculo}>
        <Text style={styles.tipoEtiqueta}>Categoría del vehículo</Text>
        <Text style={styles.tipoNombre}>{vehiculoSeleccionado ? nombreTipoVehiculo : 'Elegí un vehículo para continuar'}</Text>
      </View>
      <SelectorAsientosPublicacion
        asientos={props.asientos}
        error={props.errorAsientos}
        tipoVehiculo={props.tipoVehiculo}
        vehiculoModelo={vehiculoSeleccionado?.marca_modelo ?? null}
        noDisponibles={props.asientosNoDisponibles}
        onCambiarAsientos={props.onAsientosChange}
        onCambiarNoDisponibles={props.onAsientosNoDisponiblesChange}
        onCampoEnfocado={props.onCampoEnfocado}
        deshabilitado={controlesDeshabilitados}
      />
      <PrecioYMediosPagoPublicacion
        precio={props.precio}
        monedaCodigo={props.monedaCodigo}
        monedaNombre={props.monedaNombre}
        monedaDecimales={props.monedaDecimales}
        incrementoPrecio={props.incrementoPrecio}
        errorPrecio={props.errorPrecio}
        onPrecioChange={props.onPrecioChange}
        consultandoReferencia={props.consultandoPrecioReferencia}
        referencia={props.precioReferencia}
        onCampoEnfocado={props.onCampoEnfocado}
        metodosSeleccionados={props.metodosPagoSeleccionados}
        errorPago={props.errorPago}
        onAlternarMetodo={props.onAlternarMetodoPago}
        deshabilitado={controlesDeshabilitados}
      />
    </>
  );
}


const styles = StyleSheet.create({
  tipoVehiculo: {
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    gap: 3,
  },
  tipoEtiqueta: { color: colors.textMuted, fontSize: 11, fontWeight: '700' },
  tipoNombre: { color: colors.ink, fontSize: 14, fontWeight: '800' },
  tipoAyuda: { color: colors.textMuted, fontSize: 11, lineHeight: 15 },
});
