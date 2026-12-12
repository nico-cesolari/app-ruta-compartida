// Archivo: mobile/src/presentation/screens/PantallaRoles.tsx
/** Permite administrar el acceso de pasajero; la habilitación del conductor tiene pantalla propia. */
import React, { useEffect, useRef } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { colors } from '../../core/theme/theme';
import { Encabezado } from '../components/Encabezado';
import { ScreenContainer } from '../components/ScreenContainer';
import { Icono } from '../components/Icono';
import { useDialogosAplicacion } from '../hooks/useDialogosAplicacion';
import { SkeletonRol } from '../components/SkeletonContenido';
import { ErrorBanner } from '../components/errors/BannerError';
import { useServiciosRoles } from '../hooks/useServiciosRoles';
import { useAltaConductor } from '../hooks/useAltaConductor';
import { styles } from '../styles/PantallaRoles.styles';
import type { RolViajes } from '../../data/datasources/ViajesApi';

interface Props {
  onVolver: () => void;
  onRolesActualizados: (roles: RolViajes[]) => void;
}

export function RolesScreen({ onVolver, onRolesActualizados }: Props) {
  const servicios = useServiciosRoles();
  const { alertar, renderDialogo, renderToast } = useDialogosAplicacion();
  const {
    roles,
    cambiar,
    cargando,
    cargaInicialFinalizada,
    errorCarga,
    recargar,
    guardando,
  } = useAltaConductor({ servicios, alertar });
  const rolesAnterioresRef = useRef<string | null>(null);
  const pasajeroEsUltimoRol = roles.includes('pasajero') && !roles.includes('conductor');

  /** Propaga cambios confirmados sin tratar la hidratación inicial como una edición. */
  useEffect(() => {
    if (!cargaInicialFinalizada) return;
    const claveRoles = [...roles].sort().join('|');
    if (rolesAnterioresRef.current === null) {
      rolesAnterioresRef.current = claveRoles;
      return;
    }
    if (rolesAnterioresRef.current === claveRoles) return;
    rolesAnterioresRef.current = claveRoles;
    onRolesActualizados(roles);
  }, [cargaInicialFinalizada, onRolesActualizados, roles]);

  return (
    <ScreenContainer>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          contentContainerStyle={styles.contenido}
        >
          <Encabezado
            titulo="Roles y permisos"
            subtitulo="Administrá tu acceso como pasajero. La habilitación de conductor se gestiona por separado."
            onVolver={onVolver}
          />
          <Text style={styles.etiquetaGrupoRoles}>ROL DE PASAJERO</Text>
          {cargando && !cargaInicialFinalizada ? <SkeletonRol titulo="Pasajero" /> : (
            <>
              {errorCarga ? <ErrorBanner mensaje={errorCarga} accionTitulo="Reintentar" onAccion={() => { void recargar(); }} /> : null}
              <View style={[styles.tarjeta, roles.includes('pasajero') && styles.seleccionada]}>
                <View style={styles.tarjetaContenido}>
                  <View style={styles.tarjetaCabecera}>
                    <View style={styles.rolIdentidad}>
                      <View style={styles.rolIconoPasajero}>
                        <Icono nombre="user" tamano={20} color={colors.primaryDark} />
                      </View>
                      <Pressable
                        accessibilityRole="checkbox"
                        accessibilityLabel={pasajeroEsUltimoRol
                          ? 'Pasajero es tu único rol activo'
                          : roles.includes('pasajero') ? 'Deshabilitar rol pasajero' : 'Habilitar rol pasajero'}
                        accessibilityState={{ checked: roles.includes('pasajero'), disabled: cargando || guardando || pasajeroEsUltimoRol }}
                        disabled={cargando || guardando || pasajeroEsUltimoRol}
                        onPress={() => { void cambiar(); }}
                        style={styles.rolTituloTocable}
                      >
                        <Text style={styles.titulo}>Pasajero</Text>
                        <Text style={styles.rolSubtitulo}>Encontrá viajes y reservá tu lugar</Text>
                      </Pressable>
                      <View
                        style={[styles.estadoRolPill, roles.includes('pasajero') ? styles.estadoRolPillActivo : styles.estadoRolPillInactivo]}
                        accessibilityRole="text"
                        accessibilityLabel={roles.includes('pasajero') ? 'Rol pasajero habilitado' : 'Rol pasajero no habilitado'}
                      >
                        <Text style={[styles.estadoRolPillTexto, roles.includes('pasajero') ? styles.estadoRolPillTextoActivo : styles.estadoRolPillTextoInactivo]}>
                          {roles.includes('pasajero') ? 'HABILITADO' : 'INACTIVO'}
                        </Text>
                      </View>
                    </View>
                    <Switch
                      value={roles.includes('pasajero')}
                      onValueChange={() => { void cambiar(); }}
                      disabled={cargando || guardando || pasajeroEsUltimoRol}
                      trackColor={{ true: colors.primaryAction }}
                      thumbColor={colors.onPrimary}
                      accessibilityLabel="Rol pasajero"
                      accessibilityHint={pasajeroEsUltimoRol
                        ? 'No podés desactivar tu único rol activo.'
                        : 'Activa o desactiva la posibilidad de buscar y reservar viajes.'}
                      accessibilityState={{ checked: roles.includes('pasajero'), disabled: cargando || guardando || pasajeroEsUltimoRol }}
                    />
                  </View>
                  <Text style={styles.detalle}>
                    Buscá recorridos, elegí asientos para vos o tus acompañantes, coordiná con el conductor y seguí tu viaje.
                  </Text>
                  <Text style={styles.ayudaRolPasajero}>
                    {pasajeroEsUltimoRol
                      ? 'Pasajero es tu único rol activo. Primero habilitá Conductor para poder desactivarlo.'
                      : roles.includes('conductor')
                        ? 'Podés desactivar Pasajero mientras mantengas Conductor habilitado.'
                        : 'La habilitación de Conductor se inicia desde Tus atajos, en la sección Conductor.'}
                  </Text>
                </View>
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
      {renderDialogo}
      {renderToast}
    </ScreenContainer>
  );
}
