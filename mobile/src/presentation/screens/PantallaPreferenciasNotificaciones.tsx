/**
 * Archivo: mobile/src/presentation/screens/PantallaPreferenciasNotificaciones.tsx
 * para que sirve? Centraliza los permisos de notificaciones de este dispositivo.
 * que hace? Consulta el permiso, permite activarlo y deriva a los ajustes del sistema.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { AppState, BackHandler, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { fontSize, radius, spacing } from '../../core/theme/theme';
import { Encabezado } from '../components/Encabezado';
import { Icono } from '../components/Icono';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { Tarjeta } from '../components/Tarjeta';
import { useTema } from '../context/TemaContext';
import { useIdioma } from '../context/IdiomaContext';
import { useServiciosConfiguracion } from '../hooks/useServiciosConfiguracion';
import { registrarTokenPush } from '../utils/notificacionesPush';

type EstadoPermiso = 'consultando' | 'concedido' | 'pendiente' | 'bloqueado' | 'noDisponible';

interface Props {
  onVolver: () => void;
}

/** Permite administrar el permiso de notificaciones sin duplicarlo en Configuración. */
export function PreferenciasNotificacionesScreen({ onVolver }: Props) {
  const servicios = useServiciosConfiguracion();
  const { palette } = useTema();
  const { t } = useIdioma();
  const [estado, setEstado] = useState<EstadoPermiso>('consultando');
  const [activando, setActivando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Consulta el permiso nuevamente al volver desde los ajustes del sistema. */
  const actualizarEstado = useCallback(async () => {
    try {
      setEstado(await servicios.consultarPermisoNotificaciones());
    } catch {
      setEstado('noDisponible');
    }
  }, [servicios]);

  useEffect(() => {
    let vigente = true;
    void servicios.consultarPermisoNotificaciones().then(valor => {
      if (vigente) setEstado(valor);
    }).catch(() => {
      if (vigente) setEstado('noDisponible');
    });
    const suscripcion = AppState.addEventListener('change', valor => {
      if (valor === 'active') void actualizarEstado();
    });
    return () => {
      vigente = false;
      suscripcion.remove();
    };
  }, [actualizarEstado, servicios]);

  useEffect(() => {
    const suscripcion = BackHandler.addEventListener('hardwareBackPress', () => {
      onVolver();
      return true;
    });
    return () => suscripcion.remove();
  }, [onVolver]);

  /** Solicita el permiso o abre los ajustes del sistema si ya fue bloqueado. */
  const gestionarNotificaciones = async () => {
    if (activando) return;
    setActivando(true);
    setError(null);
    try {
      if (estado === 'noDisponible') {
        await actualizarEstado();
        return;
      }
      if (estado === 'bloqueado') {
        await Linking.openSettings();
        return;
      }
      await registrarTokenPush();
      const actualizado = await servicios.consultarPermisoNotificaciones();
      setEstado(actualizado);
      if (actualizado !== 'concedido') {
        throw new Error(t('notifications.permissionError'));
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('notifications.activationError'));
    } finally {
      setActivando(false);
    }
  };

  const tituloEstado = estado === 'concedido'
    ? t('notifications.enabled')
    : t('notifications.disabled');
  const descripcionEstado = estado === 'concedido'
    ? t('notifications.enabledDescription')
    : estado === 'bloqueado'
      ? t('notifications.blockedDescription')
      : estado === 'noDisponible'
        ? t('notifications.unavailable')
        : t('notifications.disabledDescription');
  const tituloBoton = estado === 'consultando'
    ? t('notifications.checking')
    : activando
      ? t('notifications.settingUp')
      : estado === 'concedido'
        ? t('notifications.refresh')
        : estado === 'bloqueado'
          ? t('notifications.openSettings')
          : estado === 'noDisponible'
            ? 'Reintentar consulta'
            : t('notifications.activate');

  return (
    <ScreenContainer>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.contenido}>
        <Encabezado
          titulo={t('notifications.title')}
          subtitulo={t('notifications.subtitle')}
          onVolver={onVolver}
        />
        <Tarjeta style={[styles.tarjeta, { backgroundColor: palette.surface }]}>
          <View style={styles.fila}>
            <View style={[styles.iconoFila, { backgroundColor: palette.primarySoft }]}>
              <Icono nombre="bell" tamano={20} color={typeof palette.primary === 'string' ? palette.primary : '#F26A1B'} />
            </View>
            <View style={styles.textos}>
              <Text style={[styles.titulo, { color: palette.ink }]}>{tituloEstado}</Text>
              <Text style={[styles.detalle, { color: palette.textMuted }]}>{descripcionEstado}</Text>
            </View>
          </View>
          {error ? <Text style={[styles.ayuda, { color: palette.warning }]}>{error}</Text> : null}
          <PrimaryButton
            titulo={tituloBoton}
            onPress={() => { void gestionarNotificaciones(); }}
            cargando={activando || estado === 'consultando'}
            deshabilitado={activando || estado === 'consultando'}
          />
        </Tarjeta>
      </ScrollView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  contenido: { paddingBottom: spacing.xl },
  tarjeta: { padding: spacing.lg, marginBottom: spacing.lg },
  fila: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  iconoFila: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  textos: { flex: 1, minWidth: 0 },
  titulo: { fontSize: fontSize.md, fontWeight: '700' },
  detalle: { fontSize: 13, lineHeight: 19, marginTop: 4 },
  ayuda: { fontSize: 12, lineHeight: 17, marginTop: spacing.md },
});
