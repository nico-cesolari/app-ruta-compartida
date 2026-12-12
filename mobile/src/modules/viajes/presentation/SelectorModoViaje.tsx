// Archivo: mobile/src/modules/viajes/presentation/SelectorModoViaje.tsx
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius, spacing } from '../../../core/theme/theme';
import { Icono } from '../../../presentation/components/Icono';
import { useIdioma } from '../../../presentation/context/IdiomaContext';

export type ModoViaje = 'pasajero' | 'conductor';

interface Props {
  rolesHabilitados: readonly ModoViaje[];
  modoActivo: ModoViaje;
  cargando?: boolean;
  onCambiar: (modo: ModoViaje) => void;
}

/** Cambiador compacto de contexto: el candado indica visualmente los roles no habilitados. */
export function SelectorModoViaje({
  rolesHabilitados,
  modoActivo,
  cargando = false,
  onCambiar,
}: Props) {
  const { t } = useIdioma();
  const opciones: { modo: ModoViaje; titulo: string; icono: 'user' | 'car' }[] = [
    { modo: 'pasajero', titulo: t('roles.passenger'), icono: 'user' },
    { modo: 'conductor', titulo: t('roles.driver'), icono: 'car' },
  ];

  return (
    <View testID="selector-modo-viaje-grupo" style={styles.grupo}>
      <View
        style={styles.contenedor}
        accessibilityRole="tablist"
        accessibilityLabel={t('roles.modeLabel')}
      >
        {opciones.map(opcion => {
          const habilitado = rolesHabilitados.includes(opcion.modo);
          const seleccionado = modoActivo === opcion.modo;
          const etiquetaVisible = opcion.titulo.replace(/^Modo\s+/i, '');
          const tituloVisible = etiquetaVisible.charAt(0).toLocaleUpperCase('es-AR') + etiquetaVisible.slice(1);
          return (
            <Pressable
              key={opcion.modo}
              accessibilityRole="tab"
              accessibilityLabel={habilitado
                ? opcion.titulo
                : t('roles.driverLockedLabel')}
              accessibilityHint={habilitado
                ? opcion.modo === 'pasajero' ? t('roles.switchPassengerHint') : t('roles.switchDriverHint')
                : t('roles.driverLockedHint')}
              accessibilityState={{ selected: seleccionado, disabled: cargando }}
              disabled={cargando}
              hitSlop={4}
              onPress={() => onCambiar(opcion.modo)}
              style={({ pressed }) => [
                styles.opcion,
                seleccionado && styles.opcionActiva,
                pressed && !cargando && styles.opcionPresionada,
              ]}
            >
              <Icono nombre={opcion.icono} tamano={15} color={seleccionado ? colors.onPrimary : colors.textMuted} />
              <Text style={[styles.texto, seleccionado && styles.textoActivo]}>
                {tituloVisible}
              </Text>
              {!habilitado ? (
                <Icono nombre="lock" tamano={14} color={seleccionado ? colors.onPrimary : colors.textMuted} />
              ) : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grupo: { width: '100%', alignItems: 'flex-start', marginBottom: 0 },
  contenedor: {
    width: 260,
    maxWidth: '100%',
    alignSelf: 'flex-start',
    flexDirection: 'row',
    padding: 3,
    gap: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoftSurface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  opcion: {
    minHeight: 44,
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.pill,
  },
  opcionActiva: {
    backgroundColor: colors.primaryAction,
    shadowColor: colors.primaryDark,
    shadowOpacity: 0.12,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  opcionPresionada: { opacity: 0.78, transform: [{ scale: 0.985 }] },
  texto: { color: colors.textMuted, fontSize: 13, fontWeight: '700' },
  textoActivo: { color: '#FFFFFF' },
});
