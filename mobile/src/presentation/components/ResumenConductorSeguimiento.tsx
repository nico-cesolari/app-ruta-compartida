// Archivo: mobile/src/presentation/components/ResumenConductorSeguimiento.tsx
/**
 * Tarjeta compacta con identidad pública y datos del vehículo del conductor.
 */
import React from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import type { ViajeDto } from '../../data/datasources/ViajesApi';
import { colors } from '../../core/theme/theme';
import { Icono } from './Icono';
import { styles } from '../styles/PantallaSeguimientoViaje.styles';

interface Props {
  viaje: ViajeDto;
  onAbrirPerfilPublico?: (usuarioId: string) => void;
}

/** Permite abrir el perfil sin mezclar la presentación del conductor con el panel. */
export function ResumenConductorSeguimiento({ viaje, onAbrirPerfilPublico }: Props) {
  const nombre = viaje.conductor_nombre || 'Conductor';
  const iniciales = nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(parte => parte[0]?.toLocaleUpperCase('es-AR'))
    .join('') || '?';
  const vehiculo = viaje.vehiculo_marca_modelo?.trim();
  const detalleVehiculo = [
    viaje.vehiculo_color?.trim(),
    viaje.vehiculo_anio ? String(viaje.vehiculo_anio) : '',
  ].filter(Boolean).join(' · ');
  const patente = viaje.vehiculo_patente?.trim();
  const foto = viaje.conductor_foto ? (
    <Image source={{ uri: viaje.conductor_foto }} style={styles.fotoConductor} />
  ) : (
    <View style={styles.fotoConductorFallback}>
      <Text style={styles.inicialesConductor}>{iniciales}</Text>
    </View>
  );

  return (
    <View style={styles.conductorExpandido}>
      {onAbrirPerfilPublico && viaje.conductor_id ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={'Ver perfil de ' + nombre}
          onPress={() => onAbrirPerfilPublico(viaje.conductor_id)}
          style={({ pressed }) => [pressed && styles.perfilConductorPresionado]}
        >
          {foto}
        </Pressable>
      ) : foto}
      <View style={styles.textosConductorExpandido}>
        <View style={styles.filaNombreConductor}>
          {onAbrirPerfilPublico && viaje.conductor_id ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={'Ver perfil de ' + nombre}
              hitSlop={4}
              onPress={() => onAbrirPerfilPublico(viaje.conductor_id)}
              style={({ pressed }) => [pressed && styles.perfilConductorPresionado]}
            >
              <Text style={styles.nombreConductor} numberOfLines={1}>{nombre}</Text>
            </Pressable>
          ) : (
            <Text style={styles.nombreConductor} numberOfLines={1}>{nombre}</Text>
          )}
          {viaje.conductor_verificado ? (
            <View style={styles.verificadoChip}>
              <Icono nombre="shield" tamano={13} color={colors.success} />
              <Text style={styles.verificadoTexto}>Verificado</Text>
            </View>
          ) : null}
        </View>
        {vehiculo ? (
          <Text style={styles.datoVehiculo} numberOfLines={1}>
            {vehiculo}{detalleVehiculo ? ' · ' + detalleVehiculo : ''}
          </Text>
        ) : detalleVehiculo ? (
          <Text style={styles.datoVehiculo}>{detalleVehiculo}</Text>
        ) : null}
        {patente ? (
          <View style={styles.placaPatente}>
            <Text style={styles.placaPatenteTexto}>{patente}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}
