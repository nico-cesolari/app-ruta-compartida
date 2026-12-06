// Archivo: mobile/src/presentation/styles/ReservaConfirmada.styles.ts
// ¿Para qué sirve? Centraliza el diseño de la pantalla de confirmación de reserva.
// ¿Qué hace? Mantiene estilos compactos y normales, tarjeta, escena y pie de acción.

import { StyleSheet } from 'react-native';
import { radius, reservationColors as c, spacing } from '../../core/theme/theme';

export const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: c.background },
  indicioSaltar: { position: 'absolute', bottom: 86, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 13, paddingVertical: 9, borderRadius: 20, backgroundColor: c.surface, borderWidth: 1, borderColor: c.line, opacity: 0.94 },
  indicioSaltarTexto: { color: c.muted, fontSize: 12, fontWeight: '600' },
  raiz: { flex: 1, backgroundColor: c.background },
  scroll: { flex: 1 },
  contenido: { paddingHorizontal: 18, paddingTop: 0, paddingBottom: 12 },
  contenidoCompacto: { paddingHorizontal: 14, paddingBottom: 8 },
  encabezado: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14, minHeight: 48 },
  encabezadoCompacto: { gap: 9, marginBottom: 8, minHeight: 44 },
  checkMarco: { width: 44, height: 44, position: 'relative', overflow: 'visible', alignItems: 'center', justifyContent: 'center' },
  checkRelleno: { position: 'absolute', width: 40, height: 40, borderRadius: 20, backgroundColor: c.ok, zIndex: 1 },
  titulo: { color: c.ink, fontSize: 24, fontWeight: '700', letterSpacing: -0.55 },
  chipsSuperior: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8 },
  chipsSuperiorCompactos: { gap: 6 },
  chip: { overflow: 'hidden', color: c.brand, backgroundColor: c.soft, borderRadius: radius.sm, paddingHorizontal: spacing.smPlus, paddingVertical: spacing.xs, fontSize: 12, fontWeight: '700' },
  salidaFila: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingTop: 15, paddingBottom: 8 },
  salidaFilaCompacta: { gap: 10, paddingTop: 8, paddingBottom: 4 },
  salidaDatos: { flex: 1, minWidth: 0 },
  hora: { color: c.ink, fontSize: 30, lineHeight: 35, fontWeight: '700', fontVariant: ['tabular-nums'] },
  horaCompacta: { fontSize: 26, lineHeight: 30 },
  ruta: { color: c.ink, fontSize: 15, lineHeight: 21, fontWeight: '700', marginTop: 4 },
  rutaCompacta: { fontSize: 13, lineHeight: 18, marginTop: 2 },
  flecha: { color: c.brand, fontWeight: '700' },
  encuentro: { color: c.muted, fontSize: 12, lineHeight: 17, marginTop: 5 },
  encuentroCompacto: { fontSize: 12, lineHeight: 17, marginTop: 3 },
  conductorBloque: { marginTop: 5 },
  conductorBloqueCompacto: { marginTop: 1 },
  perforacion: { height: 0, marginHorizontal: -16, marginTop: 13, borderTopWidth: 1.5, borderColor: c.line, borderStyle: 'dashed', position: 'relative' },
  perforacionCompacta: { marginTop: 7, marginHorizontal: -12 },
  muescaTicket: { position: 'absolute', top: -7, width: 14, height: 14, borderRadius: 7, backgroundColor: c.background, borderWidth: 1, borderColor: c.line },
  muescaTicketIzquierda: { left: -1 },
  muescaTicketDerecha: { right: -1 },
  brilloTarjeta: { position: 'absolute', top: -8, bottom: -8, left: 0, width: 58, backgroundColor: 'rgba(255,255,255,0.42)', zIndex: 8 },
  datosAccesibles: { height: 1, width: 1, opacity: 0 },
  pie: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 10, backgroundColor: c.background },
  seguimientoCompacto: { paddingHorizontal: 1 },
});
