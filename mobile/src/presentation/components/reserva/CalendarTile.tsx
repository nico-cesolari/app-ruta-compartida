// Archivo: mobile/src/presentation/components/reserva/CalendarTile.tsx
/**
 * Responsabilidad: muestra la fecha de salida en un calendario compacto y accesible.
 * La animación respeta la preferencia de movimiento reducido.
 */
import { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  useAnimatedValue,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { reservationColors as c } from '../../../core/theme/theme';
import { fechaValida } from './FechaReserva';

export function CalendarTile({
  fecha,
  compact = false,
  reducirMovimiento,
}: {
  fecha?: string | null;
  compact?: boolean;
  reducirMovimiento?: boolean;
}) {
  const [preferenciaReducida, setPreferenciaReducida] = useState<boolean | null>(null);
  useEffect(() => {
    if (reducirMovimiento !== undefined) return;
    let vigente = true;
    const suscripcion = AccessibilityInfo.addEventListener('reduceMotionChanged', valor => setPreferenciaReducida(valor));
    AccessibilityInfo.isReduceMotionEnabled().then(valor => {
      if (vigente) setPreferenciaReducida(valor);
    }).catch(() => {
      if (vigente) setPreferenciaReducida(false);
    });
    return () => {
      vigente = false;
      suscripcion.remove();
    };
  }, [reducirMovimiento]);

  const motionReducido = reducirMovimiento ?? (preferenciaReducida === null ? true : preferenciaReducida);
  const progreso = useAnimatedValue(motionReducido ? 1 : 0);
  const halo = useAnimatedValue(0);
  useEffect(() => {
    progreso.stopAnimation();
    halo.stopAnimation();
    if (motionReducido) {
      progreso.setValue(1);
      halo.setValue(0);
      return;
    }

    // Entrada breve y controlada: sin rebote excesivo ni halo que pulse indefinidamente.
    progreso.setValue(0);
    halo.setValue(0);
    const entrada = Animated.timing(progreso, {
      toValue: 1,
      duration: 360,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    const destello = Animated.sequence([
      Animated.delay(60),
      Animated.timing(halo, { toValue: 1, duration: 180, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(halo, { toValue: 0, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]);
    entrada.start();
    destello.start();
    return () => {
      entrada.stop();
      destello.stop();
    };
  }, [halo, motionReducido, progreso]);

  const date = fechaValida(fecha);
  const mes = date?.toLocaleDateString('es-AR', { month: 'short' }).replace(/[.,]/g, '').toUpperCase() ?? '—';
  const dia = date ? String(date.getDate()) : '—';
  const semana = date?.toLocaleDateString('es-AR', { weekday: 'short' }).replace(/[.,]/g, '').toUpperCase() ?? '—';
  return (
    <View style={[styles.calendarioMarco, compact && styles.calendarioMarcoCompacto]}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.calendarioHalo,
          {
            opacity: motionReducido || compact ? 0 : halo.interpolate({ inputRange: [0, 1], outputRange: [0, 0.12] }),
            transform: [{ scale: halo.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] }) }],
          },
        ]}
      />
      <Animated.View
        accessible
        accessibilityRole="image"
        accessibilityLabel={date ? `Salida el ${date.toLocaleDateString('es-AR', { dateStyle: 'full' })}` : 'Fecha de salida pendiente'}
        style={[
          styles.calendario,
          compact && styles.calendarioCompacto,
          { transform: [
              { translateY: motionReducido ? 0 : progreso.interpolate({ inputRange: [0, 1], outputRange: [4, 0] }) },
              { scale: motionReducido ? 1 : progreso.interpolate({ inputRange: [0, 1], outputRange: [0.985, 1] }) },
            ] },
        ]}
      >
        <View style={[styles.calendarioMes, compact && styles.calendarioMesCompacto]}><Text style={[styles.calendarioMesTexto, compact && styles.calendarioMesTextoCompacto]}>{mes}</Text></View>
        <Text style={[styles.calendarioDia, compact && styles.calendarioDiaCompacto]}>{dia}</Text>
        <Text style={[styles.calendarioSemana, compact && styles.calendarioSemanaCompacto]}>{semana}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  calendarioMarco: { width: 68, height: 82, position: 'relative', flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
  calendarioMarcoCompacto: { width: 54, height: 58 },
  calendarioHalo: { position: 'absolute', top: 3, left: 3, right: 3, bottom: 3, borderRadius: 18, backgroundColor: c.brand, borderWidth: 1, borderColor: c.brand },
  calendario: { width: 64, height: 78, borderRadius: 15, overflow: 'hidden', borderWidth: 1, borderColor: c.line, backgroundColor: c.surface, alignItems: 'center' },
  calendarioCompacto: { width: 52, height: 56, borderRadius: 13, borderColor: c.brandLight, backgroundColor: c.brandSoft },
  calendarioMes: { width: '100%', backgroundColor: c.brand, minHeight: 22, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
   calendarioMesCompacto: { backgroundColor: 'transparent', minHeight: 13, paddingTop: 3 },
  calendarioMesTexto: { color: '#FFFFFF', fontSize: 12, fontWeight: '700', letterSpacing: 1.2 },
  calendarioMesTextoCompacto: { color: c.brand, fontSize: 12, letterSpacing: 0.8 },
  calendarioDia: { color: c.ink, fontSize: 30, lineHeight: 34, marginTop: 3, fontWeight: '700', fontVariant: ['tabular-nums'] },
  calendarioDiaCompacto: { color: c.ink, fontSize: 22, lineHeight: 24, marginTop: 0 },
  calendarioSemana: { color: c.muted, fontSize: 12, lineHeight:  16, letterSpacing: 1.0, fontWeight: '700', marginTop: 0 },
  calendarioSemanaCompacto: { color: c.muted, fontSize: 11, lineHeight: 15, marginTop: -1 },
});
