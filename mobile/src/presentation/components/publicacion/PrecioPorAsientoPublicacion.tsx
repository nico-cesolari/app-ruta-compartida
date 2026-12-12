// Archivo: mobile/src/presentation/components/publicacion/PrecioPorAsientoPublicacion.tsx
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/design-system';
import { formatearImporte } from '../../../core/utils/moneda';
import { BotonAccion } from '../BotonAccion';
import { Icono } from '../Icono';
import { CampoNumeroPublicacion } from './CampoNumeroPublicacion';

interface ReferenciaPrecio {
  mediana: number;
  cantidad: number;
}

interface Props {
  precio: string;
  monedaCodigo: string;
  monedaNombre: string;
  monedaDecimales: number;
  incrementoPrecio: number;
  error?: string;
  consultandoReferencia: boolean;
  referencia: ReferenciaPrecio | null;
  onCampoEnfocado?: (target: number) => void;
  onChange: (precio: string) => void;
  deshabilitado?: boolean;
}

/** Edita el precio por asiento y ofrece una referencia orientativa de la ruta. */
export function PrecioPorAsientoPublicacion({
  precio,
  monedaCodigo,
  monedaNombre,
  monedaDecimales,
  incrementoPrecio,
  error,
  consultandoReferencia,
  referencia,
  onCampoEnfocado,
  onChange,
  deshabilitado = false,
}: Props) {
  const importeIncremento = formatearImporte(incrementoPrecio, monedaCodigo);
  const cambiarPrecio = (delta: number) => {
    const siguiente = Math.max(0, Math.min(10000000, (Number(precio) || 0) + delta));
    onChange(String(siguiente));
  };

  return (
    <View>
      <Text style={styles.etiqueta}>Precio por asiento ({monedaCodigo})</Text>
      <View style={styles.control}>
        <View style={styles.campo}>
          <CampoNumeroPublicacion
            value={precio}
            placeholder={`Ej. ${incrementoPrecio * 7}`}
            accessibilityLabel={`Precio por asiento en ${monedaNombre}`}
            onCampoEnfocado={onCampoEnfocado}
            permitirDecimales={monedaDecimales > 0}
            deshabilitado={deshabilitado}
            onChange={onChange}
          />
        </View>
        <BotonAccion
          label=""
          accessibilityLabel={`Restar ${importeIncremento}`}
          variante="texto"
          compacto
          disabled={deshabilitado || Number(precio) <= 0}
          onPress={() => cambiarPrecio(-incrementoPrecio)}
          leadingIcon={<Icono nombre="minus" tamano={18} color={colors.primaryDark} />}
          style={styles.boton}
        />
        <BotonAccion
          label=""
          accessibilityLabel={`Sumar ${importeIncremento}`}
          variante="texto"
          compacto
          disabled={deshabilitado || Number(precio) >= 10000000}
          onPress={() => cambiarPrecio(incrementoPrecio)}
          leadingIcon={<Icono nombre="plus" tamano={18} color={colors.primaryDark} />}
          style={styles.boton}
        />
      </View>

      <Text style={styles.ayuda}>
        Podés ajustar el importe en pasos de {importeIncremento} o escribir otro valor. Revisá que sea razonable para la distancia y los gastos del recorrido.
      </Text>
      {consultandoReferencia ? (
        <Text style={styles.ayuda}>Buscando precios de viajes similares…</Text>
      ) : referencia ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Usar el precio de referencia de ${formatearImporte(referencia.mediana, monedaCodigo)} por asiento`}
          accessibilityHint="Completa el precio por asiento con la mediana de viajes similares."
          disabled={deshabilitado}
          onPress={() => onChange(String(referencia.mediana))}
          style={({ pressed }) => [styles.referencia, deshabilitado && styles.referenciaDeshabilitada, pressed && styles.referenciaPresionada]}
        >
          <View style={styles.referenciaCabecera}>
            <View style={styles.referenciaIcono}>
              <Icono nombre="trending-up" tamano={17} color={colors.primaryDark} />
            </View>
            <View style={styles.referenciaEncabezadoTextos}>
              <Text style={styles.referenciaEtiqueta}>Referencia para esta ruta</Text>
              <Text style={styles.referenciaCantidad}>
                {referencia.cantidad} {referencia.cantidad === 1 ? 'viaje similar' : 'viajes similares'}
              </Text>
            </View>
            <Icono nombre="chevron-right" tamano={19} color={colors.primaryDark} />
          </View>
          <Text style={styles.referenciaValor}>
            {formatearImporte(referencia.mediana, monedaCodigo)}
            <Text style={styles.referenciaUnidad}> por asiento</Text>
          </Text>
          <Text style={styles.referenciaAyuda}>
            Mediana orientativa de precios publicados. Vos elegís el importe final.
          </Text>
          <Text style={styles.referenciaAccion}>Usar este precio</Text>
        </Pressable>
      ) : null}
      {error ? <Text style={styles.error} accessibilityRole="alert">{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  etiqueta: { color: colors.ink, fontWeight: '700', fontSize: 13, marginBottom: spacing.xs, marginTop: spacing.xs },
  ayuda: { color: colors.textMuted, fontSize: 12, lineHeight: 18, marginBottom: spacing.md },
  control: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  campo: { flex: 1 },
  boton: { width: 46, height: 46, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft, marginBottom: spacing.md },
  referencia: { padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.primarySoftBorder, backgroundColor: colors.primarySoft, marginBottom: spacing.md },
  referenciaPresionada: { opacity: 0.82, transform: [{ scale: 0.99 }] },
  referenciaDeshabilitada: { opacity: 0.55 },
  referenciaCabecera: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  referenciaIcono: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 11, backgroundColor: colors.surface },
  referenciaEncabezadoTextos: { flex: 1, minWidth: 0, gap: 2 },
  referenciaEtiqueta: { color: colors.primaryDark, fontSize: 12, lineHeight: 16, fontWeight: '800' },
  referenciaCantidad: { color: colors.textMuted, fontSize: 11, lineHeight: 15 },
  referenciaValor: { color: colors.ink, fontSize: 21, lineHeight: 27, fontWeight: '800', marginTop: spacing.sm, fontVariant: ['tabular-nums'] },
  referenciaUnidad: { color: colors.textMuted, fontSize: 13, fontWeight: '600' },
  referenciaAyuda: { color: colors.textMuted, fontSize: 12, lineHeight: 17, marginTop: 3 },
  referenciaAccion: { color: colors.primaryDark, fontSize: 12, fontWeight: '800', marginTop: spacing.sm },
  error: { color: colors.danger, fontSize: 12, lineHeight: 17, fontWeight: '600', marginTop: spacing.xs },
});
