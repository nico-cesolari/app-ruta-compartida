// Archivo: mobile/src/presentation/components/PanelEnviosCentroOperaciones.tsx
import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { colors } from '../../core/theme/design-system';
import { formatearPrecio } from '../../core/utils/formato';
import type { ViajeDto } from '../../data/datasources/ViajesApi';
import type { PackageRequest } from '../../modules/paquetes';
import { styles } from './CentroOperacionesViaje.styles';
import { BotonAccion } from './BotonAccion';
import { Icono } from './Icono';
import { textoEstadoEnvio } from '../utils/CentroOperacionesViaje.utils';

interface Props {
  visible: boolean;
  viaje: ViajeDto;
  envios: PackageRequest[];
  cargandoEnvios: boolean;
  hayMasEnvios: boolean;
  acciones: Record<string, boolean>;
  onActualizarEnvio: (paquete: PackageRequest, estado: 'aceptado' | 'entregado') => void;
  onCargarMas: () => void;
}

/** Muestra los envíos del viaje y permite aceptar o marcar su entrega. */
export function PanelEnviosCentroOperaciones({
  visible, viaje, envios, cargandoEnvios, hayMasEnvios, acciones,
  onActualizarEnvio, onCargarMas,
}: Props) {
  return (
    <>
          {visible ? (
            <View style={styles.seccion}>
              <Text style={styles.seccionTitulo}>Envíos asociados</Text>
              <Text style={styles.seccionAyuda}>Los paquetes de esta publicación conservan acá su estado de seña y entrega.</Text>
              {cargandoEnvios ? (
                <View
                  accessible
                  accessibilityRole="progressbar"
                  accessibilityLabel="Cargando envíos"
                  accessibilityState={{ busy: true }}
                  accessibilityLiveRegion="polite"
                  style={styles.carga}
                >
                  <ActivityIndicator color={colors.primaryAction} />
                  <Text style={styles.cargaTexto} importantForAccessibility="no">Cargando envíos…</Text>
                </View>
              ) : null}
              {!cargandoEnvios && !Boolean(viaje.acepta_paquetes) ? (
                <View style={styles.vacio}>
                  <Icono nombre="package" tamano={20} color={colors.textMuted} />
                  <Text style={styles.vacioTitulo}>Este viaje no admite envíos</Text>
                  <Text style={styles.vacioTexto}>La publicación está configurada solo para pasajeros.</Text>
                </View>
              ) : null}
              {!cargandoEnvios && Boolean(viaje.acepta_paquetes) && envios.length === 0 ? (
                <View style={styles.vacio}>
                  <Icono nombre="package" tamano={20} color={colors.textMuted} />
                  <Text style={styles.vacioTitulo}>
                    {hayMasEnvios ? 'Todavía no aparecen envíos de este viaje' : 'Todavía no hay envíos'}
                  </Text>
                  <Text style={styles.vacioTexto}>
                    {hayMasEnvios
                      ? 'Hay más solicitudes en el historial para consultar.'
                      : 'Las solicitudes de paquetes para este viaje aparecerán acá.'}
                  </Text>
                </View>
              ) : null}
              {!cargandoEnvios && envios.map(paquete => {
                const puedeAceptar = paquete.estado === 'pendiente' && paquete.estadoPagoSena === 'pagada';
                const puedeEntregar = paquete.estado === 'aceptado';
                return (
                  <View key={paquete.id} style={styles.fila}>
                    <View style={styles.filaCabecera}>
                      <Text style={styles.filaTitulo} numberOfLines={2}>{paquete.descripcion}</Text>
                      <View style={[
                        styles.etiquetaEstado,
                        (paquete.estado === 'aceptado' || paquete.estado === 'entregado') && styles.etiquetaAceptada,
                        (paquete.estado === 'pendiente' || paquete.estado === 'pendiente_pago') && styles.etiquetaPendiente,
                      ]}>
                        <Text style={[
                          styles.etiquetaEstadoTexto,
                          (paquete.estado === 'aceptado' || paquete.estado === 'entregado') && styles.etiquetaAceptadaTexto,
                          (paquete.estado === 'pendiente' || paquete.estado === 'pendiente_pago') && styles.etiquetaPendienteTexto,
                        ]}>{textoEstadoEnvio(paquete)}</Text>
                      </View>
                    </View>
                    <Text style={styles.filaDetalle}>
                      {paquete.tamano.toUpperCase()} · {paquete.pesoKg.toLocaleString('es-AR')} kg · Destinatario: {paquete.destinatario}
                    </Text>
                    {paquete.telefonoDestinatario ? (
                      <Text style={styles.filaDetalle}>Contacto: {paquete.telefonoDestinatario}</Text>
                    ) : null}
                    <Text style={styles.filaDetalle}>
                      Seña: {formatearPrecio(paquete.senaSeguridad, paquete.monedaCodigo ?? 'ARS', paquete.monedaDecimales ?? 2)}
                      {' · '}{paquete.estadoPagoSena === 'pagada'
                        ? 'Confirmada'
                        : paquete.estadoPagoSena === 'pendiente_verificacion'
                          ? 'En verificación'
                          : 'Pendiente'}
                    </Text>
                    {puedeAceptar || puedeEntregar ? (
                      <BotonAccion
                        label={puedeAceptar ? 'Aceptar envío' : 'Marcar entregado'}
                        variante={puedeAceptar ? 'principal' : 'secundario'}
                        cargando={Boolean(acciones['envio:' + paquete.id])}
                        onPress={() => onActualizarEnvio(paquete, puedeAceptar ? 'aceptado' : 'entregado')}
                        style={styles.accion}
                        labelStyle={styles.accionTexto}
                      />
                    ) : null}
                  </View>
                );
              })}
              {Boolean(viaje.acepta_paquetes) && hayMasEnvios ? (
                <BotonAccion
                  label="Cargar más envíos"
                  variante="contorno"
                  cargando={cargandoEnvios}
                  disabled={cargandoEnvios}
                  onPress={() => { void onCargarMas(); }}
                  leadingIcon={<Icono nombre="refresh-cw" tamano={15} color={colors.primaryDark} />}
                  style={styles.pieBoton}
                  labelStyle={styles.pieTexto}
                />
              ) : null}
            </View>
          ) : null}
    </>
  );
}
