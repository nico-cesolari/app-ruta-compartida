// Archivo: mobile/src/presentation/components/publicacion/PasoVehiculoPrecioPublicacion.tsx
import React from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import type { VehiculoConductorDto } from '../../../data/datasources/ViajesApi';
import { SelectorVehiculoRegistradoPublicacion } from './SelectorVehiculoRegistradoPublicacion';
import { SelectorAsientosPublicacion } from './SelectorAsientosPublicacion';
import { PrecioYMediosPagoPublicacion } from './PrecioYMediosPagoPublicacion';
import type { MetodoPagoViaje } from '../../utils/ConstruirSolicitudPublicarViaje';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import { Icono } from '../Icono';

interface ReferenciaPrecio {
  mediana: number;
  cantidad: number;
}

interface Props {
  vehiculoSeleccionado: VehiculoConductorDto | null;
  onAbrirSelectorVehiculos: () => void;
  errorVehiculo?: string;
  errorVehiculos?: string | null;
  reintentandoVehiculos?: boolean;
  onReintentarVehiculos?: () => void;
  asientosNoDisponibles: string[];
  onAsientosNoDisponiblesChange: (ids: string[]) => void;
  asientosOcupadosConductor: string[];
  onAsientosOcupadosConductorChange: (ids: string[]) => void;
  precio: string;
  monedaCodigo: string;
  monedaDecimales: number;
  errorPrecio?: string;
  onPrecioChange: (valor: string) => void;
  consultandoPrecioReferencia: boolean;
  precioReferencia: ReferenciaPrecio | null;
  reservaAutomatica: boolean;
  onReservaAutomaticaChange: (valor: boolean) => void;
  errorAsientos?: string;
  metodosPagoSeleccionados: MetodoPagoViaje[];
  errorPago?: string;
  onAlternarMetodoPago: (metodo: MetodoPagoViaje) => void;
  onCampoEnfocado?: (target: number) => void;
  deshabilitado?: boolean;
}

export function PasoVehiculoPrecioPublicacion(props: Props) {
  const capacidad = Math.max(1, Number(props.vehiculoSeleccionado?.asientos_pasajeros) || 1);
  const controlesDeshabilitados = props.deshabilitado || !props.vehiculoSeleccionado;

  return (
    <View>
      <SelectorVehiculoRegistradoPublicacion
        seleccionado={props.vehiculoSeleccionado}
        onAbrirSelector={props.onAbrirSelectorVehiculos}
        error={props.errorVehiculos ?? props.errorVehiculo}
        reintentando={props.reintentandoVehiculos}
        onReintentar={props.onReintentarVehiculos}
        deshabilitado={props.deshabilitado}
      />
      {props.vehiculoSeleccionado ? (
        <>
          <SelectorAsientosPublicacion
            asientos={String(capacidad)}
            tipoVehiculo={props.vehiculoSeleccionado.tipo_vehiculo}
            vehiculoModelo={props.vehiculoSeleccionado.marca_modelo}
            noDisponibles={props.asientosNoDisponibles}
            ocupadosConductor={props.asientosOcupadosConductor}
            onCambiarNoDisponibles={props.onAsientosNoDisponiblesChange}
            onCambiarOcupadosConductor={props.onAsientosOcupadosConductorChange}
            deshabilitado={controlesDeshabilitados}
          />
          {props.errorAsientos ? <Text style={styles.error}>{props.errorAsientos}</Text> : null}
          <View style={[styles.reserva, props.reservaAutomatica && styles.reservaActiva]}>
            <View style={styles.reservaIcono}>
              <Icono nombre="zap" tamano={18} color={props.reservaAutomatica ? colors.primaryDark : colors.textMuted} />
            </View>
            <View style={styles.reservaTextos}>
              <Text style={styles.reservaTitulo}>Reserva automática</Text>
              <Text style={styles.reservaAyuda}>Confirmá las reservas sin aceptar cada solicitud.</Text>
            </View>
            <Switch
              value={props.reservaAutomatica}
              onValueChange={props.onReservaAutomaticaChange}
              disabled={props.deshabilitado}
              accessibilityRole="switch"
              accessibilityLabel="Reserva automática"
              accessibilityState={{ checked: props.reservaAutomatica, disabled: Boolean(props.deshabilitado) }}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={props.reservaAutomatica ? colors.onPrimary : colors.surface}
            />
          </View>
          <PrecioYMediosPagoPublicacion
            precio={props.precio}
            monedaCodigo={props.monedaCodigo}
            monedaDecimales={props.monedaDecimales}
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
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  reserva: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md, marginBottom: spacing.sm, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  reservaActiva: { backgroundColor: colors.primarySoft, borderColor: colors.primarySoftBorder },
  reservaIcono: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: colors.background },
  reservaTextos: { flex: 1, minWidth: 0, gap: 2 },
  reservaTitulo: { color: colors.ink, fontSize: 13, fontWeight: '800' },
  reservaAyuda: { color: colors.textMuted, fontSize: 11, lineHeight: 15 },
  error: { color: colors.danger, fontSize: 12, lineHeight: 17, marginTop: spacing.xs },
});
