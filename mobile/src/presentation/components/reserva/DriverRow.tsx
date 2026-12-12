// Archivo: mobile/src/presentation/components/reserva/DriverRow.tsx
/**
 * Responsabilidad: presenta identidad, verificación y reputación del conductor.
 */
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, reservationColors as c } from '../../../core/theme/theme';

const checkPath = 'M6 12.5 10 16.5 18 8.5';

export function DriverRow({
  nombre,
  foto,
  viajes,
  valoracion,
  subtitulo,
  verificado = false,
  compacto = false,
  usuarioId,
  onAbrirPerfil,
}: {
  nombre: string;
  foto?: string | null;
  viajes?: number | null;
  valoracion?: number | null;
  subtitulo?: string;
  verificado?: boolean;
  compacto?: boolean;
  usuarioId?: string | null;
  onAbrirPerfil?: (usuarioId: string) => void;
}) {
  const iniciales = nombre.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(parte => parte[0]?.toUpperCase()).join('');
  const calificacion = typeof valoracion === 'number' && valoracion > 0
    ? valoracion.toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
    : null;
  const descripcion = subtitulo ?? (typeof viajes === 'number' ? `Conductor · ${viajes} viajes` : 'Conductor');
  return (
    <View style={[styles.conductorFila, compacto && styles.conductorFilaCompacta]}>
      {onAbrirPerfil && usuarioId ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={'Ver perfil de ' + (nombre || 'Conductor')}
          onPress={evento => {
            evento.stopPropagation();
            onAbrirPerfil(usuarioId);
          }}
          style={({ pressed }) => [pressed && styles.perfilConductorPresionado]}
        >
          <View style={[styles.avatarMarco, compacto && styles.avatarMarcoCompacto]}>
            {foto ? (
              <Image source={{ uri: foto }} style={styles.avatarImagen} accessibilityLabel={`Foto de ${nombre}`} />
            ) : (
              <Text style={styles.avatarIniciales}>{iniciales || 'C'}</Text>
            )}
            {verificado ? (
              <View style={styles.insigniaVerificada}>
                <Svg width={11} height={11} viewBox="0 0 24 24">
                  <Path d={checkPath} stroke="#FFFFFF" strokeWidth={3.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </Svg>
              </View>
            ) : null}
          </View>
        </Pressable>
      ) : (
        <View style={[styles.avatarMarco, compacto && styles.avatarMarcoCompacto]}>
          {foto ? (
            <Image source={{ uri: foto }} style={styles.avatarImagen} accessibilityLabel={`Foto de ${nombre}`} />
          ) : (
            <Text style={styles.avatarIniciales}>{iniciales || 'C'}</Text>
          )}
          {verificado ? (
            <View style={styles.insigniaVerificada}>
              <Svg width={11} height={11} viewBox="0 0 24 24">
                <Path d={checkPath} stroke="#FFFFFF" strokeWidth={3.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            </View>
          ) : null}
        </View>
      )}
      <View style={styles.conductorDatos}>
        {onAbrirPerfil && usuarioId ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={'Ver perfil de ' + (nombre || 'Conductor')}
            hitSlop={4}
            onPress={evento => {
              evento.stopPropagation();
              onAbrirPerfil(usuarioId);
            }}
            style={({ pressed }) => [pressed && styles.perfilConductorPresionado]}
          >
            <Text style={[styles.conductorNombre, compacto && styles.conductorNombreCompacto]} numberOfLines={1}>{nombre || 'Conductor'}</Text>
          </Pressable>
        ) : (
          <Text style={[styles.conductorNombre, compacto && styles.conductorNombreCompacto]} numberOfLines={1}>{nombre || 'Conductor'}</Text>
        )}
        <Text style={styles.conductorSubtitulo} numberOfLines={1}>{descripcion}</Text>
      </View>
      {calificacion ? (
        <View style={[styles.valoracionPill, compacto && styles.valoracionPillCompacta]}>
          <Text style={styles.estrellita}>★</Text>
          <Text style={[styles.valoracionTexto, compacto && styles.valoracionTextoCompacto]}>{calificacion}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  perfilConductorPresionado: { opacity: 0.76 },
  conductorFila: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12, minWidth: 0 },
  conductorFilaCompacta: { gap: 10, marginTop: 4 },
  avatarMarco: { width: 48, height: 48, borderRadius: 24, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center', position: 'relative', flexShrink: 0, overflow: 'visible' },
  avatarMarcoCompacto: { width: 38, height: 38, borderRadius: 19 },
  avatarImagen: { width: '100%', height: '100%', borderRadius: 999 },
  avatarIniciales: { color: c.brand, fontSize: 16, fontWeight: '700' },
  insigniaVerificada: { position: 'absolute', right: -3, bottom: -2, width: 19, height: 19, borderRadius: 10, backgroundColor: c.ok, borderWidth: 2, borderColor: c.surface, alignItems: 'center', justifyContent: 'center' },
  conductorDatos: { flex: 1, minWidth: 0 },
  conductorNombre: { color: c.ink, fontSize: 15, lineHeight: 19, fontWeight: '700' },
  conductorNombreCompacto: { fontSize: 14 },
  conductorSubtitulo: { color: c.muted, fontSize: 12, lineHeight: 17, marginTop: 2 },
  valoracionPill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 13, backgroundColor: colors.warningBg },
  valoracionPillCompacta: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: 10 },
  estrellita: { color: c.amber, fontSize: 15, fontWeight: '700' },
  valoracionTexto: { color: c.amberText, fontSize: 19, fontWeight: '700', fontVariant: ['tabular-nums'] },
  valoracionTextoCompacto: { fontSize: 14 },
});
