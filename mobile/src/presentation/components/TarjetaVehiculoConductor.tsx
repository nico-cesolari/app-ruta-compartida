// Archivo: mobile/src/presentation/components/TarjetaVehiculoConductor.tsx
import React from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { colors } from '../../core/theme/theme';
import type { VehiculoConductorDto } from '../../data/datasources/ViajesApi';
import { vehiculoDisponibleParaPublicar } from '../utils/ResolverVehiculoSeleccionado';
import { formatearPatenteVehiculo } from '../utils/FormatearPatenteVehiculo';
import { styles } from './GestionVehiculosConductor.styles';
import { Icono } from './Icono';
import { IconoVehiculo } from './IconoVehiculo';

interface Props {
  vehiculo: VehiculoConductorDto;
  disenoLista: boolean;
  modoSeleccion: boolean;
  actualizando: boolean;
  onSeleccionar?: (vehiculo: VehiculoConductorDto) => void;
  onAbrirDetalle: (vehiculo: VehiculoConductorDto) => void;
  onEditar: (vehiculo: VehiculoConductorDto) => void;
  onDarDeBaja: (vehiculo: VehiculoConductorDto) => void;
}

/** Tarjeta compartida entre la gestión de flota y el selector de publicación. */
export function TarjetaVehiculoConductor({
  vehiculo,
  disenoLista,
  modoSeleccion,
  actualizando,
  onSeleccionar,
  onAbrirDetalle,
  onEditar,
  onDarDeBaja,
}: Props) {
  if (disenoLista && modoSeleccion) {
    const disponible = vehiculoDisponibleParaPublicar(vehiculo);
      return (
        <View style={styles.filaListaVehiculo}>
          <View style={styles.miniaturaListaVehiculo}>
            {vehiculo.foto_vehiculo ? (
              <Image source={{ uri: vehiculo.foto_vehiculo }} style={styles.fotoListaVehiculo} resizeMode="cover" />
            ) : (
              <IconoVehiculo tipo={vehiculo.tipo_vehiculo} tamano={25} color={colors.primaryDark} />
            )}
          </View>
          <View style={styles.datosListaVehiculo}>
            <Text style={styles.nombreListaVehiculo} numberOfLines={1}>{vehiculo.marca_modelo}</Text>
            <Text style={styles.detalleListaVehiculo} numberOfLines={1}>
              {formatearPatenteVehiculo(vehiculo.patente)} · {Number.isInteger(vehiculo.asientos_pasajeros) && Number(vehiculo.asientos_pasajeros) > 0
                ? `${vehiculo.asientos_pasajeros} ${vehiculo.asientos_pasajeros === 1 ? 'asiento' : 'asientos'}`
                : 'Capacidad sin registrar'}
            </Text>
            {!disponible ? (
              <Text style={styles.avisoSeleccionVehiculo}>
                {vehiculo.estado_patente !== 'verificada'
                  ? 'Patente pendiente de verificación'
                  : 'Registrá la cantidad de asientos del vehículo'}
              </Text>
            ) : null}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Seleccionar ${vehiculo.marca_modelo}`}
            accessibilityState={{ disabled: !disponible || actualizando }}
            disabled={!disponible || actualizando}
            onPress={() => onSeleccionar?.(vehiculo)}
            style={({ pressed }) => [styles.botonSeleccionVehiculo, (!disponible || actualizando) && styles.botonSeleccionVehiculoDeshabilitado, pressed && disponible && styles.botonSeleccionVehiculoPresionado]}
          >
            <Text style={styles.botonSeleccionVehiculoTexto}>Seleccionar</Text>
          </Pressable>
        </View>
      );
  }

  if (disenoLista) {
    return (
        <Pressable
                    accessibilityRole="button"
          accessibilityLabel={`Ver ${vehiculo.marca_modelo}, ${vehiculo.patente}`}
          accessibilityHint="Abre las opciones para ver, editar o dar de baja el vehículo."
          onPress={() => onAbrirDetalle(vehiculo)}
          style={({ pressed }) => [styles.filaListaVehiculo, pressed && styles.filaListaVehiculoPresionada]}
        >
          <View style={styles.miniaturaListaVehiculo}>
            {vehiculo.foto_vehiculo ? (
              <Image source={{ uri: vehiculo.foto_vehiculo }} style={styles.fotoListaVehiculo} resizeMode="cover" />
            ) : (
              <IconoVehiculo tipo={vehiculo.tipo_vehiculo} tamano={25} color={colors.primaryDark} />
            )}
          </View>
          <View style={styles.datosListaVehiculo}>
            <View style={styles.tituloListaVehiculo}>
              <Text style={styles.nombreListaVehiculo} numberOfLines={1}>
                {vehiculo.marca_modelo}
              </Text>
            </View>
            <Text style={styles.detalleListaVehiculo} numberOfLines={1}>
              {formatearPatenteVehiculo(vehiculo.patente)} · {vehiculo.color?.trim() || 'Color no indicado'} · {vehiculo.anio}
            </Text>
          </View>
          <Icono nombre="chevron-right" tamano={19} color={colors.textMuted} />
        </Pressable>
      );
    }

    return (
      <View
                style={styles.tarjetaVehiculo}
      >
        {vehiculo.foto_vehiculo ? (
          <Image source={{ uri: vehiculo.foto_vehiculo }} style={styles.fotoVehiculo} resizeMode="cover" accessibilityLabel={`Foto de ${vehiculo.marca_modelo}`} />
        ) : (
          <View style={styles.fotoRespaldo}>
            <IconoVehiculo tipo={vehiculo.tipo_vehiculo} tamano={24} color={colors.primaryDark} />
          </View>
        )}
        <View style={styles.detalleVehiculo}>
          <View style={styles.tituloFila}>
            <Text style={styles.nombreVehiculo} numberOfLines={1}>{vehiculo.marca_modelo}</Text>
          </View>
          <Text style={styles.metaVehiculo}>
            {vehiculo.tipo_vehiculo === 'auto'
              ? 'Auto'
              : vehiculo.tipo_vehiculo === 'colectivo'
                ? 'Colectivo'
                : vehiculo.tipo_vehiculo === 'camion'
                  ? 'Camión'
                  : 'Trafic / van'}
            {' · '}{vehiculo.anio} · {vehiculo.color || 'Color no indicado'}
            {vehiculo.version?.trim() ? ' · ' + vehiculo.version.trim() : ''}
          </Text>
          <View style={styles.marcoPatente}>
            <Text style={styles.patenteVehiculo}>{vehiculo.patente}</Text>
          </View>
          <View style={styles.accionesVehiculo}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Editar ${vehiculo.marca_modelo}`} onPress={() => onEditar(vehiculo)} disabled={actualizando} accessibilityState={{ disabled: actualizando }} style={({ pressed }) => [styles.accionTocable, pressed && styles.accionTocablePresionada, actualizando && styles.accionTocableDeshabilitada]}>
              <Icono nombre="edit-2" tamano={14} color={colors.primaryDark} />
              <Text style={styles.accionTexto}>Editar</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={`Dar de baja ${vehiculo.marca_modelo}`} onPress={() => onDarDeBaja(vehiculo)} disabled={actualizando} accessibilityState={{ disabled: actualizando }} style={({ pressed }) => [styles.accionTocable, styles.accionTocablePeligro, pressed && styles.accionTocablePresionada, actualizando && styles.accionTocableDeshabilitada]}>
              <Icono nombre="trash-2" tamano={14} color={colors.danger} />
              <Text style={[styles.accionTexto, styles.accionPeligro]}>Dar de baja</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
}
