// Archivo: mobile/src/presentation/components/reservas/EncabezadoPasoReservaInicio.tsx
/**
 * Encabezado del wizard: avance claro y resumen persistente de los asientos.
 */
import { Text, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/theme';

interface Props {
  paso: number;
  tienePasoAcompanantes?: boolean;
  omitirPasoPasajeros?: boolean;
  compacto?: boolean;
  asientosSeleccionados: string[];
  numerosAsientos: Map<string, number>;
}

export function EncabezadoPasoReservaInicio({
  paso,
  tienePasoAcompanantes = true,
  omitirPasoPasajeros = false,
  compacto = false,
  asientosSeleccionados,
  numerosAsientos,
}: Props) {
  const totalPasos = (tienePasoAcompanantes ? 4 : 3) - (omitirPasoPasajeros ? 1 : 0);
  const pasoVisible = omitirPasoPasajeros
    ? tienePasoAcompanantes ? (paso === 1 ? 1 : paso === 2 ? 2 : 3) : (paso === 1 ? 1 : 2)
    : tienePasoAcompanantes ? paso : paso === 1 ? 1 : paso === 3 ? 2 : 3;
  const nombrePasoActual = paso === 1
    ? 'Selección de asientos'
    : tienePasoAcompanantes && paso === 2
      ? 'Acompañantes'
      : paso === 3 && !omitirPasoPasajeros
        ? 'Datos de pasajeros'
        : 'Revisión de solicitud';
  return (
    <View
      style={{ paddingHorizontal: spacing.xs, paddingBottom: compacto ? spacing.xs : spacing.sm, gap: compacto ? spacing.xs : spacing.sm }}
      accessibilityLabel={`Paso ${pasoVisible} de ${totalPasos}: ${nombrePasoActual}`}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
        {Array.from({ length: totalPasos }, (_, indice) => (
          <View
            key={indice}
            accessibilityElementsHidden
            style={{
              flex: 1,
              height: 4,
              borderRadius: radius.pill,
              backgroundColor: indice + 1 <= pasoVisible ? colors.primaryAction : colors.border,
            }}
          />
        ))}
        <Text style={{
          color: colors.textMuted,
          fontSize: 11,
          fontWeight: '700',
          marginLeft: spacing.xs,
          fontVariant: ['tabular-nums'],
        }}>
          Paso {pasoVisible} de {totalPasos}
        </Text>
      </View>

      <Text
        accessibilityRole="header"
        style={{
          color: colors.ink,
          fontSize: compacto ? 13 : 15,
          lineHeight: compacto ? 17 : 20,
          fontWeight: '700',
        }}
      >
        {nombrePasoActual}
      </Text>

      {asientosSeleccionados.length > 0 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs }}>
          <Text style={{ color: colors.textMuted, fontSize: 12, fontWeight: '600', marginRight: 2 }}>
            Asientos
          </Text>
          {asientosSeleccionados.map(id => {
            const numero = numerosAsientos.get(id);
            return numero ? (
              <View
                key={id}
                style={{
                  minWidth: compacto ? 26 : 30,
                  minHeight: compacto ? 21 : 26,
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingHorizontal: compacto ? spacing.xs : spacing.sm,
                  borderRadius: radius.pill,
                  backgroundColor: colors.primarySoft,
                  borderWidth: 1,
                  borderColor: colors.primarySoftBorder,
                }}
              >
                <Text style={{ color: colors.primaryDark, fontSize: 11, fontWeight: '800' }}>
                  #{numero}
                </Text>
              </View>
            ) : null;
          })}
        </View>
      ) : null}
    </View>
  );
}
