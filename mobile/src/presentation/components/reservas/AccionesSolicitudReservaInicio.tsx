// Archivo: mobile/src/presentation/components/reservas/AccionesSolicitudReservaInicio.tsx
/**
 * Responsabilidad: presenta errores y acciones de navegación/envío del wizard.
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, spacing } from '../../../core/theme/theme';
import { BotonAccion } from '../BotonAccion';
import { Icono } from '../Icono';
import { formatearPrecio } from '../../../core/utils/formato';
import { styles } from '../../styles/PantallaInicio.styles';

interface Props {
  paso: number;
  enviando: boolean;
  cantidadSeleccionada: number;
  asientosDisponibles: number;
  precioPorAsiento: number;
  monedaCodigo?: string;
  monedaDecimales?: number;
  error: string | null;
  pasajerosListosParaEnviar: boolean;
  onVolver: () => void;
  onContinuar: () => void;
  onReservar: () => void;
  onLimpiarAsientos: () => void;
  compacto?: boolean;
}

const stylesCompacto = StyleSheet.create({
  footer: { paddingTop: spacing.xs, marginTop: 0 },
  resumen: { minHeight: 42, paddingHorizontal: spacing.sm, paddingVertical: 4, marginBottom: spacing.xs },
  etiqueta: { fontSize: 11 }, ayuda: { fontSize: 11, lineHeight: 15 },
  total: { fontSize: 16, lineHeight: 21 }, boton: { minHeight: 46 },
});

export function AccionesSolicitudReservaInicio({
  paso,
  enviando,
  cantidadSeleccionada,
  asientosDisponibles,
  precioPorAsiento,
  monedaCodigo,
  monedaDecimales,
  error,
  pasajerosListosParaEnviar,
  onVolver,
  onContinuar,
  onReservar,
  onLimpiarAsientos,
  compacto = false,
}: Props) {
  const sinAsientosDisponibles = paso === 1
    && (cantidadSeleccionada === 0 || asientosDisponibles <= 0);
  const totalReserva = formatearPrecio(precioPorAsiento * cantidadSeleccionada, monedaCodigo, monedaDecimales);

  return (
    <View style={[styles.footerAccionReserva, compacto && stylesCompacto.footer]}>
      {error ? (
        <Text accessibilityRole="alert" style={styles.errorSeleccionAsientos}>{error}</Text>
      ) : null}
      {paso === 1 && cantidadSeleccionada > 0 ? (
        <View style={[styles.reservaSeleccionResumen, compacto && stylesCompacto.resumen]}>
          <View style={styles.reservaSeleccionTextos}>
            <Text style={[styles.reservaSeleccionEtiqueta, compacto && stylesCompacto.etiqueta]}>
              {cantidadSeleccionada} {cantidadSeleccionada === 1 ? 'asiento seleccionado' : 'asientos seleccionados'}
            </Text>
            <Text style={[styles.reservaSeleccionAyuda, compacto && stylesCompacto.ayuda]}>Total estimado · {formatearPrecio(precioPorAsiento, monedaCodigo, monedaDecimales)} por asiento</Text>
          </View>
          <View style={styles.reservaSeleccionCostado}>
            <Text style={[styles.reservaSeleccionTotal, compacto && stylesCompacto.total]}>
              {formatearPrecio(precioPorAsiento * cantidadSeleccionada, monedaCodigo, monedaDecimales)}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Quitar asientos seleccionados"
              accessibilityHint="Desmarca todos los asientos elegidos para esta reserva."
              disabled={enviando}
              onPress={onLimpiarAsientos}
              hitSlop={6}
              style={({ pressed }) => [
                styles.reservaSeleccionQuitar,
                pressed && !enviando && styles.reservaSeleccionQuitarPresionado,
              ]}
            >
              <Icono nombre="x" tamano={13} color={colors.textMuted} />
              <Text style={styles.reservaSeleccionQuitarTexto}>Limpiar</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
      <View style={styles.accionesFila}>
        {paso > 1 ? (
          <BotonAccion
            label="Volver"
            accessibilityLabel="Volver al paso anterior de la reserva"
            variante="secundario"
            disabled={enviando}
            onPress={onVolver}
            style={[styles.botonEnviarSolicitud, compacto && stylesCompacto.boton, { flex: 1, backgroundColor: colors.primarySoft }]}
            labelStyle={[styles.botonEnviarSolicitudTexto, { color: colors.primaryDark }]}
          />
        ) : null}
        {paso < 4 ? (
          <BotonAccion
            label="Continuar"
            accessibilityLabel="Continuar con la solicitud de reserva"
            variante="principal"
            disabled={enviando || sinAsientosDisponibles}
            onPress={onContinuar}
            style={[styles.botonEnviarSolicitud, compacto && stylesCompacto.boton, { flex: 2 }, sinAsientosDisponibles && styles.botonEnviarSolicitudDeshabilitado]}
            labelStyle={styles.botonEnviarSolicitudTexto}
          />
        ) : (
          <BotonAccion
            label={enviando ? 'Enviando…' : `Enviar · ${totalReserva}`}
            accessibilityLabel={`Enviar solicitud por un total de ${totalReserva}`}
            variante="principal"
            disabled={enviando || !pasajerosListosParaEnviar}
            cargando={enviando}
            leadingIcon={<Icono nombre="send" tamano={17} color={colors.onPrimary} />}
            onPress={onReservar}
            style={[styles.botonEnviarSolicitud, compacto && stylesCompacto.boton, { flex: 2 }, (enviando || !pasajerosListosParaEnviar) && styles.botonEnviarSolicitudDeshabilitado]}
            labelStyle={styles.botonEnviarSolicitudTexto}
          />
        )}
      </View>
    </View>
  );
}
