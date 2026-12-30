// Archivo: mobile/src/presentation/components/TarjetaViajeConductor.tsx
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import type { ViajeDto } from '../../data/datasources/ViajesApi';
import { colors } from '../../core/theme/theme';
import { formatearPrecio } from '../../core/utils/formato';
import { localidadVisible } from '../../core/utils/localidad';
import { CentroOperacionesViaje } from './CentroOperacionesViaje';
import { Icono } from './Icono';
import {
  calcularResumenCapacidadAsientos,
  estadoTexto,
  fechaViajeLegible,
} from '../utils/MisViajes.utils';
import { styles } from '../styles/MisViajes.styles';

interface Props {
  viaje: ViajeDto;
  onAbrirSeguimiento: (viajeId: string, permitirFinalizarSinSeguimiento?: boolean) => void;
  onAdministrarAsientos: (viaje: ViajeDto) => void;
  onCancelarViaje: (viaje: ViajeDto) => void;
  activaPantalla: boolean;
  expandida: boolean;
  onAlternarExpandida: () => void;
  modoSeleccionCompartir?: boolean;
  seleccionada?: boolean;
  seleccionable?: boolean;
  onAlternarSeleccion?: () => void;
  onCompartir?: () => void;
  solicitudAbrirPasajeros?: number;
}

/** Fila compacta que despliega métricas y centro operativo al tocarla. */
export function TarjetaViajeConductor({
  viaje,
  onAbrirSeguimiento,
  onAdministrarAsientos,
  onCancelarViaje,
  activaPantalla,
  expandida,
  onAlternarExpandida,
  modoSeleccionCompartir = false,
  seleccionada = false,
  seleccionable = true,
  onAlternarSeleccion,
  onCompartir,
  solicitudAbrirPasajeros = 0,
}: Props) {
  const resumenCapacidad = calcularResumenCapacidadAsientos(viaje);
  const ruta = `${localidadVisible(viaje.origen)} → ${localidadVisible(viaje.destino)}`;
  const estado = viaje.estado === 'finalizado'
    ? styles.estadoFinalizado
    : viaje.estado === 'cancelado'
      ? styles.estadoCancelado
      : styles.estadoActivo;
  const textoEstado = viaje.estado === 'finalizado'
    ? styles.estadoTextoFinalizado
    : viaje.estado === 'cancelado'
      ? styles.estadoTextoCancelado
      : styles.estadoTextoActivo;

  return (
    <View style={[styles.tarjeta, styles.tarjetaCompacta]}>
      <View style={styles.cabeceraCompactaContenedor}>
        <View pointerEvents="none" style={styles.indicadorRutaCompacta}>
          <View style={styles.puntoOrigenCompacto} />
          <View style={styles.conectorRutaCompacto} />
          <View style={styles.puntoDestinoCompacto} />
        </View>

        <Pressable
          testID={`viaje-conductor-expandir-${viaje.id}`}
          accessibilityRole="button"
          accessibilityLabel={modoSeleccionCompartir
            ? `${ruta}. ${!seleccionable ? 'No disponible para compartir' : seleccionada ? 'Seleccionado para compartir' : 'No seleccionado'}`
            : `${ruta}. ${fechaViajeLegible(viaje.fecha_salida)}. ${resumenCapacidad.disponibles} de ${resumenCapacidad.total} lugares disponibles. Precio por lugar: ${Number(viaje.precio_por_asiento) === 0 ? 'GRATIS' : formatearPrecio(viaje.precio_por_asiento, viaje.moneda_codigo ?? 'ARS', viaje.moneda_decimales ?? 2)}. ${estadoTexto(viaje.estado)}`}
          accessibilityHint={modoSeleccionCompartir
            ? 'Tocá para incluir o quitar este viaje de la selección.'
            : 'Tocá para desplegar los lugares, el precio y la administración del viaje.'}
          accessibilityState={{
            expanded: modoSeleccionCompartir ? undefined : expandida,
            selected: modoSeleccionCompartir ? seleccionada : undefined,
            disabled: modoSeleccionCompartir && !seleccionable,
          }}
          disabled={modoSeleccionCompartir && !seleccionable}
          onPress={modoSeleccionCompartir
            ? seleccionable ? (onAlternarSeleccion ?? onAlternarExpandida) : undefined
            : onAlternarExpandida}
          style={({ pressed }) => [
            styles.cabeceraCompacta,
            modoSeleccionCompartir && styles.cabeceraSeleccionCompartir,
            modoSeleccionCompartir && seleccionada && styles.cabeceraSeleccionada,
            pressed && styles.cabeceraCompactaPresionada,
          ]}
        >
          <View style={styles.textosRutaCompacta}>
            <View style={styles.filaTituloRutaCompacta}>
              <Text style={styles.rutaCompacta} numberOfLines={1} ellipsizeMode="tail">{ruta}</Text>
              {!modoSeleccionCompartir ? (
                <View style={[styles.estadoCompacto, estado]}>
                  <Text style={[styles.estadoTextoCompacto, textoEstado]} numberOfLines={1}>
                    {estadoTexto(viaje.estado)}
                  </Text>
                </View>
              ) : null}
            </View>
            {!modoSeleccionCompartir ? (
              <View style={styles.metaRutaCompacta}>
                <Text style={styles.fechaCompacta} numberOfLines={1}>
                  {fechaViajeLegible(viaje.fecha_salida)}
                </Text>
                <Text style={styles.resumenCompactoSeparador}>·</Text>
                <Text style={styles.resumenCompactoDato} numberOfLines={1}>
                  {resumenCapacidad.disponibles}/{resumenCapacidad.total} libres
                </Text>
                <Text style={styles.resumenCompactoSeparador}>·</Text>
                <Text style={styles.resumenCompactoPrecio} numberOfLines={1}>
                  {Number(viaje.precio_por_asiento) > 0
                    ? `${formatearPrecio(viaje.precio_por_asiento, viaje.moneda_codigo ?? 'ARS', viaje.moneda_decimales ?? 2)} / lugar`
                    : 'GRATIS'}
                </Text>
              </View>
            ) : null}
          </View>
        </Pressable>

        <View style={styles.accionesTarjetaCompacta}>
          {!modoSeleccionCompartir && onCompartir && viaje.asientos_disponibles > 0 && (viaje.estado === 'publicado' || viaje.estado === 'completo') ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Compartir viaje: ${ruta}`}
              accessibilityHint="Genera un afiche o comparte los detalles del viaje por WhatsApp."
              onPress={onCompartir}
              style={({ pressed }) => [styles.botonCompartirViaje, pressed && styles.cabeceraCompactaPresionada]}
            >
              <Icono nombre="share-2" tamano={18} color={colors.textMuted} />
            </Pressable>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={modoSeleccionCompartir
              ? seleccionada ? 'Quitar selección de viaje' : 'Seleccionar viaje'
              : expandida ? 'Contraer viaje' : 'Expandir viaje'}
            onPress={modoSeleccionCompartir
              ? seleccionable ? (onAlternarSeleccion ?? onAlternarExpandida) : undefined
              : onAlternarExpandida}
            disabled={modoSeleccionCompartir && !seleccionable}
            style={({ pressed }) => [styles.indicadorExpandir, pressed && styles.cabeceraCompactaPresionada]}
          >
            <Icono
              nombre={modoSeleccionCompartir
                ? !seleccionable ? 'slash' : seleccionada ? 'check-circle' : 'circle'
                : expandida ? 'chevron-down' : 'chevron-right'}
              tamano={18}
              color={modoSeleccionCompartir && seleccionada ? colors.success : colors.textMuted}
            />
          </Pressable>
        </View>
      </View>

      {expandida ? (
        <>
          <View style={styles.fechaDetalle}>
            <Icono nombre="calendar" tamano={14} color={colors.textMuted} />
            <Text style={styles.fechaDetalleTexto}>{fechaViajeLegible(viaje.fecha_salida)}</Text>
          </View>
          <View style={styles.detalles}>
            <View style={styles.metrica}>
              <View style={styles.metricaIcono}>
                <Icono nombre="users" tamano={16} color={colors.primaryDark} />
              </View>
              <View style={styles.metricaTextos}>
                <Text style={styles.metricaEtiqueta}>LUGARES DISPONIBLES</Text>
                <Text style={styles.metricaValor}>
                  {resumenCapacidad.disponibles} de {resumenCapacidad.total}
                </Text>
                <View
                  style={styles.metricaPista}
                  accessibilityRole="progressbar"
                  accessibilityLabel={`${resumenCapacidad.disponibles} de ${resumenCapacidad.total} lugares disponibles`}
                  accessibilityValue={{ min: 0, max: 100, now: resumenCapacidad.porcentajeDisponibles }}
                >
                  <View style={[styles.metricaPistaRelleno, { width: `${resumenCapacidad.porcentajeDisponibles}%` }]} />
                </View>
                {resumenCapacidad.tieneDetalleEstados ? (
                  <View
                    accessibilityRole="text"
                    accessibilityLabel={`${resumenCapacidad.confirmadas} confirmadas, ${resumenCapacidad.pendientes} pendientes, ${resumenCapacidad.acompanantes} ocupadas por acompañantes, ${resumenCapacidad.noDisponibles} bloqueadas`}
                  >
                    <Text style={styles.metricaDetalleOcupacion} numberOfLines={2}>
                      {resumenCapacidad.confirmadas} confirmadas · {resumenCapacidad.pendientes} pendientes
                    </Text>
                    <Text style={styles.metricaDetalleOcupacion} numberOfLines={2}>
                      {resumenCapacidad.acompanantes} acompañantes · {resumenCapacidad.noDisponibles} bloqueadas
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>
            <View style={styles.metrica}>
              <View style={styles.metricaIconoPrecio}>
                <Icono nombre="dollar-sign" tamano={16} color={colors.success} />
              </View>
              <View style={styles.metricaTextos}>
                <Text style={styles.metricaEtiqueta}>PRECIO POR LUGAR</Text>
                <Text style={styles.metricaValor} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.78}>
                  {formatearPrecio(viaje.precio_por_asiento, viaje.moneda_codigo ?? 'ARS', viaje.moneda_decimales ?? 2)}
                </Text>
              </View>
            </View>
          </View>
          <CentroOperacionesViaje
            viaje={viaje}
            onAbrirSeguimiento={onAbrirSeguimiento}
            onAdministrarAsientos={onAdministrarAsientos}
            onCancelarViaje={onCancelarViaje}
            activaPantalla={activaPantalla}
            solicitudAbrirPasajeros={solicitudAbrirPasajeros}
          />
        </>
      ) : null}
    </View>
  );
}
