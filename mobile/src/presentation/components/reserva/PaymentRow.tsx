// Archivo: mobile/src/presentation/components/reserva/PaymentRow.tsx
/**
 * Responsabilidad: resume medio e importe de pago de una reserva.
 */
import { useEffect, useState } from 'react';
import {
  Animated,
  Easing,
  useAnimatedValue,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { reservationColors as c } from '../../../core/theme/theme';
import { formatearPrecio } from '../../../core/utils/formato';

export function PaymentRow({
  amount,
  method,
  compacto = false,
  animarMonto = false,
  monedaCodigo = 'ARS',
  monedaDecimales = 2,
}: {
  amount: number | null | undefined;
  method?: string | null;
  compacto?: boolean;
  animarMonto?: boolean;
  monedaCodigo?: string;
  monedaDecimales?: number;
}) {
  const progresoMonto = useAnimatedValue(0);
  const [montoAnimado, setMontoAnimado] = useState(0);
  useEffect(() => {
    if (!animarMonto || typeof amount !== 'number' || !Number.isFinite(amount)) return;
    progresoMonto.stopAnimation();
    progresoMonto.setValue(0);
    const listener = progresoMonto.addListener(({ value }) => setMontoAnimado(amount * value));
    const animacion = Animated.sequence([
      Animated.delay(350),
      Animated.timing(progresoMonto, {
        toValue: 1,
        duration: 900,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
    ]);
    animacion.start();
    return () => {
      animacion.stop();
      progresoMonto.removeListener(listener);
    };
  }, [amount, animarMonto, progresoMonto]);
  const metodo = method?.trim();
  const metodoLegible = !metodo
    ? 'Medio de pago a coordinar'
    : metodo.toLocaleLowerCase('es-AR').includes('pago')
      ? metodo
      : `Pago ${metodo.toLocaleLowerCase('es-AR') === 'efectivo' ? 'en efectivo' : metodo}`;
  return (
    <View style={[styles.pagoFila, compacto && styles.pagoFilaCompacta]}>
      <View style={styles.pagoDatos}>
        <Text style={styles.pagoEtiqueta}>Abonarás al final del viaje:</Text>
        <View style={styles.metodoPagoFila}>
          <Svg width={18} height={18} viewBox="0 0 24 24">
            <Rect x={2.5} y={5.5} width={19} height={13} rx={2.2} fill="none" stroke={c.brand} strokeWidth={1.8} />
            <Circle cx={12} cy={12} r={2.7} fill="none" stroke={c.brand} strokeWidth={1.8} />
            <Path d="M6 9h.01M18 15h.01" stroke={c.brand} strokeWidth={2.3} strokeLinecap="round" />
          </Svg>
          <Text style={styles.metodoPagoTexto} numberOfLines={2}>{metodoLegible}</Text>
        </View>
      </View>
      <Text style={[styles.pagoMonto, compacto && styles.pagoMontoCompacto]}>{typeof amount === 'number' && Number.isFinite(amount) ? formatearPrecio(animarMonto ? montoAnimado : amount, monedaCodigo, monedaDecimales) : '—'}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pagoFila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 14, padding: 15, backgroundColor: c.softSurface, borderRadius: 14 },
  pagoFilaCompacta: { marginTop: 3, paddingHorizontal: 0, paddingTop: 8, paddingBottom: 0, backgroundColor: 'transparent', borderTopWidth: 1, borderTopColor: c.line, borderRadius: 0 },
  pagoDatos: { flex: 1, minWidth: 0 },
  pagoEtiqueta: { color: c.muted, fontSize: 12, lineHeight: 16, fontWeight: '600' },
  metodoPagoFila: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  metodoPagoTexto: { color: c.ink, fontSize: 12, lineHeight: 16, fontWeight: '700', flexShrink: 1 },
  pagoMonto: { color: c.ink, fontSize: 32, lineHeight: 38, fontWeight: '700', fontVariant: ['tabular-nums'], textAlign: 'right' },
  pagoMontoCompacto: { fontSize: 28, lineHeight: 34 },
});
