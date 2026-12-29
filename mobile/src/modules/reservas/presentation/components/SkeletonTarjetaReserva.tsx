// Archivo: mobile/src/modules/reservas/presentation/components/SkeletonTarjetaReserva.tsx
import React from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { colors, radius, shadow, spacing } from '../../../../core/theme/design-system';
import { SkeletonFrame } from '../../../../presentation/components/SkeletonFrame';

interface Props {
  testID?: string;
}

function Bloque({
  ancho,
  alto = 10,
  radio = radius.pill,
}: {
  ancho: ViewStyle['width'];
  alto?: number;
  radio?: number;
}) {
  return <View style={[styles.bloque, { width: ancho, height: alto, borderRadius: radio }]} />;
}

/** Placeholder alineado con la tarjeta real: estado, fecha, ruta, seguimiento y conductor. */
function TarjetaReservaPlaceholder({ testID = 'skeleton-tarjeta-reserva' }: Props) {
  return (
    <View
      testID={testID}
      style={styles.tarjeta}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
    >
      <View style={styles.filaSuperior}>
        <Bloque ancho={88} alto={24} />
        <View style={styles.chips}>
          <Bloque ancho={76} alto={26} />
          <Bloque ancho={30} alto={30} radio={15} />
        </View>
      </View>
      <View style={styles.filaSalida}>
        <View style={styles.calendario}>
          <Bloque ancho={22} alto={8} />
          <Bloque ancho={30} alto={16} radio={5} />
          <Bloque ancho={18} alto={7} />
        </View>
        <View style={styles.datosSalida}>
          <Bloque ancho={78} alto={9} />
          <Bloque ancho={94} alto={18} radio={5} />
          <Bloque ancho="82%" alto={12} radio={5} />
        </View>
      </View>
      <View style={styles.divisor} />
      <View style={styles.resumenEstado}>
        <View style={styles.iconoEstado}>
          <Bloque ancho={12} alto={12} radio={6} />
        </View>
        <View style={styles.detalleEstado}>
          <Bloque ancho="76%" alto={10} radio={5} />
          <Bloque ancho="52%" alto={8} radio={4} />
        </View>
      </View>
      <View style={styles.pieConductor}>
        <View style={styles.avatar} />
        <View style={styles.datosConductor}>
          <Bloque ancho="58%" alto={11} radio={5} />
          <Bloque ancho="42%" alto={8} radio={4} />
        </View>
        <Bloque ancho={66} alto={26} radio={9} />
      </View>
    </View>
  );
}

export function SkeletonTarjetaReserva(props: Props) {
  return (
    <SkeletonFrame etiqueta="Cargando reserva">
      <TarjetaReservaPlaceholder {...props} />
    </SkeletonFrame>
  );
}

interface ListaProps {
  cantidad?: number;
}

/** Lista de placeholders con la misma jerarquía visual que las reservas del pasajero. */
export function SkeletonListaReservas({ cantidad = 2 }: ListaProps) {
  const total = Number.isFinite(cantidad) ? Math.max(1, Math.min(4, Math.floor(cantidad))) : 2;
  return (
    <SkeletonFrame etiqueta="Cargando reservas">
      <View style={styles.lista}>
        {Array.from({ length: total }, (_, indice) => (
          <TarjetaReservaPlaceholder key={indice} testID={`skeleton-tarjeta-reserva-${indice + 1}`} />
        ))}
      </View>
    </SkeletonFrame>
  );
}

const styles = StyleSheet.create({
  lista: { width: '100%', gap: spacing.xs, marginTop: spacing.xs },
  tarjeta: {
    width: '100%',
    padding: spacing.smPlus,
    marginBottom: spacing.xs,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  bloque: { backgroundColor: colors.border, opacity: 0.8 },
  filaSuperior: {
    minHeight: 30,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  chips: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  filaSalida: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingTop: 9, paddingBottom: 7 },
  calendario: {
    width: 48,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: 12,
    backgroundColor: colors.neutralSoftBg,
  },
  datosSalida: { flex: 1, minWidth: 0, gap: 6 },
  divisor: { borderTopWidth: 1, borderColor: colors.border, marginTop: 6, marginBottom: 8 },
  resumenEstado: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: 13,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.neutralSoftBg,
  },
  iconoEstado: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: colors.surface,
  },
  detalleEstado: { flex: 1, minWidth: 0, gap: 5 },
  pieConductor: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: 6,
    paddingTop: 7,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  avatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.border },
  datosConductor: { flex: 1, minWidth: 0, gap: 5 },
});
