// Archivo: mobile/src/presentation/components/alertas/ModalDetalleAlertasDemanda.tsx
import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../../core/theme/theme';
import { estilosAlerta } from '../../styles/PantallaSolicitudesViaje.styles';
import { fechaCreacionAlerta, fechaDeAlerta, type GrupoAlertasDemanda } from '../../utils/SolicitudesViaje.utils';
import type { AlertaRuta } from '../../utils/TiposSolicitudesViaje';
import { HojaInferior } from '../HojaInferior';
import { Icono } from '../Icono';

interface Props {
  grupo: GrupoAlertasDemanda<AlertaRuta> | null;
  onCerrar: () => void;
}

/** Detalle de solicitudes agrupadas; el modal mantiene aislada su propia presentación. */
export function ModalDetalleAlertasDemanda({ grupo, onCerrar }: Props) {
  const visible = grupo !== null;
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onCerrar}>
      <View style={estilosAlerta.fondoModal}>
        <Pressable accessibilityRole="button" accessibilityLabel="Cerrar detalle de alertas"
          onPress={onCerrar} style={StyleSheet.absoluteFill} />
        <HojaInferior visible={visible} onCerrar={onCerrar} style={estilosAlerta.hojaDetalleAlertas}>
          {grupo ? (
            <>
              <View style={estilosAlerta.cabeceraDetalleAlertas}>
                <View style={estilosAlerta.textosDetalleAlertas}>
                  <Text style={estilosAlerta.tituloDetalleAlertas}>Solicitudes recibidas</Text>
                  <Text numberOfLines={1} style={estilosAlerta.rutaDetalleAlertas}>
                    {grupo.origen} → {grupo.destino}
                  </Text>
                  {grupo.eventoNombre ? <Text numberOfLines={1} style={estilosAlerta.eventoDetalleAlertas}>{grupo.eventoNombre}</Text> : null}
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel="Cerrar detalle"
                  onPress={onCerrar} style={estilosAlerta.botonIcono}>
                  <Icono nombre="x" tamano={19} color={colors.textMuted} />
                </Pressable>
              </View>
              <Text style={estilosAlerta.totalDetalleAlertas}>
                {grupo.cantidadAlertas} {grupo.cantidadAlertas === 1 ? 'alerta' : 'alertas'}
              </Text>
              <ScrollView style={estilosAlerta.listaDetalleAlertas}
                contentContainerStyle={estilosAlerta.listaDetalleAlertasContenido}
                showsVerticalScrollIndicator={false}>
                {grupo.alertas.map(alerta => (
                  <View key={alerta.id} style={estilosAlerta.filaDetalleAlerta}>
                    <View style={estilosAlerta.cabeceraFilaDetalle}>
                      <Text numberOfLines={1} style={estilosAlerta.nombrePasajeroDetalle}>
                        {alerta.pasajero_nombre?.trim() || 'Pasajero'}
                      </Text>
                      <Text style={estilosAlerta.cantidadPasajerosDetalle}>
                        {alerta.cantidad_pasajeros ?? 1} {(alerta.cantidad_pasajeros ?? 1) === 1 ? 'lugar' : 'lugares'}
                      </Text>
                    </View>
                    <Text style={estilosAlerta.fechaCreacionDetalle}>
                      Solicitó · {fechaCreacionAlerta(alerta.creado)}
                    </Text>
                    <Text style={estilosAlerta.salidaDetalle}>
                      Salida · {fechaDeAlerta(alerta.fecha_salida)}
                      {alerta.hora_salida ? ` · ${alerta.hora_salida}` : ' · Horario flexible'}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            </>
          ) : null}
        </HojaInferior>
      </View>
    </Modal>
  );
}
