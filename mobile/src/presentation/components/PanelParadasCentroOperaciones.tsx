// Archivo: mobile/src/presentation/components/PanelParadasCentroOperaciones.tsx
import React from 'react';
import { Text, TextInput, View } from 'react-native';
import { colors } from '../../core/theme/design-system';
import type { ParadaViajeDto } from '../../data/datasources/ViajesApi';
import { styles } from './CentroOperacionesViaje.styles';
import { BotonAccion } from './BotonAccion';
import { Icono } from './Icono';

interface Props {
  visible: boolean;
  paradas: ParadaViajeDto[];
  operacionesCerradas: boolean;
  acciones: Record<string, boolean>;
  nuevaParada: string;
  onCambiarNuevaParada: (valor: string) => void;
  onActualizarParada: (parada: ParadaViajeDto) => void;
  onAgregarParada: () => void;
}

/** Gestiona los puntos de paso desde el recorrido publicado. */
export function PanelParadasCentroOperaciones({
  visible, paradas, operacionesCerradas, acciones, nuevaParada,
  onCambiarNuevaParada, onActualizarParada, onAgregarParada,
}: Props) {
  return (
    <>
          {visible ? (
            <View style={styles.seccion}>
              <Text style={styles.seccionTitulo}>Puntos de paso del recorrido</Text>
              <Text style={styles.seccionAyuda}>Las paradas adicionales organizan el recorrido y se sincronizan con el seguimiento.</Text>
              {paradas.length ? paradas.map(parada => (
                <View key={parada.id} style={styles.fila}>
                  <View style={styles.filaCabecera}>
                    <Text style={styles.filaTitulo}>{parada.orden}. {parada.nombre}</Text>
                    <View style={[styles.etiquetaEstado, parada.estado === 'completada' && styles.etiquetaAceptada]}>
                      <Text style={[styles.etiquetaEstadoTexto, parada.estado === 'completada' && styles.etiquetaAceptadaTexto]}>
                        {parada.estado === 'completada' ? 'Completada' : 'Pendiente'}
                      </Text>
                    </View>
                  </View>
                  {parada.estado === 'pendiente' ? (
                    <BotonAccion
                      label="Marcar como completada"
                      variante="secundario"
                      disabled={operacionesCerradas}
                      cargando={Boolean(acciones['parada:' + parada.id])}
                      onPress={() => onActualizarParada(parada)}
                      style={styles.accionPequena}
                      labelStyle={styles.accionPequenaTexto}
                    />
                  ) : null}
                </View>
              )) : (
                <View style={styles.vacio}>
                  <Icono nombre="map-pin" tamano={20} color={colors.textMuted} />
                  <Text style={styles.vacioTitulo}>Sin paradas adicionales</Text>
                  <Text style={styles.vacioTexto}>Podés agregar puntos de paso para organizar mejor el recorrido.</Text>
                </View>
              )}
              {!operacionesCerradas ? (
                <View style={styles.seccion}>
                  <Text style={styles.campoEtiqueta}>Agregar parada</Text>
                  <View style={styles.campoFila}>
                    <TextInput
                      value={nuevaParada}
                      onChangeText={onCambiarNuevaParada}
                      placeholder="Nombre o referencia del lugar"
                      placeholderTextColor={colors.textMuted}
                      maxLength={120}
                      style={[styles.campo, styles.campoExpandido]}
                    />
                    <BotonAccion
                      label="Agregar"
                      variante="principal"
                      disabled={!nuevaParada.trim()}
                      cargando={Boolean(acciones['parada:nueva'])}
                      onPress={onAgregarParada}
                      style={styles.accionPequena}
                      labelStyle={styles.accionPequenaTexto}
                    />
                  </View>
                </View>
              ) : null}
            </View>
          ) : null}
    </>
  );
}
