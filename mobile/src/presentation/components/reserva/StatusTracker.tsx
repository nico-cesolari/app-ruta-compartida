// Archivo: mobile/src/presentation/components/reserva/StatusTracker.tsx
/**
 * Responsabilidad: representa visualmente el progreso de una solicitud de reserva.
 * La animación respeta la preferencia de movimiento reducido.
 */
import React, { useEffect } from 'react';
import {
  Animated,
  Easing,
  useAnimatedValue,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { SolicitudDto } from '../../../data/datasources/ViajesApi';
import { reservationColors as c } from '../../../core/theme/theme';

const checkPath = 'M6 12.5 10 16.5 18 8.5';

export function StatusTracker({
  estado = 'pendiente',
  reducirMovimiento = false,
  compacto = false,
  activarAnimacion = true,
}: {
  estado?: SolicitudDto['estado'] | 'pendiente';
  reducirMovimiento?: boolean;
  compacto?: boolean;
  /** Permite sincronizar la línea con la llegada de la animación de confirmación. */
  activarAnimacion?: boolean;
}) {
  const pulso = useAnimatedValue(0);
  const progresoRevision = useAnimatedValue(0);
  useEffect(() => {
    pulso.stopAnimation();
    if (reducirMovimiento || estado !== 'pendiente') {
      pulso.setValue(0);
      return;
    }
    const animacion = Animated.loop(Animated.sequence([
      Animated.timing(pulso, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(pulso, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]));
    animacion.start();
    return () => animacion.stop();
  }, [estado, pulso, reducirMovimiento]);

  // La línea recorre el primer tramo completo una sola vez al entrar en revisión.
  useEffect(() => {
    progresoRevision.stopAnimation();
    if (estado !== 'pendiente' || reducirMovimiento) {
      progresoRevision.setValue(estado === 'pendiente' || estado === 'aceptada' ? 1 : 0);
      return;
    }
    if (!activarAnimacion) {
      progresoRevision.setValue(0);
      return;
    }
    progresoRevision.setValue(0);
    const avance = Animated.timing(progresoRevision, {
      toValue: 1,
      duration: 1050,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: false,
    });
    avance.start();
    return () => avance.stop();
  }, [estado, progresoRevision, reducirMovimiento, activarAnimacion]);

  const aceptada = estado === 'aceptada';
  const pendiente = estado === 'pendiente';
  const rechazada = estado === 'rechazada' || estado === 'cancelada';
  const actual = rechazada ? 1 : aceptada ? 2 : 1;
  const pasos = [
    { titulo: 'Enviada', n: 0 },
    { titulo: pendiente ? 'En revisión' : rechazada ? 'No confirmada' : 'En revisión', n: 1 },
    { titulo: 'Confirmada', n: 2 },
  ];
  return (
    <View style={[styles.seguimientoFila, compacto && styles.seguimientoFilaCompacta]} accessibilityLabel={`Estado de la solicitud: ${estado}`}>
      {pasos.map((paso, indice) => {
        const completo = indice === 0 || aceptada;
        const activo = pendiente && indice === actual;
        const inactivo = !completo && !activo;
        return (
          <View key={paso.n} style={styles.seguimientoPaso}>
            {indice < pasos.length - 1 ? (
              <View style={styles.seguimientoConector}>
                <View style={styles.seguimientoLinea}>
                  <Animated.View
                    style={[
                      styles.seguimientoLineaCompleta,
                      {
                        width: indice === 0 && pendiente
                          ? progresoRevision.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] })
                          : (indice === 0 || aceptada) ? '100%' : '0%',
                      },
                    ]}
                  />
                </View>
              </View>
            ) : null}
            <Animated.View
              style={[
                styles.seguimientoCirculo,
                completo && styles.seguimientoCirculoCompleto,
                activo && styles.seguimientoCirculoActivo,
                activo && { transform: [{ scale: pulso.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) }] },
              ]}
            >
              {completo ? (
                <Svg width={15} height={15} viewBox="0 0 24 24"><Path d={checkPath} stroke="#FFFFFF" strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>
              ) : activo ? (
                <View style={styles.seguimientoPunto} />
              ) : null}
            </Animated.View>
            <Text style={[styles.seguimientoTexto, compacto && styles.seguimientoTextoCompacto, completo && styles.seguimientoTextoCompleto, activo && styles.seguimientoTextoActivo, inactivo && styles.seguimientoTextoInactivo]}>{paso.titulo}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  seguimientoFila: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginTop: 23, paddingHorizontal: 2 },
  seguimientoFilaCompacta: { marginTop: 12 },
  seguimientoPaso: { width: '33.333%', alignItems: 'center', position: 'relative' },
  seguimientoConector: { position: 'absolute', top: 13, left: '50%', right: '-50%', height: 3, paddingHorizontal: 15 },
  seguimientoLinea: { height: 3, backgroundColor: c.line, borderRadius: 2, overflow: 'hidden' },
  seguimientoLineaCompleta: { height: '100%', backgroundColor: c.ok, borderRadius: 2 },
  seguimientoCirculo: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: c.line, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  seguimientoCirculoCompleto: { borderColor: c.ok, backgroundColor: c.ok },
  seguimientoCirculoActivo: { borderColor: c.amber, borderWidth: 2 },
  seguimientoPunto: { width: 10, height: 10, borderRadius: 5, backgroundColor: c.amber },
  seguimientoTexto: { marginTop: 7, color: c.muted, fontSize: 12, fontWeight: '700', textAlign: 'center' },
  seguimientoTextoCompacto: { marginTop: 5, fontSize: 12, lineHeight:  16 },
  seguimientoTextoCompleto: { color: c.ok },
  seguimientoTextoActivo: { color: c.amberText },
  seguimientoTextoInactivo: { color: c.muted },
});
