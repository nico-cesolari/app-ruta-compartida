// Archivo: mobile/src/presentation/components/reservas/SelectorMotivoViajeReserva.tsx
import { Pressable, Text, TextInput, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/theme';
import type { MotivoViajeReserva } from '../../../modules/reservas/domain/SolicitudReserva';
import { Icono, type NombreIcono } from '../Icono';

interface Props {
  value: MotivoViajeReserva | null;
  onChange: (motivo: MotivoViajeReserva) => void;
  detalleOtro: string;
  onChangeDetalleOtro: (detalle: string) => void;
}

const OPCIONES: { valor: MotivoViajeReserva; etiqueta: string; icono: NombreIcono }[] = [
  { valor: 'trabajo', etiqueta: 'Trabajo', icono: 'briefcase' },
  { valor: 'deporte', etiqueta: 'Deporte', icono: 'activity' },
  { valor: 'conciertos', etiqueta: 'Concierto', icono: 'music' },
  { valor: 'estudiantes', etiqueta: 'Estudiante', icono: 'book-open' },
  { valor: 'visitas', etiqueta: 'Visita', icono: 'users' },
  { valor: 'vacaciones', etiqueta: 'Vacaciones', icono: 'sun' },
  { valor: 'medico', etiqueta: 'Médico', icono: 'heart' },
  { valor: 'otro', etiqueta: 'Otro', icono: 'edit-3' },
];

/** Selección vertical y obligatoria del motivo asociado a esta solicitud concreta. */
export function SelectorMotivoViajeReserva({
  value,
  onChange,
  detalleOtro,
  onChangeDetalleOtro,
}: Props) {
  return (
    <View style={{ gap: spacing.sm, paddingVertical: spacing.md }}>
      <View style={{ gap: 3 }}>
        <Text style={{ color: colors.ink, fontSize: 16, fontWeight: '800' }}>¿Cuál es el motivo de tu viaje?</Text>
        <Text style={{ color: colors.textMuted, fontSize: 12, lineHeight: 17 }}>
          Esta información se comparte con el conductor para darle contexto a tu solicitud.
        </Text>
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel="Motivo del viaje" style={{ gap: spacing.xs }}>
        {OPCIONES.map(opcion => {
          const seleccionado = value === opcion.valor;
          return (
            <View key={opcion.valor} style={{ gap: spacing.xs }}>
              <Pressable
                accessibilityRole="radio"
                accessibilityLabel={opcion.etiqueta}
                accessibilityState={{ checked: seleccionado }}
                onPress={() => onChange(opcion.valor)}
                style={({ pressed }) => ({
                  minHeight: 52,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing.md,
                  paddingHorizontal: spacing.md,
                  paddingVertical: spacing.sm,
                  borderRadius: radius.md,
                  borderWidth: 1,
                  borderColor: seleccionado ? colors.primaryAction : colors.border,
                  backgroundColor: seleccionado ? colors.primarySoft : colors.surface,
                  opacity: pressed ? 0.78 : 1,
                })}
              >
                <Icono nombre={opcion.icono} tamano={18} color={seleccionado ? colors.primaryDark : colors.textMuted} />
                <Text style={{ flex: 1, color: seleccionado ? colors.primaryDark : colors.text, fontSize: 13, fontWeight: seleccionado ? '800' : '600' }}>
                  {opcion.etiqueta}
                </Text>
                <Icono nombre={seleccionado ? 'check-circle' : 'circle'} tamano={19} color={seleccionado ? colors.primaryAction : colors.textMuted} />
              </Pressable>
              {opcion.valor === 'otro' && seleccionado ? (
                <TextInput
                  accessibilityLabel="Describí el motivo de tu viaje"
                  value={detalleOtro}
                  onChangeText={onChangeDetalleOtro}
                  placeholder="Contanos cuál es el motivo de tu viaje"
                  placeholderTextColor={colors.textMuted}
                  maxLength={160}
                  multiline
                  textAlignVertical="top"
                  returnKeyType="done"
                  style={{
                    minHeight: 88,
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.sm,
                    borderRadius: radius.md,
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: colors.surface,
                    color: colors.text,
                    fontSize: 13,
                    lineHeight: 19,
                  }}
                />
              ) : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}
