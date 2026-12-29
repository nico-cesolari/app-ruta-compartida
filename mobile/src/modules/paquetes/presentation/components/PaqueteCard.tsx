// Archivo: mobile/src/modules/paquetes/presentation/components/PaqueteCard.tsx
/** Resume una solicitud de paquete y su estado dentro de una tarjeta. */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, shadow, spacing } from '../../../../core/theme/theme';
import { formatearFecha, formatearPrecio } from '../../../../core/utils/formato';
import { resumenViajeVisible } from '../../../../core/utils/localidad';
import type { EstadoPaquete, PackageRequest } from '../../domain/PackageRequest';
import { Etiqueta, type TonoEtiqueta } from '../../../../presentation/components/Etiqueta';
import { BotonAccion } from '../../../../presentation/components/BotonAccion';
import { Icono } from '../../../../presentation/components/Icono';
import { Tarjeta } from '../../../../presentation/components/Tarjeta';

const ESTADOS: Record<EstadoPaquete, { texto: string; tono: TonoEtiqueta }> = {
  pendiente_pago: { texto: 'Seña pendiente', tono: 'aviso' },
  pendiente: { texto: 'Pendiente', tono: 'aviso' },
  aceptado: { texto: 'Aceptado', tono: 'ok' },
  entregado: { texto: 'Entregado', tono: 'ok' },
  cancelado: { texto: 'Cancelado', tono: 'neutro' },
};

interface Props {
  paquete: PackageRequest;
  onCancelar: (id: string) => void;
  cancelando?: boolean;
  onPagarSena?: (id: string) => void;
  onActualizarSena?: (id: string) => void;
  pagandoSena?: boolean;
  verificandoSena?: boolean;
  /** Vista del conductor: bloquea el traslado hasta que la seña esté verificada. */
  modoConductor?: boolean;
  onCambiarEstado?: (id: string, estado: 'aceptado' | 'entregado') => void;
}

export function PaqueteCard({
  paquete,
  onCancelar,
  cancelando = false,
  onPagarSena,
  onActualizarSena,
  pagandoSena = false,
  verificandoSena = false,
  modoConductor = false,
  onCambiarEstado,
}: Props) {
  if (!paquete || typeof paquete !== 'object') return null;
  const estado = ESTADOS[paquete.estado] ?? {
    texto: 'Estado desconocido',
    tono: 'neutro' as TonoEtiqueta,
  };
  const estadoSena = paquete.estadoPagoSena === 'pagada'
    ? 'Abonada'
    : paquete.estadoPagoSena === 'pendiente_verificacion'
      ? 'En verificación'
      : 'Pendiente de abono';
  const metodoSena = paquete.metodoPagoSena === 'mercadopago'
    ? 'Mercado Pago'
    : paquete.metodoPagoSena === 'transferencia' ? 'Transferencia' : 'Efectivo';
  const senaPagada = paquete.estadoPagoSena === 'pagada';
  const puedeCancelar = paquete.estado === 'pendiente' || paquete.estado === 'pendiente_pago';

  return (
    <Tarjeta style={styles.tarjeta}>
      <View style={styles.cabecera}>
        <View style={styles.etiquetas}>
          <Etiqueta texto={estado.texto} tono={estado.tono} />
        </View>
        <Text style={styles.fecha}>{formatearFecha(paquete.creado)}</Text>
      </View>

      <Text style={styles.descripcion}>{paquete.descripcion}</Text>
      <View style={styles.detalleTamano}>
        <Icono nombre="package" tamano={14} color={colors.textMuted} />
        <Text style={styles.detalle}>
          {paquete.tamano} · {paquete.pesoKg} kg
        </Text>
      </View>

      <View style={styles.bloqueDatos}>
        <View style={styles.fila}>
          <View style={styles.filaIcono}>
            <Icono nombre="map-pin" tamano={7} color={colors.primaryDark} />
          </View>
          <View style={styles.filaDatos}>
            <Text style={styles.filaEtiqueta}>VIAJE</Text>
            <Text style={styles.filaTexto} numberOfLines={2}>
              {resumenViajeVisible(paquete.viajeResumen)}
            </Text>
          </View>
        </View>

        <View style={styles.separador} />

        <View style={styles.fila}>
          <View style={styles.filaIcono}>
            <Icono nombre="user" tamano={15} color={colors.primaryDark} />
          </View>
          <View style={styles.filaDatos}>
            <Text style={styles.filaEtiqueta}>DESTINATARIO</Text>
            <Text style={styles.filaTexto} numberOfLines={2}>
              {paquete.destinatario}
            </Text>
            <Text style={styles.filaAyuda} numberOfLines={1}>
              {paquete.telefonoDestinatario}
            </Text>
          </View>
        </View>
      </View>

      <View style={[styles.senaResumen, senaPagada && styles.senaResumenPagada]}>
        <View style={[styles.senaIcono, senaPagada && styles.senaIconoPagada]}>
          <Icono nombre="shield" tamano={18} color={senaPagada ? colors.success : colors.primaryDark} />
        </View>
        <View style={styles.senaDatos}>
          <Text style={styles.senaTitulo}>Seña de seguridad</Text>
          <Text style={styles.senaMonto}>{formatearPrecio(paquete.senaSeguridad, paquete.monedaCodigo, paquete.monedaDecimales)}</Text>
          <Text style={styles.senaMetodo}>Pago con {metodoSena}</Text>
        </View>
        <View style={styles.senaEstado}>
          <View style={[styles.senaPunto, senaPagada && styles.senaPuntoPagado]} />
          <Text style={[styles.senaEstadoTexto, senaPagada && styles.senaEstadoTextoPagado]}>
            {estadoSena}
          </Text>
        </View>
      </View>

      {modoConductor ? (
        <>
          {!senaPagada && paquete.estado !== 'cancelado' ? (
            <View style={styles.bloqueoEntrega}>
              <Icono nombre="lock" tamano={16} color={colors.warning} />
              <Text style={styles.bloqueoEntregaTexto}>
                El traslado se habilita cuando el pago de la seña figure como abonado.
              </Text>
            </View>
          ) : null}
          {paquete.estado === 'pendiente' && senaPagada && onCambiarEstado ? (
            <BotonAccion
              label={pagandoSena ? 'Actualizando envío…' : 'Aceptar envío'}
              onPress={() => onCambiarEstado(paquete.id, 'aceptado')}
              cargando={pagandoSena}
              leadingIcon={<Icono nombre="package" tamano={17} color={colors.onPrimary} />}
              style={styles.botonAccion}
            />
          ) : null}
          {paquete.estado === 'aceptado' && senaPagada && onCambiarEstado ? (
            <BotonAccion
              label={pagandoSena ? 'Actualizando envío…' : 'Marcar como entregado'}
              onPress={() => onCambiarEstado(paquete.id, 'entregado')}
              cargando={pagandoSena}
              leadingIcon={<Icono nombre="check-circle" tamano={17} color={colors.onPrimary} />}
              style={styles.botonAccion}
            />
          ) : null}
        </>
      ) : (
        <>
          {!senaPagada && paquete.estado !== 'cancelado' ? (
            <View style={styles.accionesSena}>
              {onPagarSena ? (
                <BotonAccion
                  label={pagandoSena ? 'Abriendo checkout…' : 'Pagar seña con Mercado Pago'}
                  onPress={() => onPagarSena(paquete.id)}
                  cargando={pagandoSena}
                  leadingIcon={<Icono nombre="credit-card" tamano={17} color={colors.onPrimary} />}
                  style={styles.botonAccion}
                />
              ) : null}
              {onActualizarSena ? (
                <BotonAccion
                  label={verificandoSena ? 'Verificando seña…' : 'Verificar seña'}
                  onPress={() => onActualizarSena(paquete.id)}
                  cargando={verificandoSena}
                  variante="contorno"
                  leadingIcon={<Icono nombre="check-circle" tamano={17} color={colors.primaryDark} />}
                  style={styles.botonAccionSecundario}
                />
              ) : null}
            </View>
          ) : null}
          {puedeCancelar ? (
            <BotonAccion
              label={cancelando ? 'Cancelando envío…' : 'Cancelar envío'}
              onPress={() => onCancelar(paquete.id)}
              cargando={cancelando}
              variante="texto"
              style={styles.botonCancelar}
              labelStyle={styles.botonCancelarTexto}
            />
          ) : null}
        </>
      )}
    </Tarjeta>
  );
}

const styles = StyleSheet.create({
  tarjeta: {
    marginBottom: spacing.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  cabecera: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  etiquetas: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs },
  fecha: { fontSize: fontSize.xs, color: colors.textMuted },
  descripcion: { fontSize: fontSize.md, lineHeight: 22, fontWeight: '700', color: colors.ink, marginTop: spacing.md },
  detalleTamano: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs },
  detalle: { fontSize: fontSize.sm, color: colors.textMuted, textTransform: 'capitalize' },
  bloqueDatos: { marginTop: spacing.md, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.background, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, gap: spacing.sm },
  fila: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  filaIcono: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  filaDatos: { flex: 1, minWidth: 0, gap: 2 },
  filaEtiqueta: { color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 0.75 },
  filaTexto: { flex: 1, fontSize: fontSize.sm, color: colors.ink, fontWeight: '600', lineHeight: 18 },
  filaAyuda: { fontSize: fontSize.xs, color: colors.textMuted },
  separador: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  senaResumen: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.md, padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primarySoftBorder },
  senaResumenPagada: { backgroundColor: colors.successBg, borderColor: colors.successSoftBorder },
  senaIcono: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  senaIconoPagada: { backgroundColor: colors.successBg },
  senaDatos: { flex: 1, minWidth: 0, gap: 2 },
  senaTitulo: { color: colors.textMuted, fontSize: 11, fontWeight: '700' },
  senaMonto: { color: colors.ink, fontSize: 17, lineHeight: 22, fontWeight: '800', fontVariant: ['tabular-nums'] },
  senaEstado: { flexDirection: 'row', alignItems: 'center', gap: 5, maxWidth: '42%' },
  senaPunto: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.warning },
  senaPuntoPagado: { backgroundColor: colors.success },
  senaEstadoTexto: { color: colors.primaryDark, fontSize: 11, fontWeight: '700', flexShrink: 1 },
  senaEstadoTextoPagado: { color: colors.success },
  senaMetodo: { color: colors.textMuted, fontSize: 11, lineHeight: 15, fontWeight: '500' },
  accionesSena: { gap: spacing.xs, marginTop: spacing.md },
  botonAccion: { minHeight: 50, borderRadius: radius.md },
  botonAccionSecundario: { minHeight: 46, borderRadius: radius.md },
  botonCancelar: { minHeight: 44, alignSelf: 'flex-start', marginTop: spacing.xs },
  botonCancelarTexto: { color: colors.danger, fontSize: fontSize.sm, fontWeight: '700' },
  bloqueoEntrega: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, marginTop: spacing.md, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.warningBg, borderWidth: 1, borderColor: colors.warning },
  bloqueoEntregaTexto: { flex: 1, color: colors.text, fontSize: fontSize.sm, lineHeight: 19, fontWeight: '600' },
});
