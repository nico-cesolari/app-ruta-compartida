// Archivo: mobile/src/presentation/components/reservas/PasoAcompanantesReserva.tsx
import type { Dispatch, SetStateAction } from 'react';
import { Pressable, Switch, Text, TextInput, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/theme';
import type { Ride } from '../../../modules/viajes';
import { Icono } from '../Icono';

interface Props {
  viaje: Ride | null;
  viajaConMascota: boolean;
  setViajaConMascota: Dispatch<SetStateAction<boolean>>;
  detalleMascotas: string;
  setDetalleMascotas: Dispatch<SetStateAction<string>>;
  viajaConBebe: boolean;
  setViajaConBebe: Dispatch<SetStateAction<boolean>>;
  detalleBebes: string;
  setDetalleBebes: Dispatch<SetStateAction<string>>;
  confirmoCondicionesBebe: boolean;
  setConfirmoCondicionesBebe: Dispatch<SetStateAction<boolean>>;
  enviando: boolean;
  onFocusDescripcion?: () => void;
}

/** Presenta solo las condiciones de acompañantes que admite el viaje. */
export function PasoAcompanantesReserva({
  viaje,
  viajaConMascota,
  setViajaConMascota,
  detalleMascotas,
  setDetalleMascotas,
  viajaConBebe,
  setViajaConBebe,
  detalleBebes,
  setDetalleBebes,
  confirmoCondicionesBebe,
  setConfirmoCondicionesBebe,
  enviando,
  onFocusDescripcion,
}: Props) {
  const estiloTarjeta = {
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  };
  const estiloCampo = {
    minHeight: 76,
    textAlignVertical: 'top' as const,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    color: colors.ink,
    backgroundColor: colors.background,
    fontSize: 13,
    lineHeight: 18,
  };

  return (
    <View style={{ gap: spacing.md, paddingVertical: spacing.sm }}>
      <View style={{ gap: 4 }}>
        <Text style={{ color: colors.ink, fontSize: 18, fontWeight: '800' }}>
          Acompañantes
        </Text>
        <Text style={{ color: colors.textMuted, fontSize: 13, lineHeight: 18 }}>
          Indicá si vas a viajar con una mascota o un bebé para que el conductor pueda organizar el espacio.
        </Text>
      </View>

      {viaje?.aceptaMascotas ? (
        <View style={estiloTarjeta}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <View style={{
              width: 38, height: 38, borderRadius: 12,
              backgroundColor: colors.primarySoft,
              alignItems: 'center', justifyContent: 'center',
            }}>
              <Icono nombre="heart" tamano={18} color={colors.primaryDark} />
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '700' }}>
                Viajo con mascota
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 12, lineHeight: 17 }}>
                {viaje.condicionesMascotas?.trim() || 'El conductor acepta mascotas. Indicá el tipo y tamaño.'}
              </Text>
            </View>
            <Switch
              value={viajaConMascota}
              onValueChange={setViajaConMascota}
              disabled={enviando}
              trackColor={{ true: colors.primary }}
              accessibilityLabel="Viajo con mascota"
            />
          </View>
          {viajaConMascota ? (
            <View style={{ gap: spacing.xs }}>
              <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700' }}>
                Contanos cómo viajará
              </Text>
              <TextInput
                value={detalleMascotas}
                onChangeText={setDetalleMascotas}
                placeholder="Ej.: perro pequeño en transportadora"
                placeholderTextColor={colors.textMuted}
                maxLength={400}
                multiline
                editable={!enviando}
                onFocus={onFocusDescripcion}
                style={estiloCampo}
                accessibilityLabel="Detalles de la mascota"
              />
              <Text style={{ color: colors.textMuted, fontSize: 11 }}>
                Incluí el tipo, tamaño y cualquier necesidad especial.
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {viaje?.aceptaBebes ? (
        <View style={estiloTarjeta}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <View style={{
              width: 38, height: 38, borderRadius: 12,
              backgroundColor: colors.primarySoft,
              alignItems: 'center', justifyContent: 'center',
            }}>
              <Icono nombre="users" tamano={18} color={colors.primaryDark} />
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text style={{ color: colors.ink, fontSize: 14, fontWeight: '700' }}>
                Viajo con bebé (0 a 2 años)
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 12, lineHeight: 17 }}>
                {viaje.condicionesBebes?.trim() || 'Coordiná previamente el espacio y el sistema de retención infantil.'}
              </Text>
            </View>
            <Switch
              value={viajaConBebe}
              onValueChange={valor => {
                setViajaConBebe(valor);
                if (!valor) setConfirmoCondicionesBebe(false);
              }}
              disabled={enviando}
              trackColor={{ true: colors.primary }}
              accessibilityLabel="Viajo con bebé"
            />
          </View>
          {viajaConBebe ? (
            <View style={{ gap: spacing.sm }}>
              <View style={{ gap: spacing.xs }}>
                <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700' }}>
                  Datos del bebé
                </Text>
                <TextInput
                  value={detalleBebes}
                  onChangeText={setDetalleBebes}
                  placeholder="Edad, sillita infantil u otras necesidades (opcional)"
                  placeholderTextColor={colors.textMuted}
                  maxLength={400}
                  multiline
                  editable={!enviando}
                  onFocus={onFocusDescripcion}
                  style={estiloCampo}
                  accessibilityLabel="Detalles del bebé"
                />
              </View>
              <Pressable
                accessibilityRole="checkbox"
                accessibilityLabel="Confirmo que coordiné el espacio y el sistema de retención infantil para el bebé"
                accessibilityState={{ checked: confirmoCondicionesBebe, disabled: enviando }}
                disabled={enviando}
                onPress={() => setConfirmoCondicionesBebe(actual => !actual)}
                style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, paddingVertical: spacing.xs }}
              >
                <Icono
                  nombre={confirmoCondicionesBebe ? 'check-square' : 'square'}
                  tamano={18}
                  color={confirmoCondicionesBebe ? colors.primaryDark : colors.textMuted}
                />
                <Text style={{ flex: 1, color: colors.text, fontSize: 12, lineHeight: 17 }}>
                  Confirmo que coordiné con el conductor el espacio y el sistema de retención infantil adecuado.
                </Text>
              </Pressable>
              <Text style={{ color: colors.textMuted, fontSize: 11, lineHeight: 16 }}>
                El bebé se declara como acompañante y no recibe un asiento automáticamente. Si necesita una plaza propia, coordiná la asignación con el conductor.
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
