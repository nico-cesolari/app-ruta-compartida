// Archivo: mobile/src/presentation/components/inicio/ModalDetalleViajeInicio.tsx
import type { Ride } from '../../../modules/viajes';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { colors, spacing } from '../../../core/theme/theme';
import { direccionViajeVisible, localidadVisible } from '../../../core/utils/localidad';
import { formatearDuracion, formatearPrecio } from '../../../core/utils/formato';
import { BotonAccion } from '../BotonAccion';
import { HojaInferior } from '../HojaInferior';
import { Icono } from '../Icono';
import { styles } from '../../styles/PantallaInicio.styles';

interface Props {
  viaje: Ride | null;
  usuarioId: string | null;
  paddingSuperior: number;
  onCerrar: () => void;
  onAbrirPerfilPublico: (usuarioId: string) => void;
  onAbrirReserva: (viaje: Ride) => void;
  onSolicitarPaquete?: (viaje: Ride) => void;
  /** Mantiene el detalle en modo de solo lectura para cuentas en modo conductor. */
  soloConsulta?: boolean;
}

/** Hoja de detalle de viaje, aislada de la búsqueda y de la gestión de reservas. */
export function ModalDetalleViajeInicio({
  viaje: viajeDetalle,
  usuarioId,
  paddingSuperior,
  onCerrar,
  onAbrirPerfilPublico,
  onAbrirReserva,
  onSolicitarPaquete,
  soloConsulta = false,
}: Props) {
  const esViajePropio = Boolean(
    viajeDetalle?.conductorId && usuarioId && viajeDetalle.conductorId === usuarioId,
  );
  const salidaVencida = Boolean(
    viajeDetalle?.fechaSalidaISO
    && Number.isFinite(new Date(viajeDetalle.fechaSalidaISO).getTime())
    && new Date(viajeDetalle.fechaSalidaISO).getTime() <= Date.now(),
  );
  const estadoNoReservable = Boolean(
    viajeDetalle?.estado
    && ['cancelado', 'finalizado', 'completo'].includes(viajeDetalle.estado.toLocaleLowerCase('es-AR')),
  );
  const puedeReservar = Boolean(
    viajeDetalle
    && !soloConsulta
    && !esViajePropio
    && !salidaVencida
    && !estadoNoReservable
    && viajeDetalle.asientosLibres > 0,
  );
  const estadoFinalizado = Boolean(viajeDetalle?.estado
    && ['cancelado', 'finalizado'].includes(viajeDetalle.estado.toLocaleLowerCase('es-AR')));
  const puedeEnviarPaquete = Boolean(
    viajeDetalle?.aceptaPaquetes
    && onSolicitarPaquete
    && !soloConsulta
    && !esViajePropio
    && !salidaVencida
    && !estadoFinalizado,
  );
  const precioDetalleVisible = viajeDetalle
    ? viajeDetalle.precio === 0
      ? 'GRATIS'
      : formatearPrecio(viajeDetalle.precio, viajeDetalle.monedaCodigo, viajeDetalle.monedaDecimales)
    : '';
  const etiquetaAccion = esViajePropio
    ? 'Este es tu viaje'
    : salidaVencida
      ? 'Salida pasada'
      : estadoNoReservable
        ? 'Viaje no disponible'
        : viajeDetalle && viajeDetalle.asientosLibres > 0
          ? 'Elegir asientos'
          : 'Sin lugares disponibles';

  return (
            <Modal visible={viajeDetalle !== null} transparent animationType="none" onRequestClose={() => onCerrar()}>
              <View style={[styles.modalFondo, { paddingTop: paddingSuperior }]}>
                <HojaInferior visible={viajeDetalle !== null} onCerrar={() => onCerrar()} style={styles.modalContenido}>
                  <View style={styles.modalEncabezado}>
                    <View style={styles.modalEncabezadoTexto}>
                      <Text style={styles.modalTitulo}>Detalle del viaje</Text>
                      <Text style={styles.modalDetalleEncabezado}>
                        {soloConsulta ? 'Consultá el recorrido y las condiciones del viaje' : esViajePropio ? 'Consultá los datos del viaje que publicaste' : 'Revisá los datos antes de reservar'}
                      </Text>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Cerrar detalle del viaje"
                      accessibilityHint="Cierra esta ficha y vuelve a los resultados."
                      hitSlop={8}
                      onPress={() => onCerrar()}
                      style={styles.modalCerrar}
                    >
                      <Icono nombre="x" tamano={20} color={colors.textMuted} />
                    </Pressable>
                  </View>
                  <ScrollView
                    style={styles.detalleScroll}
                    contentContainerStyle={styles.detalleScrollContenido}
                    showsVerticalScrollIndicator={false}
                  >
                    <View style={styles.detalleRutaTarjeta}>
                      <View style={styles.detalleRutaFila}>
                        <View style={styles.detalleOrigenIndicador}>
                          <Icono nombre="navigation" tamano={18} color={colors.primaryDark} />
                        </View>
                        <View style={styles.detalleRutaTextos}>
                          <Text style={styles.detalleEtiqueta}>ORIGEN</Text>
                          <Text style={styles.detalleLugar}>{localidadVisible(viajeDetalle?.origen)}</Text>
                          {direccionViajeVisible(viajeDetalle?.origen) ? (
                            <Text style={styles.detalleInfoAyuda}>{direccionViajeVisible(viajeDetalle?.origen)}</Text>
                          ) : null}
                        </View>
                      </View>
                      <View style={styles.detalleRutaConector} />
                      <View style={styles.detalleRutaFila}>
                        <View style={styles.detalleDestinoIndicador}>
                          <Icono nombre="flag" tamano={19} color={colors.onPrimary} />
                        </View>
                        <View style={styles.detalleRutaTextos}>
                          <Text style={styles.detalleEtiqueta}>DESTINO</Text>
                          <Text style={styles.detalleLugar}>{localidadVisible(viajeDetalle?.destino)}</Text>
                          {direccionViajeVisible(viajeDetalle?.destino) ? (
                            <Text style={styles.detalleInfoAyuda}>{direccionViajeVisible(viajeDetalle?.destino)}</Text>
                          ) : null}
                        </View>
                      </View>
                    </View>
      
                    <View style={styles.detalleMetricas}>
                      <View style={[styles.detalleMetrica, styles.detalleMetricaPrecio]}>
                        <Text style={styles.detalleMetricaEtiqueta}>
                          {esViajePropio ? 'PRECIO DE TU PUBLICACIÓN' : 'PRECIO POR ASIENTO'}
                        </Text>
                        <Text style={styles.detalleMetricaPrecioValor}>{precioDetalleVisible}</Text>
                      </View>
                      <View style={styles.detalleMetrica}>
                        <Text style={styles.detalleMetricaEtiqueta}>DISPONIBILIDAD</Text>
                        <Text style={styles.detalleMetricaValor}>
                          {viajeDetalle?.asientosLibres ?? 0}
                        </Text>
                        <Text style={styles.detalleMetricaAyuda}>
                          {(viajeDetalle?.asientosLibres ?? 0) === 1 ? 'asiento libre' : 'asientos libres'}
                        </Text>
                      </View>
                    </View>
      
                    <View style={styles.detalleInfoTarjeta}>
                      <View style={styles.detalleInfoFila}>
                        <View style={styles.detalleInfoIcono}><Icono nombre="clock" tamano={17} color={colors.primaryDark} /></View>
                        <View style={styles.detalleInfoTextos}>
                          <Text style={styles.detalleInfoEtiqueta}>Salida</Text>
                          <Text style={styles.detalleInfoValor}>{viajeDetalle?.salida || 'Horario a confirmar'}</Text>
                          {viajeDetalle && typeof viajeDetalle.duracionMinutos === 'number' && viajeDetalle.duracionMinutos > 0 ? (
                            <Text style={styles.detalleInfoAyuda}>
                              Duración estimada: {formatearDuracion(viajeDetalle.duracionMinutos)}
                            </Text>
                          ) : null}
                        </View>
                      </View>
      
                      <View style={styles.detalleInfoFila}>
                        <View style={styles.detalleInfoIcono}><Icono nombre="user" tamano={17} color={colors.primaryDark} /></View>
                        <View style={styles.detalleInfoTextos}>
                          <Text style={styles.detalleInfoEtiqueta}>Conductor</Text>
                          {viajeDetalle?.conductorId ? (
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={'Ver perfil de ' + (viajeDetalle.conductor || 'Conductor')}
                              accessibilityHint="Abre el perfil público del conductor."
                              hitSlop={8}
                              onPress={() => {
                                if (viajeDetalle.conductorId) onAbrirPerfilPublico(viajeDetalle.conductorId);
                                onCerrar();
                              }}
                              style={({ pressed }) => [pressed && styles.perfilDetallePresionado]}
                            >
                              <Text style={styles.detalleInfoValor}>{viajeDetalle.conductor || 'Conductor'}</Text>
                            </Pressable>
                          ) : (
                            <Text style={styles.detalleInfoValor}>{viajeDetalle?.conductor || 'Conductor'}</Text>
                          )}
                          {viajeDetalle?.conductorVerificado ? (
                            <Text style={styles.detalleInfoAyuda}>✓ Perfil verificado</Text>
                          ) : null}
                          {viajeDetalle && viajeDetalle.valoracion > 0 ? (
                            <Text style={styles.detalleInfoAyuda}>★ {viajeDetalle.valoracion.toFixed(1).replace('.', ',')} de valoración</Text>
                          ) : null}
                          {viajeDetalle && typeof viajeDetalle.conductorViajes === 'number' && viajeDetalle.conductorViajes > 0 ? (
                            <Text style={styles.detalleInfoAyuda}>{viajeDetalle.conductorViajes} {viajeDetalle.conductorViajes === 1 ? 'viaje publicado' : 'viajes publicados'}</Text>
                          ) : null}
                        </View>
                      </View>
      
                      {viajeDetalle?.vehiculoMarcaModelo?.trim() ? (
                        <View style={[styles.detalleInfoFila, styles.detalleInfoFilaUltima]}>
                          <View style={styles.detalleInfoIcono}><Icono nombre="truck" tamano={17} color={colors.primaryDark} /></View>
                          <View style={styles.detalleInfoTextos}>
                            <Text style={styles.detalleInfoEtiqueta}>Vehículo</Text>
                            <Text style={styles.detalleInfoValor}>
                              {[
                                viajeDetalle.vehiculoMarcaModelo.trim(),
                                viajeDetalle.vehiculoVersion?.trim(),
                                viajeDetalle.vehiculoColor?.trim(),
                                viajeDetalle.vehiculoAnio ? String(viajeDetalle.vehiculoAnio) : '',
                              ].filter(Boolean).join(' · ')}
                            </Text>
                          </View>
                        </View>
                      ) : null}
                    </View>
      
                    {viajeDetalle && (
                      viajeDetalle.aceptaPaquetes !== undefined
                      || viajeDetalle.aceptaEquipaje !== undefined
                      || viajeDetalle.aceptaMascotas !== undefined
                      || viajeDetalle.aceptaBebes !== undefined
                    ) ? (
                      <View style={styles.detallePoliticasTarjeta}>
                        <View style={styles.detallePoliticasCabecera}>
                          <View style={styles.detallePoliticasCabeceraIcono}>
                            <Icono nombre="heart" tamano={17} color={colors.primaryDark} />
                          </View>
                          <View style={styles.detallePoliticasTitulos}>
                            <Text style={styles.detallePoliticasTitulo}>Condiciones del viaje</Text>
                            <Text style={styles.detallePoliticasSubtitulo}>Preferencias informadas por el conductor</Text>
                          </View>
                        </View>

                        {viajeDetalle.aceptaPaquetes !== undefined ? (
                          <View style={styles.detallePoliticaFila}>
                            <View style={styles.detallePoliticaIcono}>
                              <Icono nombre="package" tamano={16} color={viajeDetalle.aceptaPaquetes ? colors.success : colors.textMuted} />
                            </View>
                            <View style={styles.detallePoliticaContenido}>
                              <View style={styles.detallePoliticaTituloFila}>
                                <Text style={styles.detallePoliticaNombre}>Paquetes</Text>
                                <View style={[
                                  styles.detallePoliticaEstado,
                                  viajeDetalle.aceptaPaquetes ? styles.detallePoliticaEstadoAceptado : styles.detallePoliticaEstadoNoAceptado,
                                ]}>
                                  <Text style={[
                                    styles.detallePoliticaEstadoTexto,
                                    viajeDetalle.aceptaPaquetes ? styles.detallePoliticaEstadoTextoAceptado : styles.detallePoliticaEstadoTextoNoAceptado,
                                  ]}>{viajeDetalle.aceptaPaquetes ? 'Aceptados' : 'No aceptados'}</Text>
                                </View>
                              </View>
                            </View>
                          </View>
                        ) : null}

                        {viajeDetalle.aceptaEquipaje !== undefined ? (
                          <View style={styles.detallePoliticaFila}>
                            <View style={styles.detallePoliticaIcono}>
                              <Icono nombre="briefcase" tamano={16} color={viajeDetalle.aceptaEquipaje ? colors.success : colors.textMuted} />
                            </View>
                            <View style={styles.detallePoliticaContenido}>
                              <View style={styles.detallePoliticaTituloFila}>
                                <Text style={styles.detallePoliticaNombre}>Equipaje</Text>
                                <View style={[
                                  styles.detallePoliticaEstado,
                                  viajeDetalle.aceptaEquipaje ? styles.detallePoliticaEstadoAceptado : styles.detallePoliticaEstadoNoAceptado,
                                ]}>
                                  <Text style={[
                                    styles.detallePoliticaEstadoTexto,
                                    viajeDetalle.aceptaEquipaje ? styles.detallePoliticaEstadoTextoAceptado : styles.detallePoliticaEstadoTextoNoAceptado,
                                  ]}>{viajeDetalle.aceptaEquipaje ? 'Aceptado' : 'No aceptado'}</Text>
                                </View>
                              </View>
                            </View>
                          </View>
                        ) : null}

                        {viajeDetalle.aceptaMascotas !== undefined ? (
                          <View style={styles.detallePoliticaFila}>
                            <View style={styles.detallePoliticaIcono}>
                              <Icono nombre="heart" tamano={16} color={viajeDetalle.aceptaMascotas ? colors.success : colors.textMuted} />
                            </View>
                            <View style={styles.detallePoliticaContenido}>
                              <View style={styles.detallePoliticaTituloFila}>
                                <Text style={styles.detallePoliticaNombre}>Mascotas</Text>
                                <View style={[
                                  styles.detallePoliticaEstado,
                                  viajeDetalle.aceptaMascotas ? styles.detallePoliticaEstadoAceptado : styles.detallePoliticaEstadoNoAceptado,
                                ]}>
                                  <Text style={[
                                    styles.detallePoliticaEstadoTexto,
                                    viajeDetalle.aceptaMascotas ? styles.detallePoliticaEstadoTextoAceptado : styles.detallePoliticaEstadoTextoNoAceptado,
                                  ]}>{viajeDetalle.aceptaMascotas ? 'Aceptadas' : 'No aceptadas'}</Text>
                                </View>
                              </View>
                              {viajeDetalle.aceptaMascotas && viajeDetalle.condicionesMascotas?.trim() ? (
                                <Text style={styles.detallePoliticaAyuda}>{viajeDetalle.condicionesMascotas.trim()}</Text>
                              ) : null}
                            </View>
                          </View>
                        ) : null}

                        {viajeDetalle.aceptaBebes !== undefined ? (
                          <View style={[styles.detallePoliticaFila, styles.detallePoliticaFilaUltima]}>
                            <View style={styles.detallePoliticaIcono}>
                              <Icono nombre="smile" tamano={16} color={viajeDetalle.aceptaBebes ? colors.success : colors.textMuted} />
                            </View>
                            <View style={styles.detallePoliticaContenido}>
                              <View style={styles.detallePoliticaTituloFila}>
                                <Text style={styles.detallePoliticaNombre}>Bebés (0 a 2 años)</Text>
                                <View style={[
                                  styles.detallePoliticaEstado,
                                  viajeDetalle.aceptaBebes ? styles.detallePoliticaEstadoAceptado : styles.detallePoliticaEstadoNoAceptado,
                                ]}>
                                  <Text style={[
                                    styles.detallePoliticaEstadoTexto,
                                    viajeDetalle.aceptaBebes ? styles.detallePoliticaEstadoTextoAceptado : styles.detallePoliticaEstadoTextoNoAceptado,
                                  ]}>{viajeDetalle.aceptaBebes ? 'Aceptados' : 'No aceptados'}</Text>
                                </View>
                              </View>
                              {viajeDetalle.aceptaBebes && viajeDetalle.condicionesBebes?.trim() ? (
                                <Text style={styles.detallePoliticaAyuda}>{viajeDetalle.condicionesBebes.trim()}</Text>
                              ) : null}
                            </View>
                          </View>
                        ) : null}
                      </View>
                    ) : null}
      
                    {viajeDetalle?.descripcion?.trim() ? (
                      <View style={styles.detalleDescripcion}>
                        <Text style={styles.detalleDescripcionTitulo}>Sobre este viaje</Text>
                        <Text style={styles.detalleDescripcionTexto}>{viajeDetalle.descripcion.trim()}</Text>
                      </View>
                    ) : null}
                  </ScrollView>
                  <View style={styles.detalleAccionFooter}>
                    {!esViajePropio && soloConsulta ? (
                      <View
                        accessible
                        accessibilityRole="text"
                        accessibilityLabel="Solo consulta. Este detalle no permite elegir asientos ni solicitar reservas."
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: spacing.sm,
                          padding: spacing.md,
                          borderRadius: 14,
                          borderWidth: 1,
                          borderColor: colors.primarySoftBorder,
                          backgroundColor: colors.primarySoft,
                        }}
                      >
                        <Icono nombre="info" tamano={18} color={colors.primaryDark} />
                        <View style={{ flex: 1, gap: 3 }}>
                          <Text style={{ color: colors.primaryDark, fontSize: 13, fontWeight: '800' }}>Solo consulta</Text>
                          <Text style={{ color: colors.textMuted, fontSize: 12, lineHeight: 17 }}>
                            Podés consultar los datos del viaje. No se puede solicitar una reserva hasta que tu cuenta esté en modo pasajero y se hayan verificado sus permisos.
                          </Text>
                        </View>
                      </View>
                    ) : null}
                    {esViajePropio ? (
                      <View
                        style={styles.detalleViajePropio}
                        accessible
                        accessibilityRole="text"
                        accessibilityLabel="Este es tu viaje"
                      >
                        <Icono nombre="info" tamano={18} color={colors.primaryDark} />
                        <View style={styles.detalleViajePropioTextos}>
                          <Text style={styles.detalleViajePropioTitulo}>Este es tu viaje</Text>
                          <Text style={styles.detalleViajePropioTexto}>
                            Lo publicaste desde tu cuenta. No podés reservarlo como pasajero; gestioná las solicitudes desde Mis viajes.
                          </Text>
                        </View>
                      </View>
                    ) : null}
                    {puedeEnviarPaquete && viajeDetalle ? (
                      <BotonAccion
                        label="Enviar un paquete"
                        accessibilityLabel={`Solicitar el envío de un paquete en el viaje de ${localidadVisible(viajeDetalle.origen)} a ${localidadVisible(viajeDetalle.destino)}`}
                        accessibilityHint="Abre el formulario para indicar tamaño, peso y destinatario del paquete."
                        variante="secundario"
                        style={{ minHeight: 46, marginBottom: spacing.xs }}
                        leadingIcon={<Icono nombre="package" tamano={17} color={colors.primaryDark} />}
                        onPress={() => {
                          onSolicitarPaquete?.(viajeDetalle);
                          onCerrar();
                        }}
                      />
                    ) : null}
                    {!soloConsulta && !esViajePropio ? (
                    <BotonAccion
                      label={etiquetaAccion}
                      accessibilityLabel={esViajePropio ? 'Este es tu viaje. No podés reservarlo como pasajero.' : salidaVencida ? 'Este viaje ya salió y no se puede reservar.' : estadoNoReservable ? 'Viaje no disponible para reservar.' : viajeDetalle && viajeDetalle.asientosLibres > 0 ? 'Elegir asientos para este viaje' : 'No hay lugares disponibles'}
                      accessibilityHint={puedeReservar ? 'Abre la selección de asientos y permite revisar el importe antes de enviar la solicitud.' : 'La reserva no está disponible para este viaje.'}
                      variante="principal"
                      disabled={!puedeReservar}
                      style={styles.botonEnviarSolicitud}
                      labelStyle={styles.botonEnviarSolicitudTexto}
                      onPress={() => {
                        if (!puedeReservar || !viajeDetalle) return;
                        onAbrirReserva(viajeDetalle);
                        onCerrar();
                      }}
                    />
                    ) : null}
                  </View>
                </HojaInferior>
              </View>
            </Modal>
      
      
  );
}
