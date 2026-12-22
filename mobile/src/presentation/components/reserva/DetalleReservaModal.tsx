// Archivo: mobile/src/presentation/components/reserva/DetalleReservaModal.tsx
/**
 * Responsabilidad: muestra los datos completos de una reserva en una hoja modal.
 * Centraliza formato de ubicaciones, asientos, conductor, vehículo y pago.
 */
import { useEffect, useState } from 'react';
import {
  Alert,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors, radius, spacing, reservationColors as c } from '../../../core/theme/theme';
import type { SolicitudDto, ViajeDto } from '../../../data/datasources/ViajesApi';
import type { RespuestaPropuestaParcialBodyDto } from '../../../modules/reservas/data/dto/ReservasDtos';
import { numerarAsientos } from '../SelectorAsientos';
import { Icono } from '../Icono';
import { PanelInferiorAnimado } from '../PanelInferiorAnimado';
import { fechaDeSalidaLegible, horaDeSalida } from './FechaReserva';
import { DriverRow } from './DriverRow';
import { VehicleRow } from './VehicleRow';
import { PaymentRow } from './PaymentRow';

interface Props {
  visible: boolean;
  solicitud: SolicitudDto;
  viaje?: ViajeDto;
  onCerrar: () => void;
  onAbrirPerfilPublico?: (usuarioId: string) => void;
  onCompartirPdf?: () => void;
  onEnviarMensaje?: () => void;
  onEditar?: () => void;
  onCancelar?: () => void;
  onResponderPropuesta?: (body: RespuestaPropuestaParcialBodyDto) => Promise<void>;
}

function separarUbicacion(valor: string) {
  const partes = valor.split(',').map(parte => parte.trim()).filter(Boolean);
  const ultimaParte = partes[partes.length - 1] ?? '';
  const terminaEnPais = ultimaParte.toLocaleLowerCase('es-AR') === 'argentina';
  const tieneProvinciaYRegion = partes.length >= 3;

  return {
    localidad: partes[0] || '—',
    provincia: tieneProvinciaYRegion
      ? partes[1] || '—'
      : partes.length === 2 && !terminaEnPais ? partes[1] : '—',
    pais: tieneProvinciaYRegion ? partes.slice(2).join(', ') : terminaEnPais ? ultimaParte : 'Argentina',
  };
}

function resumenSecundarioUbicacion(ubicacion: ReturnType<typeof separarUbicacion>): string {
  return [ubicacion.provincia !== '—' ? ubicacion.provincia : null, ubicacion.pais]
    .filter(Boolean)
    .join(' · ');
}

export function DetalleReservaModal({
  visible,
  solicitud,
  viaje,
  onCerrar,
  onAbrirPerfilPublico,
  onCompartirPdf,
  onEnviarMensaje,
  onEditar,
  onCancelar,
  onResponderPropuesta,
}: Props) {
  const [pasajerosSeleccionados, setPasajerosSeleccionados] = useState<number[]>([]);
  const [procesandoRespuesta, setProcesandoRespuesta] = useState(false);
  const [errorPropuesta, setErrorPropuesta] = useState<string | null>(null);
  const fecha = solicitud.fecha_salida ?? viaje?.fecha_salida ?? viaje?.fecha_salida_local;
  const origenCompleto = solicitud.origen || viaje?.origen || '';
  const destinoCompleto = solicitud.destino || viaje?.destino || '';
  const origenDetalle = separarUbicacion(origenCompleto);
  const destinoDetalle = separarUbicacion(destinoCompleto);
  const estado = solicitud.estado;
  const cantidadPropuesta = solicitud.propuesta_cantidad_asientos ?? 0;
  const propuestaActiva = estado === 'pendiente' && cantidadPropuesta > 0;
  const pasajerosPropuesta = solicitud.pasajeros ?? [];
  const conductorNombre = solicitud.conductor_nombre ?? viaje?.conductor_nombre ?? 'Conductor';
  const telefonoConductor = (solicitud.conductor_telefono ?? '').replace(/[^0-9+]/g, '');
  const puedeLlamarConductor = estado === 'aceptada' && telefonoConductor.length >= 7;
  const llamarConductor = async () => {
    if (!puedeLlamarConductor) return;
    try {
      await Linking.openURL(`tel:${telefonoConductor}`);
    } catch {
      Alert.alert('No se pudo iniciar la llamada', 'Revisá que el dispositivo tenga una aplicación de llamadas disponible.');
    }
  };
  const cantidad = Math.max(1, solicitud.cantidad_asientos || 1);
  const precioAsiento = solicitud.precio_por_asiento ?? viaje?.precio_por_asiento;
  const metodoPago = solicitud.metodo_pago ?? viaje?.metodo_pago ?? null;
  const puntoEncuentro = solicitud.punto_encuentro?.trim() || '';
  const etiquetaEstado = estado === 'aceptada'
    ? 'Confirmada'
    : estado === 'rechazada'
      ? 'Rechazada'
      : estado === 'cancelada'
        ? 'Cancelada'
        : 'Pendiente';
  const numerosPorId = numerarAsientos(viaje?.layout_asientos);
  const asientosElegidos = (solicitud.asientos_ids ?? [])
    .map(id => numerosPorId.get(id))
    .filter((numero): numero is number => typeof numero === 'number')
    .sort((a, b) => a - b);

  useEffect(() => {
    setPasajerosSeleccionados([]);
    setErrorPropuesta(null);
    setProcesandoRespuesta(false);
  }, [visible, solicitud.id, cantidadPropuesta]);

  const enviarRespuestaPropuesta = async (accion: 'aceptar' | 'rechazar') => {
    if (!onResponderPropuesta || procesandoRespuesta) return;
    if (accion === 'aceptar' && pasajerosSeleccionados.length !== cantidadPropuesta) return;

    setProcesandoRespuesta(true);
    setErrorPropuesta(null);
    try {
      await onResponderPropuesta({
        accion,
        pasajeros_indices: accion === 'aceptar'
          ? [...pasajerosSeleccionados].sort((a, b) => a - b)
          : [],
      });
      onCerrar();
    } catch (error) {
      setErrorPropuesta(
        error instanceof Error && error.message
          ? error.message
          : 'No pudimos responder la propuesta. Intentá nuevamente.',
      );
    } finally {
      setProcesandoRespuesta(false);
    }
  };

  const confirmarRechazoPropuesta = () => {
    Alert.alert(
      '¿Rechazar la propuesta?',
      'La solicitud se cancelará y se liberarán todos los asientos reservados.',
      [
        { text: 'Volver', style: 'cancel' },
        {
          text: 'Rechazar propuesta',
          style: 'destructive',
          onPress: () => { void enviarRespuestaPropuesta('rechazar'); },
        },
      ],
    );
  };

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onCerrar}>
      <View style={styles.overlay}>
        <PanelInferiorAnimado visible={visible} style={styles.hoja} accessibilityViewIsModal>
          <View style={styles.encabezado}>
            <View style={styles.encabezadoTexto}>
              <Text accessibilityRole="header" style={styles.titulo}>Detalle de mi reserva</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cerrar detalle de reserva"
              onPress={onCerrar}
              style={styles.cerrar}
            >
              <Text style={styles.cerrarTexto}>×</Text>
            </Pressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.contenido}>
            <View style={[styles.bloque, styles.bloqueRecorrido]}>
              <View style={styles.fechaRecorridoFila}>
                <View style={styles.fechaRecorridoDatos}>
                  <View style={styles.fechaRecorridoIcono}>
                    <Icono nombre="calendar" tamano={17} color={c.brand} />
                  </View>
                  <View style={styles.fechaRecorridoTextos}>
                    <Text style={styles.datoEtiqueta}>FECHA DE SALIDA</Text>
                    <Text style={styles.fechaRecorridoTexto}>
                      {fechaDeSalidaLegible(fecha)}
                    </Text>
                  </View>
                </View>
                <View style={styles.horaRecorrido}>
                  <Text style={styles.datoEtiqueta}>HORA</Text>
                  <Text style={styles.horaRecorridoTexto}>{horaDeSalida(fecha)}</Text>
                </View>
              </View>
              <View style={styles.separadorRecorrido} />
              <View style={styles.trayectoDetalle}>
                <View style={styles.trayectoMarcadores} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                  <View style={styles.marcadorOrigen} />
                  <View style={styles.lineaTrayecto} />
                  <View style={styles.marcadorDestino} />
                </View>
                <View style={styles.trayectoUbicaciones}>
                  <View style={styles.trayectoUbicacion}>
                    <Text style={styles.datoEtiqueta}>ORIGEN</Text>
                    <Text style={styles.trayectoLocalidad}>{origenDetalle.localidad}</Text>
                    <Text style={styles.trayectoSecundario}>{resumenSecundarioUbicacion(origenDetalle)}</Text>
                  </View>
                  <View style={styles.trayectoUbicacion}>
                    <Text style={styles.datoEtiqueta}>DESTINO</Text>
                    <Text style={styles.trayectoLocalidad}>{destinoDetalle.localidad}</Text>
                    <Text style={styles.trayectoSecundario}>{resumenSecundarioUbicacion(destinoDetalle)}</Text>
                  </View>
                </View>
              </View>
            </View>
            <View style={styles.bloque}>
              <Text style={styles.seccionTitulo}>Conductor</Text>
              <DriverRow
                nombre={conductorNombre}
                foto={solicitud.conductor_foto ?? viaje?.conductor_foto}
                viajes={viaje?.conductor_viajes}
                valoracion={viaje?.valoracion}
                subtitulo={viaje?.conductor_viajes === 0 ? 'Conductor nuevo' : undefined}
                verificado={Boolean(viaje?.conductor_verificado)}
                usuarioId={solicitud.conductor_id ?? viaje?.conductor_id}
                onAbrirPerfil={onAbrirPerfilPublico}
              />
            </View>
            <View style={styles.bloque}>
              <Text style={styles.seccionTitulo}>Vehículo</Text>
              <VehicleRow
                foto={viaje?.vehiculo_foto}
                modelo={viaje?.vehiculo_marca_modelo}
                color={viaje?.vehiculo_color}
                anio={viaje?.vehiculo_anio}
                patente={viaje?.vehiculo_patente}
              />
            </View>
            <View style={styles.bloque}>
              <Text style={styles.seccionTitulo}>Pago y estado</Text>
              <PaymentRow
                amount={typeof precioAsiento === 'number' ? precioAsiento * cantidad : null}
                method={metodoPago}
                monedaCodigo={viaje?.moneda_codigo ?? 'ARS'}
                monedaDecimales={viaje?.moneda_decimales ?? 2}
                compacto
              />
              <View style={[
                styles.estadoReservaBanner,
                estado === 'aceptada' && styles.estadoReservaConfirmada,
                estado === 'pendiente' && styles.estadoReservaPendiente,
                estado === 'rechazada' && styles.estadoReservaRechazada,
                estado === 'cancelada' && styles.estadoReservaCancelada,
              ]}>
                <Icono
                  nombre={estado === 'aceptada' ? 'check-circle' : estado === 'pendiente' ? 'clock' : estado === 'rechazada' ? 'x-circle' : 'slash'}
                  tamano={19}
                  color={estado === 'aceptada' ? colors.success : estado === 'pendiente' ? colors.warning : estado === 'rechazada' ? colors.danger : colors.textMuted}
                />
                <View style={styles.estadoReservaTextos}>
                  <Text style={[
                    styles.estadoReservaTitulo,
                    estado === 'aceptada' && styles.estadoReservaTextoOk,
                    estado === 'pendiente' && styles.estadoReservaTextoPendiente,
                    estado === 'rechazada' && styles.estadoReservaTextoError,
                  ]}>{etiquetaEstado}</Text>
                  <Text style={styles.estadoReservaDetalle}>
                    {estado === 'aceptada'
                      ? puntoEncuentro ? 'Revisá el punto de encuentro indicado.' : 'Coordiná el encuentro con el conductor por mensaje.'
                      : estado === 'pendiente'
                        ? propuestaActiva
                          ? 'El conductor propuso reducir la cantidad de asientos. Revisá la propuesta para responder.'
                          : 'El conductor todavía debe responder tu solicitud.'
                        : estado === 'rechazada'
                          ? 'Podés buscar otro viaje disponible.'
                          : 'Esta reserva ya no está activa.'}
                  </Text>
                </View>
              </View>
              <Text style={styles.dato}>
                {cantidad} {cantidad === 1 ? 'asiento' : 'asientos'}
              </Text>
              {asientosElegidos.length > 0 ? (
                <Text style={styles.dato}>
                  Asientos elegidos: {asientosElegidos.map(numero => `#${numero}`).join(', ')}
                </Text>
              ) : null}
            </View>
            {propuestaActiva && onResponderPropuesta ? (
              <View style={[styles.bloque, styles.bloquePropuesta]}>
                <Text style={styles.propuestaTitulo}>Propuesta del conductor</Text>
                <Text style={styles.propuestaAyuda}>
                  El conductor puede llevar {cantidadPropuesta} {cantidadPropuesta === 1 ? 'pasajero' : 'pasajeros'} en lugar de los {solicitud.cantidad_asientos} solicitados. Elegí exactamente quiénes viajarán.
                </Text>
                <Text style={styles.propuestaConteo}>
                  {pasajerosSeleccionados.length} de {cantidadPropuesta} seleccionados
                </Text>
                {pasajerosPropuesta.length > 0 ? pasajerosPropuesta.map((pasajero, indice) => {
                  const seleccionado = pasajerosSeleccionados.includes(indice);
                  const limiteAlcanzado = pasajerosSeleccionados.length >= cantidadPropuesta;
                  return (
                    <Pressable
                      key={`${solicitud.id}-pasajero-${indice}`}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: seleccionado, disabled: procesandoRespuesta || (!seleccionado && limiteAlcanzado) }}
                      onPress={() => setPasajerosSeleccionados(actuales => {
                        if (actuales.includes(indice)) return actuales.filter(valor => valor !== indice);
                        if (actuales.length >= cantidadPropuesta) return actuales;
                        return [...actuales, indice];
                      })}
                      disabled={procesandoRespuesta || (!seleccionado && limiteAlcanzado)}
                      style={({ pressed }) => [
                        styles.opcionPasajero,
                        seleccionado && styles.opcionPasajeroSeleccionado,
                        pressed && styles.presionado,
                      ]}
                    >
                      <View style={[styles.opcionPasajeroMarca, seleccionado && styles.opcionPasajeroMarcaSeleccionada]}>
                        {seleccionado ? <Icono nombre="check" tamano={14} color={colors.onPrimary} /> : null}
                      </View>
                      <Text style={styles.opcionPasajeroNombre}>
                        {pasajero.nombre_completo?.trim() || `Pasajero ${indice + 1}`}
                      </Text>
                    </Pressable>
                  );
                }) : (
                  <Text style={styles.propuestaError}>No se pudo cargar la lista de pasajeros de esta solicitud. Actualizá la pantalla para volver a intentar.</Text>
                )}
                {pasajerosPropuesta.length > 0 && pasajerosPropuesta.length < cantidadPropuesta ? (
                  <Text style={styles.propuestaError}>La lista de pasajeros está incompleta. Actualizá la pantalla antes de confirmar.</Text>
                ) : null}
                {errorPropuesta ? <Text accessibilityRole="alert" style={styles.propuestaError}>{errorPropuesta}</Text> : null}
                <Pressable
                  accessibilityRole="button"
                  disabled={procesandoRespuesta || pasajerosSeleccionados.length !== cantidadPropuesta || pasajerosPropuesta.length < cantidadPropuesta}
                  onPress={() => { void enviarRespuestaPropuesta('aceptar'); }}
                  style={({ pressed }) => [
                    styles.propuestaConfirmar,
                    (procesandoRespuesta || pasajerosSeleccionados.length !== cantidadPropuesta || pasajerosPropuesta.length < cantidadPropuesta) && styles.propuestaDeshabilitada,
                    pressed && styles.presionado,
                  ]}
                >
                  <Text style={styles.propuestaConfirmarTexto}>
                    {procesandoRespuesta ? 'Confirmando...' : 'Confirmar propuesta'}
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={procesandoRespuesta}
                  onPress={confirmarRechazoPropuesta}
                  style={({ pressed }) => [styles.propuestaRechazar, procesandoRespuesta && styles.propuestaDeshabilitada, pressed && styles.presionado]}
                >
                  <Text style={styles.propuestaRechazarTexto}>Rechazar propuesta</Text>
                </Pressable>
              </View>
            ) : null}
            {puntoEncuentro || estado === 'aceptada' || estado === 'pendiente' ? (
              <View style={styles.bloque}>
                <View style={styles.encuentroCabecera}>
                  <View style={styles.encuentroIcono}>
                    <Icono nombre="map-pin" tamano={16} color={c.brand} />
                  </View>
                  <View style={styles.encuentroTextos}>
                    <Text style={styles.seccionTitulo}>Punto de encuentro</Text>
                    <Text style={styles.encuentroAyuda}>
                      {puntoEncuentro ? 'Lugar indicado para encontrarse' : 'Todavía no hay un lugar definido'}
                    </Text>
                  </View>
                  <View style={[styles.encuentroEstado, puntoEncuentro ? styles.encuentroEstadoDefinido : styles.encuentroEstadoPendiente]}>
                    <Text style={[styles.encuentroEstadoTexto, puntoEncuentro ? styles.encuentroEstadoTextoDefinido : styles.encuentroEstadoTextoPendiente]}>
                      {puntoEncuentro ? 'Definido' : 'A coordinar'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.encuentroDato}>
                  {puntoEncuentro || (estado === 'aceptada'
                    ? 'Escribile al conductor para acordar el lugar exacto.'
                    : 'Se informa cuando el conductor responda la solicitud.')}
                </Text>
              </View>
            ) : null}
            {viaje?.descripcion ? (
              <View style={styles.bloque}>
                <Text style={styles.seccionTitulo}>Información del viaje</Text>
                <Text style={styles.dato}>{viaje.descripcion}</Text>
              </View>
            ) : null}
            {onCompartirPdf ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Compartir detalle de mi reserva en PDF"
                accessibilityHint="Genera un comprobante PDF para guardar o enviar."
                onPress={onCompartirPdf}
                style={({ pressed }) => [styles.compartir, pressed && styles.presionado]}
              >
                <Icono nombre="file-text" tamano={18} color="#FFFFFF" />
                <Text style={styles.compartirTexto}>Compartir reserva en PDF</Text>
                <Icono nombre="share-2" tamano={16} color="#FFFFFF" />
              </Pressable>
            ) : null}
          </ScrollView>
          {(onEnviarMensaje && estado === 'aceptada')
            || puedeLlamarConductor
            || (onEditar && estado === 'pendiente' && !propuestaActiva)
            || (onCancelar && !propuestaActiva && (estado === 'pendiente' || estado === 'aceptada')) ? (
              <View style={styles.acciones}>
                {puedeLlamarConductor ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Llamar al conductor ${conductorNombre}`}
                    accessibilityHint="Inicia una llamada al teléfono compartido por el conductor."
                    onPress={() => { void llamarConductor(); }}
                    style={({ pressed }) => [styles.contactar, styles.llamar, pressed && styles.presionado]}
                  >
                    <Icono nombre="phone" tamano={17} color={colors.onPrimary} />
                    <Text style={styles.contactarTexto}>Llamar</Text>
                  </Pressable>
                ) : null}
                {onEnviarMensaje && estado === 'aceptada' ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Contactar al conductor ${conductorNombre}`}
                    accessibilityHint="Abre el chat para coordinar los detalles de tu viaje."
                    onPress={() => { onCerrar(); onEnviarMensaje(); }}
                    style={({ pressed }) => [styles.contactar, pressed && styles.presionado]}
                  >
                    <Icono nombre="message-circle" tamano={17} color={colors.onPrimary} />
                    <Text style={styles.contactarTexto}>Contactar conductor</Text>
                  </Pressable>
                ) : null}
                <View style={styles.accionesSecundarias}>
                  {onEditar && estado === 'pendiente' && !propuestaActiva ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Modificar solicitud de reserva"
                      onPress={() => { onCerrar(); onEditar(); }}
                      style={({ pressed }) => [styles.accionSecundaria, pressed && styles.presionado]}
                    >
                      <Icono nombre="edit-3" tamano={15} color={c.brand} />
                      <Text style={styles.accionModificarTexto}>Modificar</Text>
                    </Pressable>
                  ) : null}
                  {onCancelar && !propuestaActiva && (estado === 'pendiente' || estado === 'aceptada') ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Cancelar reserva"
                      accessibilityHint="Vas a poder revisar la acción antes de confirmar la cancelación."
                      onPress={() => { onCerrar(); onCancelar(); }}
                      style={({ pressed }) => [styles.accionSecundaria, styles.accionCancelar, pressed && styles.presionado]}
                    >
                      <Icono nombre="x" tamano={15} color={colors.danger} />
                      <Text style={styles.accionCancelarTexto}>Cancelar reserva</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            ) : null}
        </PanelInferiorAnimado>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  acciones: { gap: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: c.line },
  bloquePropuesta: { gap: spacing.sm, backgroundColor: c.softSurface },
  propuestaTitulo: { color: c.ink, fontSize: 15, lineHeight: 21, fontWeight: '800' },
  propuestaAyuda: { color: c.muted, fontSize: 12, lineHeight: 18 },
  propuestaConteo: { color: c.ink, fontSize: 12, fontWeight: '800', fontVariant: ['tabular-nums'] },
  opcionPasajero: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm, borderRadius: 11, borderWidth: 1, borderColor: c.line, backgroundColor: colors.surface },
  opcionPasajeroSeleccionado: { borderColor: c.brand, backgroundColor: colors.surface },
  opcionPasajeroMarca: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: c.line, backgroundColor: colors.surface },
  opcionPasajeroMarcaSeleccionada: { borderColor: c.brand, backgroundColor: c.brand },
  opcionPasajeroNombre: { flex: 1, color: c.ink, fontSize: 13, fontWeight: '600' },
  propuestaConfirmar: { minHeight: 46, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: 12, backgroundColor: c.brand },
  propuestaConfirmarTexto: { color: colors.onPrimary, fontSize: 13, fontWeight: '800' },
  propuestaRechazar: { minHeight: 42, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: 12, backgroundColor: colors.dangerBg },
  propuestaRechazarTexto: { color: colors.danger, fontSize: 13, fontWeight: '700' },
  propuestaError: { color: colors.danger, fontSize: 12, lineHeight: 17 },
  propuestaDeshabilitada: { opacity: 0.45 },
  contactar: { flex: 1, minWidth: 116, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, paddingHorizontal: spacing.md, borderRadius: 13, backgroundColor: c.brand, borderWidth: 1, borderColor: c.brand },
  llamar: { backgroundColor: colors.ink, borderColor: colors.ink },
  contactarTexto: { color: colors.onPrimary, fontSize: 14, fontWeight: '700' },
  accionesSecundarias: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  accionSecundaria: { flex: 1, minWidth: 120, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: spacing.md, borderRadius: 12, borderWidth: 1, borderColor: c.line, backgroundColor: colors.surface },
  accionCancelar: { borderWidth: 0, borderColor: 'transparent', backgroundColor: colors.dangerBg },
  accionModificarTexto: { color: c.brand, fontSize: 13, fontWeight: '700' },
  accionCancelarTexto: { color: colors.danger, fontSize: 13, fontWeight: '700' },
  compartir: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: spacing.md, marginBottom: spacing.md, paddingHorizontal: spacing.md, borderRadius: 15, backgroundColor: c.brand, borderWidth: 1, borderColor: c.brand },
  compartirTexto: { color: colors.onPrimary, fontSize: 14, fontWeight: '700' },
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlayModal },
  hoja: { maxHeight: '92%', backgroundColor: colors.sheetBackground, borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 12, borderWidth: 1, borderColor: c.line },
  encabezado: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 14 },
  encabezadoTexto: { flex: 1, minWidth: 0 },
  titulo: { color: c.ink, fontSize: 20, lineHeight: 26, fontWeight: '800', letterSpacing: -0.35 },
  cerrar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: c.line, alignItems: 'center', justifyContent: 'center' },
  cerrarTexto: { color: c.ink, fontSize: 26, lineHeight: 28, fontWeight: '500' },
  contenido: { paddingBottom: 28, gap: 10 },
  bloque: { padding: spacing.md, borderWidth: StyleSheet.hairlineWidth, borderColor: c.line, borderRadius: 14, backgroundColor: colors.surface },
  bloqueRecorrido: { padding: spacing.mdPlus },
  fechaRecorridoFila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  fechaRecorridoDatos: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  fechaRecorridoIcono: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: c.softSurface },
  fechaRecorridoTextos: { flex: 1, minWidth: 0, gap: 3 },
  datoEtiqueta: { color: c.muted, fontSize: 11, lineHeight: 15, fontWeight: '800', letterSpacing: 0.65 },
  fechaRecorridoTexto: { color: c.ink, fontSize: 13, lineHeight: 18, fontWeight: '700', textTransform: 'capitalize' },
  horaRecorrido: { minWidth: 76, alignItems: 'flex-end', gap: 3 },
  horaRecorridoTexto: { color: c.brand, fontSize: 19, lineHeight: 24, fontWeight: '800', fontVariant: ['tabular-nums'] },
  separadorRecorrido: { height: StyleSheet.hairlineWidth, backgroundColor: c.line, marginVertical: spacing.md },
  trayectoDetalle: { flexDirection: 'row', gap: spacing.sm },
  trayectoMarcadores: { width: 16, alignItems: 'center', paddingTop: 4, paddingBottom: 4 },
  marcadorOrigen: { width: 10, height: 10, borderRadius: 5, backgroundColor: c.brand },
  lineaTrayecto: { width: 2, flex: 1, minHeight: 26, backgroundColor: c.line, marginVertical: 3 },
  marcadorDestino: { width: 10, height: 10, borderRadius: 5, backgroundColor: c.ok },
  trayectoUbicaciones: { flex: 1, minWidth: 0, justifyContent: 'space-between', gap: spacing.md },
  trayectoUbicacion: { gap: 2 },
  trayectoLocalidad: { color: c.ink, fontSize: 15, lineHeight: 20, fontWeight: '800' },
  trayectoSecundario: { color: c.muted, fontSize: 11, lineHeight: 16 },
  seccionTitulo: { color: c.brand, fontSize: 11, fontWeight: '800', letterSpacing: 0.85, textTransform: 'uppercase', marginBottom: 8 },

  estadoReservaBanner: { minHeight: 58, flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, marginTop: spacing.sm, marginBottom: spacing.sm, padding: spacing.sm, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth },
  estadoReservaConfirmada: { backgroundColor: colors.successBg, borderColor: colors.successSoftBorder },
  estadoReservaPendiente: { backgroundColor: colors.warningBg, borderColor: colors.warningBg },
  estadoReservaRechazada: { backgroundColor: colors.dangerBg, borderColor: colors.dangerBg },
  estadoReservaCancelada: { backgroundColor: colors.neutralSoftBg, borderColor: colors.border },
  estadoReservaTextos: { flex: 1, minWidth: 0, gap: 2 },
  estadoReservaTitulo: { color: c.ink, fontSize: 13, lineHeight: 18, fontWeight: '800' },
  estadoReservaTextoOk: { color: colors.success },
  estadoReservaTextoPendiente: { color: colors.warning },
  estadoReservaTextoError: { color: colors.danger },
  estadoReservaDetalle: { color: c.muted, fontSize: 11, lineHeight: 16 },
  dato: { color: c.ink, fontSize: 13, lineHeight: 19, marginTop: 2 },
  encuentroCabecera: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  encuentroIcono: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: c.softSurface },
  encuentroTextos: { flex: 1, minWidth: 0 },
  encuentroAyuda: { color: c.muted, fontSize: 11, lineHeight: 15, marginTop: 2 },
  encuentroEstado: { paddingHorizontal: spacing.sm, paddingVertical: 5, borderRadius: radius.pill },
  encuentroEstadoDefinido: { backgroundColor: colors.successBg },
  encuentroEstadoPendiente: { backgroundColor: colors.warningBg },
  encuentroEstadoTexto: { fontSize: 11, lineHeight: 14, fontWeight: '800' },
  encuentroEstadoTextoDefinido: { color: colors.success },
  encuentroEstadoTextoPendiente: { color: colors.warning },
  encuentroDato: { color: c.ink, fontSize: 13, lineHeight: 19, marginTop: spacing.md, padding: spacing.sm, borderRadius: radius.md, backgroundColor: c.softSurface },
  presionado: { opacity: 0.84, transform: [{ scale: 0.99 }] },
});
