// Archivo: mobile/src/presentation/components/reservas/SolicitudReservaModalInicio.tsx
/**
 * Responsabilidad: renderiza el flujo modal de solicitud de reserva en cuatro pasos.
 * Recibe estado y acciones; las reglas y transiciones permanecen en los casos de uso.
 */
import { useRef, type ComponentProps, type ComponentRef } from 'react';
import { ActivityIndicator, Animated, Dimensions, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '../../../core/theme/theme';
import type { Ride } from '../../../modules/viajes';
import { localidadVisible } from '../../../core/utils/localidad';
import { BotonAccion } from '../BotonAccion';
import { HojaInferior } from '../HojaInferior';
import { Icono } from '../Icono';
import { SelectorAsientos } from '../SelectorAsientos';
import { PasoAcompanantesReserva } from './PasoAcompanantesReserva';
import { PasoPasajerosReserva } from './PasoPasajerosReserva';
import { EncabezadoPasoReservaInicio } from './EncabezadoPasoReservaInicio';
import { ResumenFinalSolicitudReserva } from './ResumenFinalSolicitudReserva';
import { AccionesSolicitudReservaInicio } from './AccionesSolicitudReservaInicio';
import { SelectorMotivoViajeReserva } from './SelectorMotivoViajeReserva';
import type { MotivoViajeReserva } from '../../../modules/reservas/domain/SolicitudReserva';
import { styles } from '../../styles/PantallaInicio.styles';

const stylesPasoAsientos = StyleSheet.create({
  encabezado: { minHeight: 0, paddingVertical: spacing.xs, marginBottom: 0 },
  contenido: { paddingTop: 0, paddingBottom: spacing.xs, gap: 0 },
});

type SelectorAsientosProps = ComponentProps<typeof SelectorAsientos>;
type PasoAcompanantesProps = ComponentProps<typeof PasoAcompanantesReserva>;
type PasoPasajerosProps = ComponentProps<typeof PasoPasajerosReserva>;

interface Props {
  viaje: Ride | null;
  enviando: boolean;
  cargandoPlanoAsientos: boolean;
  errorPlanoAsientos: string | null;
  onReintentarPlanoAsientos: () => void;
  paso: number;
  motivoViaje: MotivoViajeReserva | null;
  onCambiarMotivoViaje: (motivo: MotivoViajeReserva) => void;
  detalleMotivoViaje: string;
  onCambiarDetalleMotivoViaje: (detalle: string) => void;
  interfaz: {
    insetsTop: number;
    insetsBottom: number;
    alturaMaxima: number;
    alturaTeclado: number;
    reducirMovimiento: boolean;
    opacidadCierre: Animated.Value;
    desplazamientoCierre: Animated.Value;
  };
  asientos: {
    selector: SelectorAsientosProps;
    seleccionados: string[];
    numeros: Map<string, number>;
    cantidadSeleccionada: number;
    disponibles: number;
  };
  acompanantes: PasoAcompanantesProps | null;
  pasajeros: PasoPasajerosProps | null;
  resumen: {
    pasajeros: PasoPasajerosProps['pasajeros'];
    motivoViaje: MotivoViajeReserva | null;
    viajaConMascota: boolean;
    viajaConBebe: boolean;
    mensajeEstado: string | null;
    errorSeleccionAsientos: string | null;
    pasajerosListosParaEnviar: boolean;
    etiquetaMetodoPago: (metodo: string) => string;
  };
  acciones: {
    cerrar: () => void;
    volver: () => void;
    continuar: () => void;
    reservar: () => void;
    limpiarAsientos: () => void;
  };
}

/** La hoja mantiene el área inferior visible cuando aparece el teclado. */
export function SolicitudReservaModalInicio({
  viaje,
  enviando,
  cargandoPlanoAsientos,
  errorPlanoAsientos,
  onReintentarPlanoAsientos,
  paso,
  motivoViaje,
  onCambiarMotivoViaje,
  detalleMotivoViaje,
  onCambiarDetalleMotivoViaje,
  interfaz,
  asientos,
  acompanantes,
  pasajeros,
  resumen,
  acciones,
}: Props) {
  const visible = viaje !== null;
  const cuerpoReservaRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const enfocarDescripcion = () => cuerpoReservaRef.current?.scrollToEnd({ animated: true });
  const omitirPasoPasajeros = false;
  const alturaContenido = Math.max(
    220,
    Math.min(
      interfaz.alturaMaxima,
      Math.round(
        Dimensions.get('screen').height
          - interfaz.insetsTop
          - (interfaz.alturaTeclado > 0 ? interfaz.alturaTeclado : interfaz.insetsBottom)
          - spacing.md,
      ),
    ),
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={() => { if (!enviando) acciones.cerrar(); }}
    >
      <Animated.View
        style={[
          styles.modalCierreAnimado,
          {
            opacity: interfaz.opacidadCierre,
            transform: [{ translateY: interfaz.desplazamientoCierre }],
          },
        ]}
      >
        <View
          testID="solicitud-reserva-overlay"
          style={[
            styles.modalReservaOverlay,
            {
              paddingTop: Math.max(interfaz.insetsTop, spacing.sm),
              // Al abrir el teclado, la hoja debe conservar el borde superior.
              // Si sigue anclada abajo y su altura se reduce, el formulario cae
              // detrás del teclado y deja fuera de vista los campos que se editan.
              justifyContent: interfaz.alturaTeclado > 0 ? 'flex-start' : 'flex-end',
            },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar solicitud de reserva"
            accessibilityState={{ disabled: enviando, busy: enviando }}
            disabled={enviando}
            onPress={acciones.cerrar}
            style={StyleSheet.absoluteFill}
          />
          <HojaInferior
            visible={visible}
            onCerrar={() => { if (!enviando) acciones.cerrar(); }}
            cerrarAlArrastrar={!enviando}
            reducirMovimiento={interfaz.reducirMovimiento}
            style={[
              styles.modalContenido,
              {
                // La hoja debe ocupar toda el área disponible desde que se abre.
                // Con maxHeight solamente, el ScrollView puede medir su contenido
                // y la hoja queda contraída en el borde inferior.
                height: alturaContenido,
                maxHeight: alturaContenido,
                // El pie de acciones permanece en su lugar. El teclado no desplaza la hoja por encima de él.
                paddingBottom: spacing.md,
              },
            ]}
          >
            <View style={[styles.modalEncabezado, paso === 1 && stylesPasoAsientos.encabezado]}>
              <View style={styles.modalEncabezadoTexto}>
                <Text style={styles.modalTitulo}>Solicitar reserva</Text>
                <Text style={styles.modalDetalleEncabezado}>
                  {localidadVisible(viaje?.origen)} → {localidadVisible(viaje?.destino)}
                </Text>
                {(viaje?.salida || viaje?.vehiculoMarcaModelo || viaje?.tipoVehiculo) ? (
                  <View style={styles.modalMetaFila}>
                    {viaje?.salida ? (
                      <View style={styles.modalMetaDato}>
                        <Icono nombre="calendar" tamano={13} color={colors.textMuted} />
                        <Text style={styles.modalMetaTexto} numberOfLines={1}>{viaje.salida}</Text>
                      </View>
                    ) : null}
                    {(viaje?.vehiculoMarcaModelo || viaje?.tipoVehiculo) ? (
                      <View style={styles.modalMetaDato}>
                        <Icono nombre="truck" tamano={13} color={colors.textMuted} />
                        <Text style={styles.modalMetaTexto} numberOfLines={1}>
                          {viaje.vehiculoMarcaModelo || viaje.tipoVehiculo}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                ) : null}
              </View>
              <BotonAccion
                label=""
                accessibilityLabel="Cerrar solicitud de reserva"
                variante="texto"
                disabled={enviando}
                onPress={acciones.cerrar}
                leadingIcon={<Icono nombre="x" tamano={20} color={colors.textMuted} />}
                style={styles.modalCerrar}
              />
            </View>

            <EncabezadoPasoReservaInicio
              paso={paso}
              asientosSeleccionados={asientos.seleccionados}
              numerosAsientos={asientos.numeros}
              tienePasoAcompanantes={Boolean(viaje?.aceptaMascotas || viaje?.aceptaBebes)}
              omitirPasoPasajeros={omitirPasoPasajeros}
              compacto={paso === 1}
            />

            <ScrollView
              ref={cuerpoReservaRef}
              key={paso}
              nestedScrollEnabled
              style={styles.modalReservaCuerpo}
              contentContainerStyle={[styles.modalReservaCuerpoContenido, paso === 1 && stylesPasoAsientos.contenido]}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="none"
              automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
              showsVerticalScrollIndicator={false}
            >
              {paso === 1 ? (
                cargandoPlanoAsientos ? (
                  <View style={styles.planoAsientosEstado} accessibilityRole="progressbar" accessibilityLabel="Cargando distribución de asientos">
                    <ActivityIndicator color={colors.primary} />
                    <Text style={styles.planoAsientosEstadoTexto}>Cargando la distribución de asientos del vehículo…</Text>
                  </View>
                ) : errorPlanoAsientos ? (
                  <View style={styles.planoAsientosEstado}>
                    <Text style={styles.planoAsientosError} accessibilityRole="alert">{errorPlanoAsientos}</Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Reintentar cargar el plano de asientos"
                      onPress={onReintentarPlanoAsientos}
                      style={({ pressed }) => [styles.planoAsientosReintentar, pressed && { opacity: 0.72 }]}
                    >
                      <Text style={styles.planoAsientosReintentarTexto}>Reintentar</Text>
                    </Pressable>
                  </View>
                ) : <SelectorAsientos {...asientos.selector} mostrarResumenSeleccion={false} compacto />
              ) : null}
              {paso === 2 && acompanantes ? <PasoAcompanantesReserva {...acompanantes} onFocusDescripcion={enfocarDescripcion} /> : null}
              {paso === 3 && pasajeros ? <PasoPasajerosReserva {...pasajeros} /> : null}
              {paso === 3 ? <SelectorMotivoViajeReserva value={motivoViaje} onChange={onCambiarMotivoViaje} detalleOtro={detalleMotivoViaje} onChangeDetalleOtro={onCambiarDetalleMotivoViaje} /> : null}
              {paso === 4 ? (
                <ResumenFinalSolicitudReserva
                  viaje={viaje}
                  pasajeros={resumen.pasajeros}
                  motivoViaje={resumen.motivoViaje}
                  detalleMotivoViaje={detalleMotivoViaje}
                  cantidadSeleccionada={asientos.cantidadSeleccionada}
                  asientosSeleccionados={asientos.seleccionados}
                  numerosAsientos={asientos.numeros}
                  precioPorAsiento={viaje?.precio ?? 0}
                  viajaConMascota={resumen.viajaConMascota}
                  viajaConBebe={resumen.viajaConBebe}
                  etiquetaMetodoPago={resumen.etiquetaMetodoPago}
                />
              ) : null}
              {paso === 3 ? (
                <View
                  testID="acciones-reserva-formulario"
                  style={{ paddingTop: spacing.sm }}
                >
                  <AccionesSolicitudReservaInicio
                    paso={paso}
                    enviando={enviando}
                    cantidadSeleccionada={asientos.cantidadSeleccionada}
                    asientosDisponibles={asientos.disponibles}
                    precioPorAsiento={viaje?.precio ?? 0}
                    monedaCodigo={viaje?.monedaCodigo}
                    monedaDecimales={viaje?.monedaDecimales}
                    error={resumen.errorSeleccionAsientos}
                    pasajerosListosParaEnviar={resumen.pasajerosListosParaEnviar}
                    onVolver={acciones.volver}
                    onContinuar={acciones.continuar}
                    onReservar={acciones.reservar}
                    onLimpiarAsientos={acciones.limpiarAsientos}
                    compacto={false}
                  />
                </View>
              ) : null}
            </ScrollView>

            {paso === 4 ? (
              <View style={styles.resumenPendiente}>
                <Icono nombre="clock" tamano={15} color={colors.textMuted} />
                <Text style={styles.resumenPendienteTexto}>
                  Cada pasajero abona su asiento con el método de pago que eligió. La solicitud queda pendiente hasta que responda el conductor.
                </Text>
              </View>
            ) : null}
            {resumen.mensajeEstado && !resumen.errorSeleccionAsientos && paso === 4 ? (
              <Text style={styles.ayudaEstadoReserva} accessibilityLiveRegion="polite">
                {resumen.mensajeEstado}
              </Text>
            ) : null}

            {paso !== 3 ? (
              <AccionesSolicitudReservaInicio
                paso={paso}
                enviando={enviando}
                cantidadSeleccionada={asientos.cantidadSeleccionada}
                asientosDisponibles={asientos.disponibles}
                precioPorAsiento={viaje?.precio ?? 0}
                monedaCodigo={viaje?.monedaCodigo}
                monedaDecimales={viaje?.monedaDecimales}
                error={resumen.errorSeleccionAsientos}
                pasajerosListosParaEnviar={resumen.pasajerosListosParaEnviar}
                onVolver={acciones.volver}
                onContinuar={acciones.continuar}
                onReservar={acciones.reservar}
                onLimpiarAsientos={acciones.limpiarAsientos}
                compacto={paso === 1}
              />
            ) : null}
          </HojaInferior>
        </View>
      </Animated.View>
    </Modal>
  );
}
