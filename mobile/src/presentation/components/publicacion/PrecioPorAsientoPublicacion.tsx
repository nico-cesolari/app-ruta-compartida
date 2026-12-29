// Archivo: mobile/src/presentation/components/publicacion/PrecioPorAsientoPublicacion.tsx
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import { formatearImporte } from '../../../core/utils/moneda';
import { CampoNumeroPublicacion } from './CampoNumeroPublicacion';

interface ReferenciaPrecio {
  mediana: number;
  cantidad: number;
}

interface Props {
  precio: string;
  monedaCodigo: string;
  monedaDecimales: number;
  error?: string;
  consultandoReferencia: boolean;
  referencia: ReferenciaPrecio | null;
  onCampoEnfocado?: (target: number) => void;
  onChange: (precio: string) => void;
  deshabilitado?: boolean;
}

function formatearPrecioDeEntrada(valor: string, decimales: number): string {
  if (!valor.trim()) return '';
  const importe = Number(valor);
  if (!Number.isFinite(importe)) return '';
  return new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  }).format(importe);
}

/** Muestra una referencia de la ruta y permite ingresar el importe desde los centavos. */
export function PrecioPorAsientoPublicacion({
  precio,
  monedaCodigo,
  monedaDecimales,
  error,
  consultandoReferencia,
  referencia,
  onCampoEnfocado,
  onChange,
  deshabilitado = false,
}: Props) {
  const decimales = Math.max(0, Math.min(2, Math.floor(monedaDecimales)));
  const importe = Number(precio);
  const esGratis = precio.trim().length > 0 && Number.isFinite(importe) && importe === 0;
  const precioFormateado = formatearPrecioDeEntrada(precio, decimales);

  return (
    <View style={styles.contenedor}>
      <Text style={styles.titulo}>Precio por asiento</Text>
      {consultandoReferencia ? (
        <Text style={styles.referenciaPendiente}>Calculando precio recomendado para este recorrido…</Text>
      ) : referencia ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Usar precio recomendado de ${formatearImporte(referencia.mediana, monedaCodigo)}`}
          accessibilityHint="Completa el importe por asiento con el valor recomendado."
          disabled={deshabilitado}
          onPress={() => onChange(referencia.mediana.toFixed(decimales))}
          style={({ pressed }) => [styles.recomendacion, deshabilitado && styles.deshabilitado, pressed && styles.presionada]}
        >
          <Text style={styles.recomendacionEtiqueta}>Precio recomendado</Text>
          <Text style={styles.recomendacionValor}>{formatearImporte(referencia.mediana, monedaCodigo)}</Text>
          <Text style={styles.recomendacionDetalle}>
            Basado en {referencia.cantidad} {referencia.cantidad === 1 ? 'viaje comparable' : 'viajes comparables'} de esta ruta. Tocá para usarlo.
          </Text>
        </Pressable>
      ) : (
        <View style={styles.recomendacion}>
          <Text style={styles.recomendacionEtiqueta}>Precio recomendado</Text>
          <Text style={styles.referenciaPendiente}>Todavía no hay viajes comparables para sugerir un precio.</Text>
        </View>
      )}
      <Text style={styles.etiquetaPrecio}>Ingresá tu precio</Text>
      <View style={styles.campoPrecio}>
        <Text style={styles.simboloMoneda}>{monedaCodigo}</Text>
        <CampoNumeroPublicacion
          value={precioFormateado}
          placeholder={decimales > 0 ? '0,00' : '0'}
          accessibilityLabel={`Precio por asiento en ${monedaCodigo}`}
          permitirDecimales={decimales > 0}
          maxDecimales={decimales}
          modoCentavos
          onCampoEnfocado={onCampoEnfocado}
          deshabilitado={deshabilitado}
          onChange={onChange}
        />
      </View>
      <Text style={styles.ayuda}>Ingresá los números de derecha a izquierda, empezando por los centavos.</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Ofrecer este viaje gratis"
        accessibilityHint="Establece el precio por asiento en cero."
        accessibilityState={{ selected: esGratis, disabled: Boolean(deshabilitado) }}
        disabled={deshabilitado}
        onPress={() => onChange((0).toFixed(decimales))}
        style={({ pressed }) => [
          styles.botonGratis,
          esGratis && styles.botonGratisActivo,
          deshabilitado && styles.deshabilitado,
          pressed && styles.presionada,
        ]}
      >
        <Text style={[styles.botonGratisTexto, esGratis && styles.botonGratisTextoActivo]}>GRATIS</Text>
        <Text style={[styles.botonGratisDetalle, esGratis && styles.botonGratisTextoActivo]}>
          {esGratis ? 'Este viaje se ofrece sin costo' : 'Ofrecer el viaje sin costo'}
        </Text>
      </Pressable>
      {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { width: '100%', gap: spacing.sm, marginBottom: spacing.md },
  titulo: { color: colors.ink, fontSize: 16, lineHeight: 21, fontWeight: '800' },
  recomendacion: { padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.primarySoft, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.primarySoftBorder },
  recomendacionEtiqueta: { color: colors.primaryDark, fontSize: 12, lineHeight: 16, fontWeight: '800' },
  recomendacionValor: { color: colors.ink, fontSize: 30, lineHeight: 38, fontWeight: '900', fontVariant: ['tabular-nums'], marginTop: 2 },
  recomendacionDetalle: { color: colors.textMuted, fontSize: 11, lineHeight: 16, marginTop: 3 },
  referenciaPendiente: { color: colors.textMuted, fontSize: 12, lineHeight: 18 },
  etiquetaPrecio: { color: colors.ink, fontSize: 13, lineHeight: 18, fontWeight: '800', marginTop: spacing.xs },
  campoPrecio: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 74, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.primary },
  simboloMoneda: { color: colors.textMuted, fontSize: 14, fontWeight: '800' },
  ayuda: { color: colors.textMuted, fontSize: 11, lineHeight: 16 },
  botonGratis: { minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  botonGratisActivo: { borderColor: colors.primarySoftBorder, backgroundColor: colors.primarySoft },
  botonGratisTexto: { color: colors.ink, fontSize: 13, fontWeight: '900', letterSpacing: 0.5 },
  botonGratisTextoActivo: { color: colors.primaryDark },
  botonGratisDetalle: { flex: 1, color: colors.textMuted, fontSize: 12, textAlign: 'right' },
  deshabilitado: { opacity: 0.55 },
  presionada: { opacity: 0.82 },
  error: { color: colors.danger, fontSize: 12, lineHeight: 17, fontWeight: '700' },
});
