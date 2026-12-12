// Archivo: mobile/src/modules/reservas/presentation/components/BusquedaReservas.tsx
import React, { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { colors } from '../../../../core/theme/design-system';
import { Icono } from '../../../../presentation/components/Icono';
import { styles } from '../styles/Reservas.styles';
import { useIdioma } from '../../../../presentation/context/IdiomaContext';

interface Props {
  visible: boolean;
  value: string;
  placeholder: string;
  accessibilityLabel: string;
  accessibilityHint: string;
  onChange: (texto: string) => void;
  onClear: () => void;
}

/** Búsqueda plegable para dar prioridad al listado y conservar el filtro aplicado. */
export function BusquedaReservas({
  visible,
  value,
  placeholder,
  accessibilityLabel,
  accessibilityHint,
  onChange,
  onClear,
}: Props) {
  const { t } = useIdioma();
  const [expandida, setExpandida] = useState(false);

  if (!visible) return null;

  if (!expandida) {
    return (
      <View style={styles.busquedaActividadPlegada}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={value.trim() ? t('home.showAppliedReservationSearch').replace('{value}', value) : placeholder}
          accessibilityHint={t('home.openReservationSearchHint')}
          accessibilityState={{ expanded: false }}
          onPress={() => setExpandida(true)}
          style={({ pressed }) => [styles.busquedaActividadAbrir, pressed && styles.busquedaActividadPresionada]}
        >
          <Icono nombre="search" tamano={17} color={colors.primaryDark} />
          <Text style={styles.busquedaActividadAbrirTexto} numberOfLines={1}>
            {value.trim() ? t('home.showAppliedReservationSearch').replace('{value}', value) : placeholder}
          </Text>
        </Pressable>
        {value.trim() ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('home.clearReservationSearch')}
            accessibilityHint={t('home.clearCollapsedSearchHint')}
            hitSlop={8}
            onPress={onClear}
            style={styles.busquedaActividadLimpiar}
          >
            <Icono nombre="x" tamano={17} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.busquedaActividad}>
      <Icono nombre="search" tamano={18} color={colors.textMuted} />
      <TextInput
        autoFocus
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        returnKeyType="search"
        maxLength={100}
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        clearButtonMode="never"
        underlineColorAndroid="transparent"
        style={styles.busquedaActividadInput}
      />
      {value.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('home.clearReservationSearch')}
          accessibilityHint={t('home.clearExpandedSearchHint')}
          hitSlop={8}
          onPress={onClear}
          style={styles.busquedaActividadLimpiar}
        >
          <Icono nombre="x" tamano={17} color={colors.textMuted} />
        </Pressable>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('home.hideReservationSearch')}
        accessibilityHint={t('home.hideReservationSearchHint')}
        accessibilityState={{ expanded: true }}
        hitSlop={8}
        onPress={() => setExpandida(false)}
        style={styles.busquedaActividadLimpiar}
      >
        <Icono nombre="x" tamano={17} color={colors.primaryDark} />
      </Pressable>
    </View>
  );
}
