// Archivo: mobile/src/presentation/components/PanelCobrosCentroOperaciones.tsx
import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { colors } from '../../core/theme/design-system';
import { formatearPrecio, formatearFechaHoraRuta } from '../../core/utils/formato';
import type { ConfirmacionCobroViajeDto, ViajeDto } from '../../data/datasources/ViajesApi';
import type { SolicitudDto } from '../../modules/reservas';
import { styles } from './CentroOperacionesViaje.styles';
import { BotonAccion } from './BotonAccion';
import { Icono } from './Icono';
import {
  metodoPagoLegible,
  nombresSolicitud,
  textoEstadoPagoQr,
  type EtapaOperativaViaje,
  type PagoQrAsientoOperativo,
  type ResumenCobroPorMoneda,
} from '../utils/CentroOperacionesViaje.utils';

interface Props {
  visible: boolean;
  viaje: ViajeDto;
  etapa: EtapaOperativaViaje;
  onAbrirSeguimiento: (viajeId: string) => void;
  cobrosCargados: boolean;
  cobrosConfirmados: ConfirmacionCobroViajeDto[];
  cobrosEnOtrasMonedas: ResumenCobroPorMoneda[];
  monedaViaje: string;
  cobrosPorSolicitud: Map<string, ConfirmacionCobroViajeDto[]>;
  pagosQrPorAsiento: Map<string, PagoQrAsientoOperativo>;
  pagosQrCargados: boolean;
  solicitudesAceptadas: SolicitudDto[];
  resumen: { pasajerosConfirmados: number };
  totalCobrado: number;
  totalComprometido: number;
  totalPendiente: number;
  cargandoCobros: boolean;
  errorCobros: string | null;
  onReintentar: () => void;
}

/** Concilia importes y estados de pago por moneda y por asiento. */
export function PanelCobrosCentroOperaciones({
  visible, viaje, etapa, onAbrirSeguimiento, cobrosCargados, cobrosConfirmados,
  cobrosEnOtrasMonedas, monedaViaje, cobrosPorSolicitud, pagosQrPorAsiento,
  pagosQrCargados, solicitudesAceptadas, resumen, totalCobrado,
  totalComprometido, totalPendiente, cargandoCobros, errorCobros, onReintentar,
}: Props) {
  return (
    <>
          {visible ? (
            <View style={styles.seccion}>
              <Text style={styles.seccionTitulo}>Conciliación de cobros</Text>
              <Text style={styles.seccionAyuda}>
                Las transferencias y el efectivo se registran manualmente cuando verificás el ingreso. Los QR dinámicos conectados a Mercado Pago se concilian con el proveedor antes de marcarse como acreditados; un link o QR estático no confirma un pago por sí solo.
              </Text>
              {cobrosCargados ? (
                <View style={styles.resumenGrid}>
                  <View style={styles.resumenItem}>
                    <Text style={styles.resumenEtiqueta}>Acordado</Text>
                    <Text style={styles.datoValor}>
                      {formatearPrecio(totalComprometido, viaje.moneda_codigo ?? 'ARS', viaje.moneda_decimales ?? 2)}
                    </Text>
                  </View>
                  <View style={styles.resumenItem}>
                    <Text style={styles.resumenEtiqueta}>Confirmado</Text>
                    <Text style={[styles.datoValor, { color: colors.success }]}>
                      {formatearPrecio(totalCobrado, viaje.moneda_codigo ?? 'ARS', viaje.moneda_decimales ?? 2)}
                    </Text>
                  </View>
                  <View style={styles.resumenItem}>
                    <Text style={styles.resumenEtiqueta}>Pendiente</Text>
                    <Text style={[styles.datoValor, { color: totalPendiente > 0 ? colors.warning : colors.success }]}>
                      {formatearPrecio(totalPendiente, viaje.moneda_codigo ?? 'ARS', viaje.moneda_decimales ?? 2)}
                    </Text>
                  </View>
                </View>
              ) : null}
              {cobrosEnOtrasMonedas.length > 0 ? (
                <View
                  accessible
                  accessibilityRole="text"
                  accessibilityLabel={[
                    'Hay cobros acreditados en monedas distintas a ' + monedaViaje + '.',
                    ...cobrosEnOtrasMonedas.map(grupo =>
                      formatearPrecio(grupo.total, grupo.moneda_codigo, grupo.moneda_decimales)
                        + ', ' + grupo.cantidad + (grupo.cantidad === 1 ? ' asiento' : ' asientos'),
                    ),
                    'Estos importes no se convierten ni se descuentan del saldo del viaje.',
                  ].join(' ')}
                  style={styles.aviso}
                >
                  <Text style={styles.avisoTexto}>
                    Hay cobros acreditados en otras monedas. Se muestran por separado y no se convierten ni se descuentan del saldo en {monedaViaje}.
                  </Text>
                  {cobrosEnOtrasMonedas.map(grupo => (
                    <Text key={grupo.moneda_codigo} style={styles.avisoTexto}>
                      {grupo.moneda_codigo}: {formatearPrecio(
                        grupo.total,
                        grupo.moneda_codigo,
                        grupo.moneda_decimales,
                      )} · {grupo.cantidad} {grupo.cantidad === 1 ? 'asiento' : 'asientos'}
                    </Text>
                  ))}
                </View>
              ) : null}
              <View style={styles.datoFila}>
                <Text style={styles.datoEtiqueta}>Asientos con cobro confirmado</Text>
                <Text style={styles.datoValor}>
                  {cobrosCargados ? `${cobrosConfirmados.length} de ${resumen.pasajerosConfirmados}` : 'Sin consultar'}
                </Text>
              </View>
              {cargandoCobros ? (
                <View
                  accessible
                  accessibilityRole="progressbar"
                  accessibilityLabel="Consultando confirmaciones de cobro"
                  accessibilityState={{ busy: true }}
                  accessibilityLiveRegion="polite"
                  style={styles.carga}
                >
                  <ActivityIndicator color={colors.primaryAction} />
                  <Text style={styles.cargaTexto} importantForAccessibility="no">Consultando confirmaciones de cobro…</Text>
                </View>
              ) : null}
              {errorCobros ? (
                <View style={styles.avisoError}>
                  <Text style={styles.avisoErrorTexto}>{errorCobros}</Text>
                  <BotonAccion
                    label="Reintentar consulta"
                    variante="texto"
                    onPress={() => { void onReintentar(); }}
                    style={styles.avisoAccion}
                    labelStyle={styles.avisoAccionTexto}
                  />
                </View>
              ) : null}
              {solicitudesAceptadas.length ? solicitudesAceptadas.map(solicitud => {
                const pagosSolicitud = cobrosPorSolicitud.get(solicitud.id) ?? [];
                const cantidadPlazas = Math.max(0, Math.floor(Number(solicitud.cantidad_asientos) || 0));
                const nombres = nombresSolicitud(solicitud);
                return (
                  <View key={solicitud.id} style={styles.fila}>
                    <Text style={styles.filaTitulo}>{solicitud.pasajero_nombre || nombres[0]}</Text>
                    <View style={styles.datoFila}>
                      <Text style={styles.datoEtiqueta}>Método informado</Text>
                      <Text style={styles.datoValor}>{metodoPagoLegible(solicitud.metodo_pago)}</Text>
                    </View>
                    <View style={styles.datoFila}>
                      <Text style={styles.datoEtiqueta}>Importe acordado</Text>
                      <Text style={styles.datoValor}>
                        {formatearPrecio(
                          Math.max(0, Number(solicitud.cantidad_asientos) || 0)
                            * Math.max(0, Number(solicitud.precio_por_asiento ?? viaje.precio_por_asiento) || 0),
                          viaje.moneda_codigo ?? 'ARS',
                          viaje.moneda_decimales ?? 2,
                        )}
                      </Text>
                    </View>
                    {Array.from({ length: cantidadPlazas }, (_, indice) => {
                      const numeroAsiento = indice + 1;
                      const pago = pagosSolicitud.find(item => item.asiento_numero === numeroAsiento);
                      const pagoQr = pagosQrPorAsiento.get(`${solicitud.id}:${numeroAsiento}`);
                      const persona = solicitud.pasajeros?.[indice];
                      const nombre = persona?.nombre_completo?.trim()
                        || [persona?.nombre, persona?.apellido].filter(Boolean).join(' ').trim()
                        || nombres[indice]
                        || (indice === 0 ? solicitud.pasajero_nombre || 'Pasajero' : `Acompañante ${numeroAsiento}`);
                      const confirmadoEn = pago ? new Date(pago.confirmado_en) : null;
                      const fechaConfirmacion = confirmadoEn && Number.isFinite(confirmadoEn.getTime())
                        ? formatearFechaHoraRuta(confirmadoEn)
                        : 'Fecha no disponible';
                      return (
                        <View key={solicitud.id + ':cobro:' + numeroAsiento} style={styles.datoFila}>
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={styles.filaDetalle}>Asiento {numeroAsiento} · {nombre}</Text>
                            <Text style={styles.filaDetalle}>
                              {pago?.estado_pago === 'reintegrado'
                                ? `Reintegrado · ${fechaConfirmacion}`
                                : pago?.estado_pago === 'pagado'
                                  ? `Acreditado · ${fechaConfirmacion}`
                                  : pago?.estado_pago === 'pendiente'
                                    ? `Pendiente de confirmación · ${fechaConfirmacion}`
                                    : pago
                                      ? 'Registro sin confirmar'
                                      : pagoQr
                                        ? textoEstadoPagoQr(pagoQr)
                                        : cobrosCargados && pagosQrCargados
                                          ? 'Pendiente de confirmación'
                                          : 'Estado sin consultar'}
                            </Text>
                          </View>
                          <Text style={[styles.datoValor, pago?.estado_pago === 'pagado' ? { color: colors.success } : { color: colors.textMuted }]}>
                            {pago
                              ? formatearPrecio(pago.importe, pago.moneda_codigo, pago.moneda_decimales)
                              : '—'}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                );
              }) : (
                <View style={styles.vacio}>
                  <Icono nombre="credit-card" tamano={20} color={colors.textMuted} />
                  <Text style={styles.vacioTitulo}>Todavía no hay reservas aceptadas</Text>
                  <Text style={styles.vacioTexto}>Los asientos aparecerán cuando confirmes solicitudes.</Text>
                </View>
              )}
              <BotonAccion
                label="Actualizar conciliación"
                variante="contorno"
                cargando={cargandoCobros}
                disabled={cargandoCobros}
                onPress={() => { void onReintentar(); }}
                leadingIcon={<Icono nombre="refresh-cw" tamano={15} color={colors.primaryDark} />}
                style={styles.pieBoton}
                labelStyle={styles.pieTexto}
              />
              <BotonAccion
                label="Ir al seguimiento para cobrar"
                variante="principal"
                disabled={!solicitudesAceptadas.length || etapa === 'cancelado'}
                onPress={() => onAbrirSeguimiento(viaje.id)}
                leadingIcon={<Icono nombre="grid" tamano={16} color={colors.onPrimary} />}
                style={styles.pieBoton}
                labelStyle={styles.pieTexto}
              />
            </View>
          ) : null}
    </>
  );
}
