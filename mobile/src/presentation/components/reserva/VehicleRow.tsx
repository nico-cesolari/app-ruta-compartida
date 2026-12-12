// Archivo: mobile/src/presentation/components/reserva/VehicleRow.tsx
/**
 * Responsabilidad: presenta los datos identificatorios del vehículo de una reserva.
 */
import { Image, StyleSheet, Text, View } from 'react-native';
import { colors, reservationColors as c } from '../../../core/theme/theme';
import { CarSilhouette } from '../AutoSilueta';

export function VehicleRow({
  foto,
  modelo,
  color,
  anio,
  patente,
}: {
  foto?: string | null;
  modelo?: string | null;
  color?: string | null;
  anio?: number | string | null;
  patente?: string | null;
}) {
  const detalles = [color?.trim(), anio ? String(anio) : null].filter(Boolean).join(' · ');
  return (
    <View style={styles.vehiculoFila}>
      <View style={styles.vehiculoFotoMarco}>
        {foto ? (
          <Image source={{ uri: foto }} resizeMode="cover" style={styles.vehiculoFoto} accessibilityLabel={modelo ? `Foto de ${modelo}` : 'Foto del vehículo'} />
        ) : (
          <View style={styles.vehiculoPlaceholder}>
            <CarSilhouette backgroundColor={c.surface} width={70} height={30} />
          </View>
        )}
      </View>
      <View style={styles.vehiculoDatos}>
        <Text style={styles.vehiculoModelo} numberOfLines={1}>{modelo?.trim() || 'Vehículo sin detalle'}</Text>
        {detalles ? <Text style={styles.vehiculoDetalles} numberOfLines={1}>{detalles}</Text> : null}
        {patente?.trim() ? (
          <View style={styles.patente}>
            <View style={styles.patenteFranjaAzul} />
            <Text style={styles.patenteTexto}>{patente.trim().toUpperCase()}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  vehiculoFila: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 13, paddingTop: 12, borderTopWidth: 1, borderTopColor: c.line },
  vehiculoFotoMarco: { width: 84, height: 56, overflow: 'hidden', borderRadius: 12, backgroundColor: colors.primarySoft, flexShrink: 0 },
  vehiculoFoto: { width: '100%', height: '100%' },
  vehiculoPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  vehiculoDatos: { flex: 1, minWidth: 0 },
  vehiculoModelo: { color: c.ink, fontSize: 14, lineHeight: 19, fontWeight: '700' },
  vehiculoDetalles: { color: c.muted, fontSize: 12, lineHeight: 17, marginTop: 1 },
  patente: { alignSelf: 'flex-start', minWidth: 86, alignItems: 'center', justifyContent: 'center', marginTop: 5, paddingHorizontal: 9, paddingTop: 6, paddingBottom: 2, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#273243', borderRadius: 5, overflow: 'hidden' },
  patenteFranjaAzul: { position: 'absolute', top: 0, left: 0, right: 0, height: 4, backgroundColor: '#1E40AF' },
  patenteTexto: { color: '#273243', fontSize: 12, fontWeight: '700', letterSpacing: 1.1 },
});
