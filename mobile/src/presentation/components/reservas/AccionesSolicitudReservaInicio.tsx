// Archivo: mobile/src/presentation/components/reservas/AccionesSolicitudReservaInicio.tsx
/**
 * Responsabilidad: presenta el resumen de asientos, avisos y acciones
 * de navegación y envío del wizard de reserva.
 */
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Armchair } from 'lucide-react-native';
import { colors, spacing, radius } from '../../../core/theme/theme';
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
  footer: {
    paddingTop: spacing.xs,
    marginTop: 0,
  },
  boton: {
    minHeight: 46,
  },
});

const stylesResumen = StyleSheet.create({
  tarjeta: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: '#E8D8CC',
    borderRadius: radius.md,
    backgroundColor: '#FFF9F4',
    gap: spacing.sm,
  },
  tarjetaCompacta: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    gap: spacing.xs,
  },
  filaPrincipal: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    minHeight: 27,
  },
  identidad: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  cantidad: {
    flex: 1,
    minWidth: 0,
    color: colors.ink,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '800',
  },
  precioUnitario: {
    flexShrink: 0,
    color: colors.ink,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  filaAviso: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    minHeight: 27,
  },
  aviso: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  avisoTexto: {
    flex: 1,
    minWidth: 0,
    color: colors.textMuted,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '500',
  },
  quitar: {
    flexShrink: 0,
    minHeight: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 3,
    borderRadius: radius.sm,
  },
  quitarTexto: {
    color: colors.textMuted,
    fontSize: 11,
    fontWeight: '700',
  },
  quitarPresionado: {
    opacity: 0.6,
  },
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

  const precioUnitario = formatearPrecio(
    precioPorAsiento,
    monedaCodigo,
    monedaDecimales,
  );

  const totalReserva = formatearPrecio(
    precioPorAsiento * cantidadSeleccionada,
    monedaCodigo,
    monedaDecimales,
  );

  return (
    <View style={[
      styles.footerAccionReserva,
      compacto && stylesCompacto.footer,
    ]}>
      {error ? (
        <Text
          accessibilityRole="alert"
          style={styles.errorSeleccionAsientos}
        >
          {error}
        </Text>
      ) : null}

      {paso === 1 && cantidadSeleccionada > 0 ? (
        <View
          style={[
            stylesResumen.tarjeta,
            compacto && stylesResumen.tarjetaCompacta,
          ]}
          accessibilityLiveRegion="polite"
          accessibilityLabel={`${cantidadSeleccionada} ${
            cantidadSeleccionada === 1
              ? 'asiento seleccionado'
              : 'asientos seleccionados'
          }. ${precioUnitario} por asiento. Cada uno abonará al finalizar el viaje.`}
        >
          <View style={stylesResumen.filaPrincipal}>
            <View style={stylesResumen.identidad}>
              <Armchair
                size={21}
                color={colors.ink}
                strokeWidth={1.8}
              />

              <Text style={stylesResumen.cantidad}>
                {cantidadSeleccionada}{' '}
                {cantidadSeleccionada === 1
                  ? 'asiento seleccionado'
                  : 'asientos seleccionados'}
              </Text>
            </View>

            <Text style={stylesResumen.precioUnitario}>
              {precioUnitario} c/u
            </Text>
          </View>

          <View style={stylesResumen.filaAviso}>
            <View style={stylesResumen.aviso}>
              <Text style={stylesResumen.avisoTexto}>
                Cada uno abonará al finalizar el viaje.
              </Text>
              <Icono
                nombre="info"
                tamano={16}
                color={colors.textMuted}
              />
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Desmarcar todos los asientos"
              accessibilityHint="Quita todos los asientos seleccionados."
              disabled={enviando}
              onPress={onLimpiarAsientos}
              hitSlop={6}
              style={({ pressed }) => [
                stylesResumen.quitar,
                pressed
                  && !enviando
                  && stylesResumen.quitarPresionado,
              ]}
            >
              <Icono
                nombre="x-circle"
                tamano={15}
                color={colors.textMuted}
              />

              <Text style={stylesResumen.quitarTexto}>
                Desmarcar
              </Text>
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
            style={[
              styles.botonEnviarSolicitud,
              compacto && stylesCompacto.boton,
              { flex: 1, backgroundColor: colors.primarySoft },
            ]}
            labelStyle={[
              styles.botonEnviarSolicitudTexto,
              { color: colors.primaryDark },
            ]}
          />
        ) : null}

        {paso < 4 ? (
          <BotonAccion
            label="Continuar"
            accessibilityLabel="Continuar con la solicitud de reserva"
            variante="principal"
            disabled={enviando || sinAsientosDisponibles}
            onPress={onContinuar}
            style={[
              styles.botonEnviarSolicitud,
              compacto && stylesCompacto.boton,
              { flex: 2 },
              sinAsientosDisponibles
                && styles.botonEnviarSolicitudDeshabilitado,
            ]}
            labelStyle={styles.botonEnviarSolicitudTexto}
          />
        ) : (
          <BotonAccion
            label={enviando ? 'Enviando…' : `Enviar · ${totalReserva}`}
            accessibilityLabel={`Enviar solicitud por un total de ${totalReserva}`}
            variante="principal"
            disabled={enviando || !pasajerosListosParaEnviar}
            cargando={enviando}
            leadingIcon={
              <Icono
                nombre="send"
                tamano={17}
                color={colors.onPrimary}
              />
            }
            onPress={onReservar}
            style={[
              styles.botonEnviarSolicitud,
              compacto && stylesCompacto.boton,
              { flex: 2 },
              (enviando || !pasajerosListosParaEnviar)
                && styles.botonEnviarSolicitudDeshabilitado,
            ]}
            labelStyle={styles.botonEnviarSolicitudTexto}
          />
        )}
      </View>
    </View>
  );
}