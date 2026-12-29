// Archivo: mobile/src/presentation/components/PanelUbicacionCentroOperaciones.tsx
import React from 'react';
import { Text, View } from 'react-native';
import { colors } from '../../core/theme/design-system';
import { formatearFechaHoraRuta } from '../../core/utils/formato';
import type { SeguimientoViajeDto, ViajeDto } from '../../data/datasources/ViajesApi';
import type { EtapaOperativaViaje } from '../utils/CentroOperacionesViaje.utils';
import { styles } from './CentroOperacionesViaje.styles';
import { BotonAccion } from './BotonAccion';
import { Icono } from './Icono';

interface Props {
  visible: boolean;
  viaje: ViajeDto;
  etapa: EtapaOperativaViaje;
  seguimiento: SeguimientoViajeDto | null;
  etiquetaAccionOperativa: string;
  onAbrirSeguimiento: (viajeId: string) => void;
}

/** Resume la ubicación del viaje y permite acceder al seguimiento en vivo. */
export function PanelUbicacionCentroOperaciones({
  visible, viaje, etapa, seguimiento, etiquetaAccionOperativa, onAbrirSeguimiento,
}: Props) {
  return (
    <>
          {visible ? (
            <View style={styles.seccion}>
              <Text style={styles.seccionTitulo}>Ubicación en tiempo real</Text>
              <Text style={styles.seccionAyuda}>
                {seguimiento?.activo
                  ? 'Los pasajeros pueden consultar tu ubicación durante el recorrido.'
                  : etapa === 'finalizado'
                    ? 'El seguimiento quedó detenido al finalizar el viaje.'
                    : 'La ubicación se compartirá con los pasajeros cuando actives el seguimiento.'}
              </Text>
              <View style={styles.fila}>
                <View style={styles.datoFila}>
                  <Text style={styles.datoEtiqueta}>Estado de ubicación</Text>
                  <Text style={styles.datoValor}>{seguimiento?.activo ? 'Compartiendo ubicación' : 'Sin seguimiento activo'}</Text>
                </View>
                {seguimiento?.actualizado ? (
                  <View style={styles.datoFila}>
                    <Text style={styles.datoEtiqueta}>Última actualización</Text>
                    <Text style={styles.datoValor}>{formatearFechaHoraRuta(seguimiento.actualizado)}</Text>
                  </View>
                ) : null}
                {seguimiento?.eta_segundos != null ? (
                  <View style={styles.datoFila}>
                    <Text style={styles.datoEtiqueta}>Llegada estimada</Text>
                    <Text style={styles.datoValor}>{Math.max(1, Math.round(seguimiento.eta_segundos / 60))} min</Text>
                  </View>
                ) : null}
                {seguimiento?.distancia_restante_m != null ? (
                  <View style={styles.datoFila}>
                    <Text style={styles.datoEtiqueta}>Distancia restante</Text>
                    <Text style={styles.datoValor}>{(seguimiento.distancia_restante_m / 1000).toLocaleString('es-AR', { maximumFractionDigits: 1 })} km</Text>
                  </View>
                ) : null}
              </View>
              <BotonAccion
                label={etiquetaAccionOperativa}
                variante="principal"
                disabled={etapa === 'cancelado'}
                onPress={() => onAbrirSeguimiento(viaje.id)}
                leadingIcon={<Icono nombre="navigation" tamano={16} color={colors.onPrimary} />}
                style={styles.pieBoton}
                labelStyle={styles.pieTexto}
              />
            </View>
          ) : null}
    </>
  );
}
