// Archivo: mobile/src/presentation/screens/PantallaHabilitacionConductor.tsx
/** Gestiona la licencia y la habilitación del rol Conductor en una pantalla independiente. */
import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, Switch, Text, View } from 'react-native';
import { colors } from '../../core/theme/theme';
import { Encabezado } from '../components/Encabezado';
import { ScreenContainer } from '../components/ScreenContainer';
import { Icono } from '../components/Icono';
import { useDialogosAplicacion } from '../hooks/useDialogosAplicacion';
import { BotonAccion } from '../components/BotonAccion';
import { SkeletonRol } from '../components/SkeletonContenido';
import { ErrorBanner } from '../components/errors/BannerError';
import { useServiciosRoles } from '../hooks/useServiciosRoles';
import { useAltaConductor } from '../hooks/useAltaConductor';
import { AltaConductorWizard } from '../components/AltaConductorWizard';
import { EstadoLicenciaConductor } from '../components/EstadoLicenciaConductor';
import { styles } from '../styles/PantallaRoles.styles';
import { licenciaVigente } from '../utils/ReglasAltaConductor';
import type { RolViajes } from '../../data/datasources/ViajesApi';

interface Props {
  onVolver: () => void;
  onRolesActualizados: (roles: RolViajes[]) => void;
}

export function HabilitacionConductorScreen({ onVolver, onRolesActualizados }: Props) {
  const servicios = useServiciosRoles();
  const { alertar, preguntar, renderDialogo, renderToast } = useDialogosAplicacion();
  const alta = useAltaConductor({ servicios, alertar });
  const {
    roles,
    cargando,
    cargaInicialFinalizada,
    errorCarga,
    recargar,
    guardando,
    validandoLicencia,
    licencia,
    panelAlta,
    pasoAlta,
    errorAlta,
    imagenLicencia,
    consentimientoAnalisisIA,
    setConsentimientoAnalisisIA,
    gestionarConductor,
    elegirLicenciaConducir,
    continuarLicencia,
    completarAltaConductor,
    volverPaso,
    cancelarAlta,
    preparar,
    validarLicenciaDeshabilitado,
  } = alta;
  const rolesAnterioresRef = useRef<string | null>(null);
  const conductorActivo = roles.includes('conductor');
  const conductorEsUltimoRol = conductorActivo && !roles.includes('pasajero');

  const reemplazarLicencia = async () => {
    const confirmado = await preguntar(
      'Reemplazar licencia de conducir',
      'Al enviar un nuevo documento se reinicia la revisión anterior. Si tu rol Conductor estaba habilitado, quedará suspendido hasta que la nueva licencia sea aprobada.',
      'Continuar',
    );
    if (confirmado) preparar();
  };

  /** Propaga cambios confirmados para sincronizar el modo activo de la aplicación. */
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
            titulo="Habilitación de conductor"
            subtitulo="Verificá tu licencia y administrá el acceso para publicar y gestionar viajes."
            onVolver={onVolver}
          />
          {cargando && !cargaInicialFinalizada ? <SkeletonRol titulo="Conductor" /> : (
            <>
              {errorCarga ? <ErrorBanner mensaje={errorCarga} accionTitulo="Reintentar" onAccion={() => { void recargar(); }} /> : null}
              <View style={[styles.tarjeta, conductorActivo && styles.seleccionada]}>
                <View style={styles.tarjetaContenido}>
                  <View style={styles.tarjetaCabecera}>
                    <View style={styles.rolIdentidad}>
                      <View style={styles.rolIconoConductor}>
                        <Icono nombre="conductor-cinturon" tamano={23} color={colors.primaryDark} />
                      </View>
                      <View style={styles.rolTituloTocable}>
                        <Text style={styles.titulo}>Conductor</Text>
                        <Text style={styles.rolSubtitulo}>Publicá recorridos y compartí gastos</Text>
                      </View>
                      <View
                        style={[styles.estadoRolPill, conductorActivo ? styles.estadoRolPillActivo : styles.estadoRolPillInactivo]}
                        accessibilityRole="text"
                        accessibilityLabel={conductorActivo ? 'Rol conductor habilitado' : 'Rol conductor no habilitado'}
                      >
                        <Text style={[styles.estadoRolPillTexto, conductorActivo ? styles.estadoRolPillTextoActivo : styles.estadoRolPillTextoInactivo]}>
                          {conductorActivo ? 'HABILITADO' : 'INACTIVO'}
                        </Text>
                      </View>
                    </View>
                    <Switch
                      value={conductorActivo}
                      onValueChange={() => {
                        if (!cargando && !guardando && !validandoLicencia) void gestionarConductor();
                      }}
                      disabled={cargando || guardando || validandoLicencia || conductorEsUltimoRol}
                      trackColor={{ true: colors.primaryAction }}
                      thumbColor={colors.onPrimary}
                      accessibilityLabel="Rol conductor"
                      accessibilityHint={conductorEsUltimoRol
                        ? 'Este es tu único rol activo. Primero habilitá Pasajero para poder desactivar Conductor.'
                        : conductorActivo
                          ? 'Desactiva la posibilidad de publicar y administrar viajes.'
                          : 'Inicia la habilitación para publicar y administrar viajes. Necesitás una licencia vigente.'}
                      accessibilityState={{ checked: conductorActivo, disabled: cargando || guardando || validandoLicencia || conductorEsUltimoRol }}
                    />
                  </View>
                  <Text style={styles.detalle}>
                    Publicá viajes, organizá los asientos, definí medios de pago, recibí solicitudes y acompañá a tus pasajeros durante el recorrido.
                  </Text>
                  {validandoLicencia ? <ActivityIndicator color={colors.primary} style={styles.cargando} /> : null}
                  {licencia ? (
                    <EstadoLicenciaConductor
                      licencia={licencia}
                      onActualizar={() => { void reemplazarLicencia(); }}
                      onRecargar={() => { void recargar(); }}
                      actualizando={cargando}
                    />
                  ) : null}
                  {!conductorActivo && !licencia ? (
                    <BotonAccion
                      label="Comenzar habilitación"
                      variante="secundario"
                      onPress={gestionarConductor}
                      style={styles.iniciarAlta}
                    />
                  ) : null}
                  {!conductorActivo && licenciaVigente(licencia) ? (
                    <BotonAccion
                      label="Activar rol Conductor"
                      variante="secundario"
                      onPress={gestionarConductor}
                      style={styles.iniciarAlta}
                    />
                  ) : null}
                  {conductorActivo ? (
                    <Text style={styles.ayudaRolPasajero}>
                      {conductorEsUltimoRol
                        ? 'Conductor es tu único rol activo. Primero habilitá Pasajero desde Roles y permisos para poder desactivarlo.'
                        : 'Podés desactivar Conductor mientras mantengas Pasajero habilitado. La licencia y los vehículos se conservan.'}
                    </Text>
                  ) : null}
                </View>
              </View>
            </>
          )}
          {panelAlta ? (
            <AltaConductorWizard
              paso={pasoAlta}
              error={errorAlta}
              imagenLicencia={imagenLicencia}
              licencia={licencia}
              consentimientoAnalisisIA={consentimientoAnalisisIA}
              onCambiarConsentimiento={setConsentimientoAnalisisIA}
              validando={validandoLicencia}
              guardando={guardando}
              licenciaDeshabilitada={validarLicenciaDeshabilitado}
              onElegirLicencia={elegirLicenciaConducir}
              onContinuarLicencia={continuarLicencia}
              onConfirmar={completarAltaConductor}
              onVolver={volverPaso}
              onCancelar={cancelarAlta}
            />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
      {renderDialogo}
      {renderToast}
    </ScreenContainer>
  );
}
