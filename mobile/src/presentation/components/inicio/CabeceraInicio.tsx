// Archivo: mobile/src/presentation/components/inicio/CabeceraInicio.tsx
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors, spacing } from '../../../core/theme/theme';
import type { RolViajes } from '../../../data/datasources/ViajesApi';
import { SelectorModoViaje } from '../../../modules/viajes';
import { useIdioma } from '../../context/IdiomaContext';
import { Encabezado } from '../Encabezado';
import { BotonVolver } from '../BotonVolver';

interface Props {
  rolesHabilitados: RolViajes[];
  modoActivo: 'pasajero' | 'conductor';
  rolesCargando: boolean;
  onCambiarModo: (rol: 'pasajero' | 'conductor') => void;
  onRolBloqueado?: (rol: 'pasajero' | 'conductor') => void;
  primerNombre: string;
  esPasajero: boolean;
  notificacionesNuevas: number;
  busquedaAbierta?: boolean;
  onVolverBuscador?: () => void;
  onAbrirNotificaciones: () => void;
}

/** Cabecera de Viajes: acceso compacto para volver al modo pasajero, saludo y avisos. */
export function CabeceraInicio({
  rolesHabilitados,
  modoActivo,
  rolesCargando,
  onCambiarModo,
  onRolBloqueado,
  primerNombre,
  esPasajero,
  notificacionesNuevas,
  busquedaAbierta = false,
  onVolverBuscador,
  onAbrirNotificaciones,
}: Props) {
  const { t } = useIdioma();
  const modoPasajeroActivo = modoActivo === 'pasajero' && esPasajero;
  const hayNotificaciones = notificacionesNuevas > 0;
  const contador = notificacionesNuevas > 99 ? '99+' : String(notificacionesNuevas);

  if (busquedaAbierta) {
    return (
      <View testID="saludo-fila-inicio" style={styles.encabezadoBusqueda}>
        <Encabezado
          titulo="Buscá tu viaje"
          subtitulo="Encontrá un viaje que se adapte a tu recorrido."
          onVolver={onVolverBuscador}
        />
      </View>
    );
  }

  return (
    <View>
      {!busquedaAbierta ? (
      <SelectorModoViaje
        rolesHabilitados={rolesHabilitados}
        modoActivo={modoActivo}
        cargando={rolesCargando}
        onCambiar={onCambiarModo}
        onRolBloqueado={onRolBloqueado}
      />
      ) : null}
      <View testID="saludo-fila-inicio" style={styles.saludoFila}>
        {busquedaAbierta && onVolverBuscador ? (
          <BotonVolver
            onPress={onVolverBuscador}
            accessibilityLabel="Volver a los atajos"
          />
        ) : null}
        <View style={styles.saludoTextos}>
          <Text style={styles.saludo}>
            {busquedaAbierta
              ? 'Buscá tu viaje'
              : modoPasajeroActivo
                ? `${t('home.greetingPrefix')} ${primerNombre}`
                : t('home.driverHomeTitle')}
          </Text>
          {!busquedaAbierta ? (
            <Text style={styles.subtitulo}>
              {modoPasajeroActivo ? t('home.passengerSearchSubtitle') : t('home.driverHomeSubtitle')}
            </Text>
          ) : null}
        </View>
        <View style={styles.acciones}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              hayNotificaciones
                ? t('nav.notificationsUnread').replace('{count}', String(notificacionesNuevas))
                : t('nav.notifications')
            }
            hitSlop={6}
            accessibilityHint="Abrir la bandeja de notificaciones."
            onPress={onAbrirNotificaciones}
            style={({ pressed }) => [styles.botonCircular, pressed && styles.botonPresionado]}
          >
            <Svg width={24} height={24} viewBox="0 0 24 24" pointerEvents="none">
              <Path
                d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"
                fill="none"
                stroke={colors.ink}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <Path d="M10 21h4" fill="none" stroke={colors.ink} strokeWidth={2} strokeLinecap="round" />
            </Svg>
            {hayNotificaciones ? (
              <View style={[styles.contador, notificacionesNuevas > 9 && styles.contadorVarios]}>
                <Text style={styles.contadorTexto}>{contador}</Text>
              </View>
            ) : null}
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  saludoFila: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.xs,
    marginTop: 5,
    paddingHorizontal: spacing.xs,
    paddingTop: 0,
    paddingBottom: 0,
  },
  saludoTextos: { flex: 1, minWidth: 0, justifyContent: 'center', gap: 4 },
  saludo: {
    color: colors.ink,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700',
    letterSpacing: -0.55,
  },
  subtitulo: {
    color: colors.textMuted,
    fontSize: 14,
    lineHeight: 19,
    fontWeight: '500',
  },
  encabezadoBusqueda: { marginHorizontal: spacing.sm },
  acciones: { flexDirection: 'row', alignItems: 'center' },
  botonCircular: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    borderRadius: 24,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  botonPresionado: { opacity: 0.76, transform: [{ scale: 0.96 }] },
  contador: {
    position: 'absolute',
    top: -1,
    right: -2,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.primaryAction,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1,
    borderColor: colors.surface,
  },
  contadorVarios: { minWidth: 24 },
  contadorTexto: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    lineHeight: 15,
    textAlign: 'center',
    includeFontPadding: false,
  },
});
