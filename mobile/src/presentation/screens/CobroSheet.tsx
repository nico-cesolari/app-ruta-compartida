// Archivo: mobile/src/presentation/screens/CobroSheet.tsx
/** Presenta las opciones y el estado del cobro de un viaje. */
import React, { useCallback, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { ResultadoQrCobro, ResultadoQrPago } from '../../data/datasources/ViajesApi';
import { colors, fontSize, radius, shadow, spacing } from '../../core/theme/theme';
import { formatearPrecio } from '../../core/utils/formato';
import { Icono } from '../components/Icono';
import { QrRevealScan } from '../components/QrRevealScan';
import { IconoQrBanco } from '../components/IconoQrBanco';
import { HojaInferior } from '../components/HojaInferior';
import { BotonAccion } from '../components/BotonAccion';

export interface PasajeroCobroItem { id: string; nombre: string; }
export type EstadoPagoCobro = 'pendiente' | 'pagando' | 'pagado' | 'reintegrado';
export type ModoSeleccionCobro = 'uno' | 'todos' | 'elegir';

interface Props {
  visible: boolean;
  qr: ResultadoQrCobro | null;
  pasajeros: PasajeroCobroItem[];
  estadosPago: Record<string, EstadoPagoCobro>;
  compartiendoPasajeros: Record<string, boolean>;
  seleccionPasajeros: string[];
  modoSeleccion: ModoSeleccionCobro;
  precioPorAsiento: number;
  reducirMovimiento: boolean;
  onClose: () => void;
  onSeleccionarUnoPorUno: () => void;
  onSeleccionarTodos: () => void;
  onAumentarSeleccion: () => void;
  onAlternarPasajero: (pasajero: PasajeroCobroItem) => void;
  onCompartirLink: () => void;
  onCompartirPasajero: (pasajero: PasajeroCobroItem) => void;
  onConfirmarPago: (pasajeroId: string) => void;
  onAbrirLink: () => void;
  qrPorPasajero: Record<string, ResultadoQrPago>;
  pasajeroQrActivoId: string | null;
  generandoQrPasajeros: Record<string, boolean>;
  onGenerarQrPasajero: (pasajeroId: string) => void;
  onMostrarQrPasajero: (pasajeroId: string) => void;
}


export function CobroSheet({
  visible, qr, pasajeros, estadosPago, compartiendoPasajeros, seleccionPasajeros, modoSeleccion, precioPorAsiento,
  reducirMovimiento, onClose, onSeleccionarUnoPorUno, onSeleccionarTodos, onAumentarSeleccion,
  onAlternarPasajero, onCompartirLink, onCompartirPasajero, onConfirmarPago, onAbrirLink,
  qrPorPasajero, pasajeroQrActivoId, generandoQrPasajeros,
  onGenerarQrPasajero, onMostrarQrPasajero,
}: Props) {
  const { height: altoVentana } = useWindowDimensions();
  const [hojaLista, setHojaLista] = useState(false);
  const qrPasajeroActivo = pasajeroQrActivoId ? qrPorPasajero[pasajeroQrActivoId] : null;
  const matrizActiva = qrPasajeroActivo?.qr_matriz ?? qr?.qr_matriz;
  const pendientes = pasajeros.filter(p => estadosPago[p.id] !== 'pagado');
  const seleccionados = pasajeros.filter(p => seleccionPasajeros.includes(p.id) && estadosPago[p.id] === 'pendiente');

  const marcarHojaLista = useCallback(() => setHojaLista(true), []);
  const cerrar = useCallback(() => {
    setHojaLista(false);
    onClose();
  }, [onClose]);

  return (
    <Modal visible={visible} transparent animationType="none" statusBarTranslucent onRequestClose={cerrar}>
      <View style={estilos.overlay}>
        <Pressable accessibilityRole="button" accessibilityLabel="Cerrar cobro" onPress={cerrar} style={StyleSheet.absoluteFill} />
        <HojaInferior
          visible={visible}
          onCerrar={cerrar}
          onEntradaCompleta={marcarHojaLista}
          reducirMovimiento={reducirMovimiento}
          style={[estilos.hoja, { maxHeight: altoVentana * 0.92 }]}
        >
          <View style={estilos.cabecera}>
            <View style={estilos.cabeceraTexto}>
              <Text style={estilos.titulo}>Cobro del viaje</Text>
              <Text style={estilos.subtitulo}>
                {qr?.tipo_cobro === 'mercadopago_qr_dinamico'
                  ? 'Generá un QR único para cada pasajero y asiento'
                  : 'Mostrá el QR o compartí el alias para transferir'}
              </Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Cerrar cobro" onPress={cerrar} style={estilos.cerrar}>
              <Icono nombre="x" tamano={19} color={colors.text} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={estilos.contenido} showsVerticalScrollIndicator={false}>
            <View style={estilos.qrContenedor}>
              {Array.isArray(matrizActiva) && matrizActiva.length > 0
                ? <QrRevealScan matriz={matrizActiva} size={232} jugar={visible && (hojaLista || reducirMovimiento)} reducirMovimiento={reducirMovimiento} />
                : (
                  <View style={estilos.qrVacio}>
                    {qr?.tipo_cobro === 'mercadopago_qr_dinamico'
                      ? <IconoQrBanco size={42} color={colors.primaryDark} />
                      : <Icono nombre="credit-card" tamano={28} color={colors.textMuted} />}
                    <Text style={estilos.qrVacioTexto}>
                      {qr?.tipo_cobro === 'mercadopago_qr_dinamico'
                        ? 'Elegí un pasajero y generá su QR individual para cobrar.'
                        : 'Este conductor recibe transferencias. Usá el alias que aparece abajo.'}
                    </Text>
                  </View>
                )}
              {qr?.link_cobro ? (
                <Text style={estilos.enlace} numberOfLines={2} selectable>{qr.link_cobro}</Text>
              ) : null}
              <Text style={estilos.detalleImporte}>
                {qrPasajeroActivo
                  ? 'QR individual · Asiento ' + qrPasajeroActivo.asiento_numero
                  : 'Cada pasajero abona'}
              </Text>
              <Text style={estilos.importe}>
                {formatearPrecio(
                  qrPasajeroActivo?.importe ?? precioPorAsiento,
                  qrPasajeroActivo?.moneda_codigo ?? qr?.moneda_codigo ?? 'ARS',
                  qrPasajeroActivo?.moneda_decimales ?? qr?.moneda_decimales ?? 2,
                )}
              </Text>
              <Text style={estilos.detalleImporte}>
                Importe individual por pasajero · {seleccionados.length} seleccionados para enviar
              </Text>
              <Text style={estilos.nota}>
                {qrPasajeroActivo?.estado === 'requiere_revision' || qrPasajeroActivo?.estado === 'pago_duplicado'
                  ? 'El proveedor requiere revisar esta operación. No vuelvas a cobrar hasta resolverla.'
                  : qrPasajeroActivo?.nota || qr?.nota || 'Verificá el ingreso antes de marcar un pago como confirmado.'}
              </Text>
            </View>
            {qr?.alias_cobro ? (
              <View style={estilos.transferencia}>
                <View style={estilos.transferenciaCabecera}>
                  <Icono nombre="dollar-sign" tamano={19} color={colors.primaryDark} />
                  <Text style={estilos.transferenciaTitulo}>¿No podés escanear el QR?</Text>
                </View>
                <Text style={estilos.transferenciaDetalle}>Podés transferir desde tu banco o billetera usando estos datos.</Text>
                <Text style={estilos.transferenciaEtiqueta}>ALIAS / CBU / CVU DEL CONDUCTOR</Text>
                <Text selectable accessibilityLabel="Alias o clave de transferencia del conductor" style={estilos.alias}>{qr.alias_cobro}</Text>
                <Text style={estilos.transferenciaAyuda}>Podés mantener presionado el alias para copiarlo o compartirlo con el botón de abajo. Antes de transferir, confirmá que el destinatario que muestra tu banco coincida con el conductor.</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Compartir alias y datos de transferencia"
                  accessibilityHint="Abre las opciones del dispositivo para compartir o copiar el alias y el importe."
                  onPress={onCompartirLink}
                  style={({ pressed }) => [estilos.transferenciaAccion, pressed && estilos.accionPresionada]}
                >
                  <Icono nombre="share-2" tamano={17} color={colors.onPrimary} />
                  <Text style={estilos.transferenciaAccionTexto}>Compartir alias y datos</Text>
                </Pressable>
              </View>
            ) : null}

            <View style={estilos.filtros} accessibilityRole="radiogroup" accessibilityLabel="Modo de selección de pasajeros">
              {([
                { id: 'uno', texto: 'Uno por uno', accion: onSeleccionarUnoPorUno },
                { id: 'todos', texto: 'Todos', accion: onSeleccionarTodos },
                { id: 'elegir', texto: 'Elegir', accion: onAumentarSeleccion },
              ] as const).map(opcion => (
                <Pressable key={opcion.id} accessibilityRole="radio" accessibilityLabel={`Seleccionar modo de cobro: ${opcion.texto}`} accessibilityState={{ selected: modoSeleccion === opcion.id }} onPress={opcion.accion} style={[estilos.filtro, modoSeleccion === opcion.id && estilos.filtroActivo]}>
                  <Text style={[estilos.filtroTexto, modoSeleccion === opcion.id && estilos.filtroTextoActivo]}>{opcion.texto}</Text>
                </Pressable>
              ))}
            </View>

            <View style={estilos.lista}>
              <View style={estilos.listaTituloFila}>
                <Text style={estilos.listaTitulo}>Pasajeros</Text>
                <Text style={estilos.listaContador}>{pendientes.length} pendientes</Text>
              </View>
              {pasajeros.map(pasajero => {
                const estado = estadosPago[pasajero.id] ?? 'pendiente';
                const pagoQr = qrPorPasajero[pasajero.id];
                const qrTerminal = pagoQr?.estado === 'requiere_revision'
                  || pagoQr?.estado === 'pago_duplicado';
                const qrVencido = pagoQr?.estado === 'vencido'
                  || pagoQr?.estado === 'cancelado'
                  || pagoQr?.estado === 'reintegrado'
                  || estado === 'reintegrado';
                const seleccionado = seleccionPasajeros.includes(pasajero.id) && estado !== 'pagado';
                const bloqueado = estado !== 'pendiente';
                const estadoTexto = estado === 'pagado'
                  ? 'Pago confirmado'
                  : estado === 'reintegrado'
                    ? 'Pago reintegrado · podés generar un nuevo QR'
                  : qrTerminal
                    ? 'Pago en revisión'
                    : pagoQr?.estado === 'pendiente'
                      ? 'QR individual listo'
                      : qrVencido
                        ? 'QR vencido · generar uno nuevo'
                        : estado === 'pagando'
                          ? 'Datos de cobro enviados · sin confirmar'
                          : seleccionado ? 'Seleccionado para cobrar' : 'Tocá para seleccionar';
                return (
                  <View key={pasajero.id} style={estilos.filaPasajero}>
                    <Pressable accessibilityRole="button" accessibilityLabel={pasajero.nombre + ', ' + estadoTexto} accessibilityState={{ selected: seleccionado, disabled: bloqueado }} disabled={bloqueado} onPress={() => onAlternarPasajero(pasajero)} style={[estilos.pasajero, seleccionado && estilos.pasajeroActivo, estado === 'pagado' && estilos.pasajeroPagado]}>
                      <View style={[estilos.avatar, seleccionado && estilos.avatarActivo]}>
                        <Text style={estilos.avatarTexto}>{pasajero.nombre.split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]?.toLocaleUpperCase('es-AR')).join('') || '?'}</Text>
                      </View>
                      <View style={estilos.pasajeroTexto}>
                        <Text style={estilos.nombre} numberOfLines={1}>{pasajero.nombre}</Text>
                        <Text style={estilos.estado} numberOfLines={1}>{estadoTexto}</Text>
                        {estado === 'pagado' && pagoQr?.comprobante_id ? (
                          <Text selectable style={estilos.comprobanteId}>Comprobante · {pagoQr.comprobante_id}</Text>
                        ) : null}
                        <Text style={estilos.importeFila}>{formatearPrecio(precioPorAsiento, qr?.moneda_codigo ?? 'ARS', qr?.moneda_decimales ?? 2)} por pasajero</Text>
                      </View>
                      {seleccionado || estado === 'pagado'
                        ? <Icono nombre="check-circle" tamano={19} color={estado === 'pagado' ? colors.success : colors.primaryAction} />
                        : null}
                    </Pressable>
                    {estado === 'pagado' ? (
                      <View style={estilos.pagadoChip}><Text style={estilos.pagadoTexto}>Pagó</Text></View>
                    ) : qr?.tipo_cobro === 'mercadopago_qr_dinamico' ? (
                      <BotonAccion
                        label={qrTerminal ? 'Revisar' : pagoQr?.estado === 'pendiente' ? 'Mostrar QR' : qrVencido ? 'Nuevo QR' : 'Generar QR'}
                        accessibilityLabel={(pagoQr?.estado === 'pendiente' ? 'Mostrar QR de ' : 'Generar QR para ') + pasajero.nombre}
                        variante={pagoQr?.estado === 'pendiente' ? 'contorno' : 'principal'}
                        cargando={Boolean(generandoQrPasajeros[pasajero.id])}
                        disabled={Boolean(qrTerminal) || Boolean(generandoQrPasajeros[pasajero.id])}
                        onPress={() => {
                          if (pagoQr?.estado === 'pendiente') onMostrarQrPasajero(pasajero.id);
                          else if (!qrTerminal) onGenerarQrPasajero(pasajero.id);
                        }}
                        leadingIcon={
                          <IconoQrBanco
                            size={17}
                            color={pagoQr?.estado === 'pendiente' ? colors.primaryDark : colors.onPrimary}
                          />
                        }
                        style={estilos.accionPasajero}
                        labelStyle={pagoQr?.estado === 'pendiente' ? estilos.accionReenviarTexto : estilos.accionTexto}
                      />
                    ) : estado === 'pendiente' || estado === 'reintegrado' ? (
                      <BotonAccion
                        label={estado === 'reintegrado' ? 'Reenviar cobro' : 'Enviar'}
                        accessibilityLabel={'Compartir cobro a ' + pasajero.nombre}
                        variante="principal"
                        disabled={!seleccionado && estado !== 'reintegrado'}
                        cargando={Boolean(compartiendoPasajeros[pasajero.id])}
                        onPress={() => onCompartirPasajero(pasajero)}
                        leadingIcon={<Icono nombre="send" tamano={15} color={colors.onPrimary} />}
                        style={estilos.accionPasajero}
                        labelStyle={estilos.accionTexto}
                      />
                    ) : estado === 'pagando' ? (
                      <View style={estilos.accionesPago}>
                        <BotonAccion
                          label="Reenviar"
                          accessibilityLabel={'Reenviar enlace de cobro a ' + pasajero.nombre}
                          variante="contorno"
                          compacto
                          cargando={Boolean(compartiendoPasajeros[pasajero.id])}
                          onPress={() => onCompartirPasajero(pasajero)}
                          leadingIcon={<Icono nombre="send" tamano={13} color={colors.primaryDark} />}
                          style={estilos.accionPagoCompacta}
                          labelStyle={estilos.accionReenviarTexto}
                        />
                        <BotonAccion
                          label="Confirmar"
                          accessibilityLabel={'Confirmar pago recibido de ' + pasajero.nombre}
                          variante="secundario"
                          compacto
                          onPress={() => onConfirmarPago(pasajero.id)}
                          style={[estilos.accionPagoCompacta, estilos.confirmar]}
                          labelStyle={estilos.confirmarTexto}
                        />
                      </View>
                    ) : <View style={estilos.pagadoChip}><Text style={estilos.pagadoTexto}>Pagó</Text></View>}
                  </View>
                );
              })}
              {!pasajeros.length ? <Text style={estilos.sinPasajeros}>Cuando haya reservas aceptadas, los pasajeros van a aparecer acá.</Text> : null}
            </View>

            <View style={estilos.acciones}>
              {!qr?.alias_cobro ? (
                <BotonAccion
                  label="Compartir datos"
                  accessibilityLabel="Compartir link y alias de cobro"
                  variante="principal"
                  disabled={!qr || qr.tipo_cobro === 'mercadopago_qr_dinamico' || (!qr.link_cobro && !qr.alias_cobro)}
                  onPress={onCompartirLink}
                  leadingIcon={<Icono nombre="share-2" tamano={17} color={colors.onPrimary} />}
                  style={estilos.botonPrincipal}
                  labelStyle={estilos.botonPrincipalTexto}
                />
              ) : null}
              <BotonAccion
                label="Abrir Mercado Pago"
                accessibilityLabel="Abrir link de Mercado Pago"
                variante="secundario"
                disabled={!qr?.link_cobro}
                onPress={onAbrirLink}
                leadingIcon={<Icono nombre="external-link" tamano={17} color={colors.primaryDark} />}
                style={estilos.botonSecundario}
                labelStyle={estilos.botonSecundarioTexto}
              />
            </View>
          </ScrollView>
        </HojaInferior>
      </View>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlay },
  hoja: { backgroundColor: colors.background, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: spacing.md, paddingTop: spacing.sm, paddingBottom: spacing.lg, gap: spacing.sm, ...shadow.raised },
  cabecera: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  cabeceraTexto: { flex: 1, gap: 4 },
  titulo: { fontSize: fontSize.lg, fontWeight: '700', color: colors.ink },
  subtitulo: { fontSize: fontSize.sm, fontWeight: '400', color: colors.textMuted },
  cerrar: { width: 44, height: 44, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  contenido: { gap: spacing.md, paddingBottom: spacing.md },
  qrContenedor: { alignItems: 'center', gap: spacing.xs, padding: spacing.sm, borderRadius: radius.lg, backgroundColor: colors.surface },
  qrVacio: { width: 232, height: 232, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, borderRadius: radius.md, backgroundColor: colors.background, padding: spacing.md },
  qrVacioTexto: { color: colors.textMuted, fontSize: 13, lineHeight: 19, textAlign: 'center' },
  transferencia: { gap: spacing.xs, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primarySoftBorder },
  transferenciaCabecera: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  transferenciaTitulo: { color: colors.ink, fontSize: fontSize.md, fontWeight: '700' },
  transferenciaDetalle: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  transferenciaEtiqueta: { color: colors.textMuted, fontSize: 10, fontWeight: '800', letterSpacing: .5, marginTop: spacing.xs },
  alias: { color: colors.primaryDark, fontSize: 19, lineHeight: 25, fontWeight: '800', letterSpacing: .2 },
  transferenciaAyuda: { color: colors.textMuted, fontSize: 11, lineHeight: 17 },
  transferenciaAccion: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, marginTop: spacing.xs, borderRadius: radius.md, backgroundColor: colors.primaryAction },
  transferenciaAccionTexto: { color: colors.onPrimary, fontSize: 13, fontWeight: '700' },
  accionPresionada: { opacity: 0.78 },
  enlace: { maxWidth: '100%', color: colors.textMuted, fontSize: 12, fontWeight: '400', textAlign: 'center' },
  importe: { marginTop: spacing.xs, color: colors.ink, fontSize: fontSize.xl, fontWeight: '700' },
  detalleImporte: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '400', textAlign: 'center' },
  importeFila: { color: colors.primaryDark, fontSize: 12, fontWeight: '700', marginTop: 2 },
  nota: { color: colors.textMuted, fontSize: 12, fontWeight: '400', textAlign: 'center', lineHeight: 18 },
  filtros: { flexDirection: 'row', gap: spacing.xs, padding: spacing.xs, borderRadius: radius.md, backgroundColor: colors.primarySoft },
  filtro: { flex: 1, minHeight: 46, justifyContent: 'center', alignItems: 'center', borderRadius: radius.sm, paddingHorizontal: spacing.xs, borderWidth: 1, borderColor: 'transparent' },
  filtroActivo: { backgroundColor: colors.surface, borderColor: colors.primarySoftBorder, ...shadow.card },
  filtroTexto: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  filtroTextoActivo: { color: colors.primaryDark, fontWeight: '700' },
  lista: { gap: spacing.xs },
  listaTituloFila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xs },
  listaTitulo: { color: colors.ink, fontSize: fontSize.md, fontWeight: '700' },
  listaContador: { color: colors.textMuted, fontSize: 12, fontWeight: '400' },
  filaPasajero: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.xs },
  pasajero: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderRadius: radius.md, paddingVertical: spacing.xs, paddingHorizontal: spacing.sm },
  pasajeroActivo: { backgroundColor: colors.primarySoft },
  pasajeroPagado: { opacity: 0.7 },
  avatar: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  avatarActivo: { backgroundColor: colors.primaryTint },
  avatarTexto: { color: colors.primaryDark, fontSize: 12, fontWeight: '700' },
  pasajeroTexto: { flex: 1, minWidth: 0, gap: 2 },
  nombre: { color: colors.ink, fontSize: 14, fontWeight: '600' },
  estado: { color: colors.textMuted, fontSize: 12, fontWeight: '400' },
  comprobanteId: { color: colors.textMuted, fontSize: 10, fontWeight: '500', marginTop: 2 },
  accionPasajero: { minWidth: 78, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, borderRadius: radius.md, paddingHorizontal: spacing.sm, backgroundColor: colors.primaryAction },
  accionDesactivada: { opacity: 0.48 },
  accionTexto: { color: colors.onPrimary, fontSize: 13, fontWeight: '600' },
  accionTextoDesactivada: { color: colors.textMuted },
  accionesPago: { width: 106, gap: 6 },
  accionPagoCompacta: { width: '100%', minWidth: 0, minHeight: 36, paddingHorizontal: spacing.xs },
  accionReenviarTexto: { color: colors.primaryDark, fontSize: 12, fontWeight: '600' },
  confirmar: { backgroundColor: colors.successBg },
  confirmarTexto: { color: colors.success, fontSize: 13, fontWeight: '700' },
  pagadoChip: { minWidth: 52, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, backgroundColor: colors.successBg },
  pagadoTexto: { color: colors.success, fontSize: 12, fontWeight: '600' },
  sinPasajeros: { paddingVertical: spacing.md, color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '400', textAlign: 'center' },
  acciones: { gap: spacing.sm, paddingTop: spacing.xs },
  botonPrincipal: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, borderRadius: radius.md, padding: spacing.md, backgroundColor: colors.primaryAction },
  botonPrincipalTexto: { color: colors.onPrimary, fontSize: 14, fontWeight: '700' },
  botonSecundario: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, borderRadius: radius.md, padding: spacing.md, backgroundColor: colors.primarySoft },
  botonSecundarioTexto: { color: colors.primaryDark, fontSize: 14, fontWeight: '600' },
});
