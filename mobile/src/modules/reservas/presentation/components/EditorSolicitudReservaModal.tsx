// Archivo: mobile/src/modules/reservas/presentation/components/EditorSolicitudReservaModal.tsx
import React from 'react';
import {
  ActivityIndicator, Modal, Pressable, ScrollView, Text, View,
} from 'react-native';
import { colors } from '../../../../core/theme/design-system';
import type { SolicitudDto } from '../../data/dto/ReservasDtos';
import type { ViajeDto } from '../../../viajes';
import { localidadVisible } from '../../../../core/utils/localidad';
import { formatearPrecio } from '../../../../core/utils/formato';
import { BotonAccion } from '../../../../presentation/components/BotonAccion';
import { HojaInferior } from '../../../../presentation/components/HojaInferior';
import { Icono } from '../../../../presentation/components/Icono';
import { PanelSuperficie } from '../../../../presentation/components/PanelSuperficie';
import { calcularTotalAsientos, crearLayoutAsientosPorVehiculo, SelectorAsientos } from '../../../../presentation/components/SelectorAsientos';
import { styles } from '../styles/Reservas.styles';
import { formatearFechaHoraReserva } from '../../application/FormatearFechaHoraReserva';

type MetodoPagoReserva = 'efectivo' | 'transferencia' | 'mercadopago';
type LayoutAsientos = ReturnType<typeof crearLayoutAsientosPorVehiculo>;

interface Props {
  solicitud: SolicitudDto | null;
  viaje: ViajeDto | null;
  visible: boolean;
  guardando: boolean;
  asientos: string[];
  layout: LayoutAsientos;
  asientosBloqueados: string[];
  maximoAsientos: number;
  metodosPago: string[];
  metodoPago: MetodoPagoReserva;
  metodoPagoValido: boolean;
  error: string | null;
  onCambiarAsientos: (ids: string[]) => void;
  onCambiarMetodoPago: (metodo: MetodoPagoReserva) => void;
  onGuardar: () => void;
  onCerrar: () => void;
}

/** Modal de edición de una solicitud pendiente: asientos, pago y resumen del viaje. */
export function EditorSolicitudReservaModal({
  solicitud,
  viaje,
  visible,
  guardando,
  asientos,
  layout,
  asientosBloqueados,
  maximoAsientos,
  metodosPago,
  metodoPago,
  metodoPagoValido,
  error,
  onCambiarAsientos,
  onCambiarMetodoPago,
  onGuardar,
  onCerrar,
}: Props) {
  const cerrarSiEsPosible = () => {
    if (!guardando) onCerrar();
  };
  const puedeGuardar = !guardando && Boolean(viaje) && asientos.length > 0 && metodoPagoValido;
  const asientosPropios = new Set(asientos);
  const filtrarAsientosPropios = (ids?: string[] | null) =>
    (ids ?? []).filter(id => !asientosPropios.has(id));

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={cerrarSiEsPosible}>
      <View style={styles.modalEdicionFondo}>
        <HojaInferior visible={visible} onCerrar={cerrarSiEsPosible} cerrarAlArrastrar={false} duracionEntrada={320} style={[styles.modalEdicionContenido, { height: '92%', minHeight: '72%', alignSelf: 'stretch' }]}>
          <View style={styles.modalEdicionEncabezado}>
            <View style={styles.modalEdicionTitulos}>
              <Text style={styles.modalEdicionTitulo}>Modificar solicitud</Text>
              <Text style={styles.modalEdicionSubtitulo}>
                Actualizá tus asientos o el medio de pago mientras el conductor todavía no la haya confirmado.
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cerrar modificación de solicitud"
              accessibilityState={{ disabled: guardando, busy: guardando }}
              disabled={guardando}
              onPress={onCerrar}
              style={styles.modalEdicionCerrar}
            >
              <Text style={styles.modalEdicionCerrarTexto}>×</Text>
            </Pressable>
          </View>
          <ScrollView
            style={{ flex: 1, minHeight: 0, flexShrink: 1 }}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator
            contentContainerStyle={styles.modalEdicionScroll}
          >
            {solicitud ? (
              <PanelSuperficie variante="suave" densidad="compacta" style={styles.resumenViajeEdicion}>
                <View style={styles.resumenViajeIcono}><Icono nombre="map-pin" tamano={17} color={colors.primaryDark} /></View>
                <View style={styles.resumenViajeTexto}>
                  <Text style={styles.resumenViajeRuta} numberOfLines={2}>
                    {localidadVisible(solicitud.origen)} → {localidadVisible(solicitud.destino)}
                  </Text>
                  <Text style={styles.resumenViajeFecha}>
                    {formatearFechaHoraReserva(solicitud.fecha_salida) || 'Fecha a confirmar'}
                  </Text>
                </View>
              </PanelSuperficie>
            ) : null}
            {viaje ? (
              <>
                <Text style={styles.modalEdicionSeccion}>Asientos</Text>
                <SelectorAsientos
                  layout={layout}
                  bloqueados={asientosBloqueados}
                  ocupados={filtrarAsientosPropios(viaje.asientos_ocupados)}
                  ocupadosConductor={filtrarAsientosPropios(viaje.asientos_ocupados_conductor)}
                  noDisponibles={filtrarAsientosPropios(viaje.asientos_no_disponibles)}
                  reservados={filtrarAsientosPropios(viaje.asientos_reservados)}
                  reservadosPendientes={filtrarAsientosPropios(viaje.asientos_reservados_pendientes)}
                  seleccionados={asientos}
                  maximoSeleccionable={maximoAsientos}
                  precioPorAsiento={viaje.precio_por_asiento}
                  mostrarPrecioPorAsiento={false}
                  cantidadAsientos={viaje.asientos_totales}
                  vehiculoModelo={viaje.vehiculo_marca_modelo ?? viaje.tipo_vehiculo}
                  deshabilitado={guardando}
                  onChange={onCambiarAsientos}
                />
                <Text style={styles.modalEdicionSeccion}>Método de pago</Text>
                <View style={styles.metodosPagoEdicion} accessibilityRole="radiogroup" accessibilityLabel="Método de pago disponible">
                  {([
                    { valor: 'efectivo', etiqueta: 'Efectivo' },
                    { valor: 'transferencia', etiqueta: 'Transferencia' },
                    { valor: 'mercadopago', etiqueta: 'Mercado Pago' },
                  ] as const).filter(opcion => metodosPago.includes(opcion.valor)).map(opcion => (
                    <Pressable
                      key={opcion.valor}
                      accessibilityRole="radio"
                      accessibilityLabel={`Seleccionar método de pago ${opcion.etiqueta}`}
                      accessibilityState={{ selected: metodoPago === opcion.valor, disabled: guardando }}
                      disabled={guardando}
                      onPress={() => onCambiarMetodoPago(opcion.valor)}
                      style={[styles.metodoPagoEdicionOpcion, metodoPago === opcion.valor && styles.metodoPagoEdicionOpcionActiva]}
                    >
                      <Icono nombre={opcion.valor === 'mercadopago' ? 'smartphone' : opcion.valor === 'transferencia' ? 'repeat' : 'dollar-sign'} tamano={16} color={metodoPago === opcion.valor ? colors.primaryDark : colors.textMuted} />
                      <Text style={[styles.metodoPagoEdicionTexto, metodoPago === opcion.valor && styles.metodoPagoEdicionTextoActivo]}>{opcion.etiqueta}</Text>
                      {metodoPago === opcion.valor ? <Icono nombre="check-circle" tamano={16} color={colors.primaryDark} /> : null}
                    </Pressable>
                  ))}
                  {metodosPago.filter(metodo => ['efectivo', 'transferencia', 'mercadopago'].includes(metodo)).length === 0 ? (
                    <Text style={styles.modalEdicionSubtitulo}>
                      El conductor no informó métodos de pago disponibles. No se puede modificar el medio de pago en este momento.
                    </Text>
                  ) : null}
                </View>
              </>
            ) : (
              <View style={styles.cargandoEdicion}>
                <ActivityIndicator color={colors.primary} />
                <Text style={styles.modalEdicionSubtitulo}>Cargando los datos y los asientos disponibles…</Text>
              </View>
            )}
            {error ? <Text style={styles.errorEdicion}>{error}</Text> : null}
          </ScrollView>
          <View style={styles.modalEdicionPie}>
            <View style={styles.modalEdicionTotalPie}>
              <Text style={styles.modalEdicionTotalEtiqueta}>Nuevo total · {asientos.length} {asientos.length === 1 ? 'asiento' : 'asientos'}</Text>
              <Text style={styles.modalEdicionTotalMonto}>
                {viaje ? formatearPrecio(
                  calcularTotalAsientos(asientos.length, viaje.precio_por_asiento),
                  viaje.moneda_codigo || 'ARS',
                  viaje.moneda_decimales ?? 2,
                ) : '—'}
              </Text>
            </View>
            <BotonAccion
              label={guardando ? 'Guardando cambios…' : 'Guardar cambios'}
              leadingIcon={guardando ? <ActivityIndicator color="#FFFFFF" /> : <Icono nombre="check-circle" tamano={17} color="#FFFFFF" />}
              disabled={!puedeGuardar}
              onPress={onGuardar}
              style={[styles.botonGuardarEdicion, !puedeGuardar && styles.deshabilitado]}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cerrar sin guardar los cambios"
              accessibilityState={{ disabled: guardando }}
              disabled={guardando}
              onPress={onCerrar}
              style={styles.botonCancelarEdicion}
            >
              <Text style={styles.botonCancelarEdicionTexto}>Cerrar sin guardar</Text>
            </Pressable>
          </View>
        </HojaInferior>
      </View>
    </Modal>
  );
}
