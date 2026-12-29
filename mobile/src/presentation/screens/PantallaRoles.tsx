// Archivo: mobile/src/presentation/screens/PantallaRoles.tsx
/** Permite consultar y administrar los roles habilitados de la cuenta. */
import React, { useEffect, useRef } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { colors } from '../../core/theme/theme';
import { Encabezado } from '../components/Encabezado';
import { ScreenContainer } from '../components/ScreenContainer';
import { Icono } from '../components/Icono';
import { useDialogosAplicacion } from '../hooks/useDialogosAplicacion';
import { SkeletonRol } from '../components/SkeletonContenido';
import { ErrorBanner } from '../components/errors/BannerError';
import { BotonAccion } from '../components/BotonAccion';
import { useServiciosRoles } from '../hooks/useServiciosRoles';
import { useAltaConductor } from '../hooks/useAltaConductor';
import { styles } from '../styles/PantallaRoles.styles';
import type { RolViajes } from '../../data/datasources/ViajesApi';

interface Props {
  onVolver: () => void;
  onRolesActualizados: (roles: RolViajes[]) => void;
  onHabilitarConductor: () => void;
}

export function RolesScreen({ onVolver, onRolesActualizados, onHabilitarConductor }: Props) {
  const servicios = useServiciosRoles();
  const { alertar, preguntar, renderDialogo, renderToast } = useDialogosAplicacion();

  const {
    roles,
    cargando,
    cargaInicialFinalizada,
    errorCarga,
    recargar,
    gestionarConductor,
    guardando,
  } = useAltaConductor({
    servicios,
    alertar,
    notificarViajesAsociados: cantidad => {
      alertar(
        'No podés desactivar el rol todavía',
        `Hay ${cantidad} ${cantidad === 1 ? 'viaje asociado' : 'viajes asociados'} a tu cuenta. Gestioná los viajes que sigan activos y volvé a intentarlo.`,
      );
    },
  });

  const rolesAnterioresRef = useRef<string | null>(null);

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

  const solicitarDesactivacion = async () => {
    const confirmado = await preguntar(
      '¿Desactivar el rol Conductor?',
      'Vas a dejar de publicar y administrar viajes. Tu licencia y documentación se conservan y podés volver a activar el rol cuando quieras.',
      'Desactivar rol',
      'Seguir como conductor',
      'peligro',
    );
    if (!confirmado) return;
    await gestionarConductor();
  };

  return (
    <ScreenContainer>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          contentContainerStyle={styles.contenido}
        >
          <Encabezado
            titulo="Roles y permisos"
            subtitulo="Administrá el acceso a Pasajero y Conductor."
            onVolver={onVolver}
          />

          <Text style={styles.etiquetaGrupoRoles}>ROL DE PASAJERO</Text>

          {cargando && !cargaInicialFinalizada ? (
            <SkeletonRol titulo="Pasajero" />
          ) : (
            <>
              {errorCarga ? (
                <ErrorBanner
                  mensaje={errorCarga}
                  accionTitulo="Reintentar"
                  onAccion={() => { void recargar(); }}
                />
              ) : null}

              <View
                style={[styles.tarjeta, styles.seleccionada]}
                accessibilityRole="text"
                accessibilityLabel="Pasajero, siempre habilitado"
              >
                <View style={styles.tarjetaContenido}>
                  <View style={styles.tarjetaCabecera}>
                    <View style={styles.rolIdentidad}>
                      <View style={styles.rolIconoPasajero}>
                        <Icono
                          nombre="user"
                          tamano={20}
                          color={colors.primaryDark}
                        />
                      </View>

                      <View style={styles.rolTituloTocable}>
                        <Text style={styles.titulo}>Pasajero</Text>
                        <Text style={styles.rolSubtitulo}>
                          Encontrá viajes y reservá tu lugar
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.estadoRolPill,
                          styles.estadoRolPillActivo,
                        ]}
                      >
                        <Text
                          style={[
                            styles.estadoRolPillTexto,
                            styles.estadoRolPillTextoActivo,
                          ]}
                        >
                          HABILITADO
                        </Text>
                      </View>
                    </View>
                  </View>

                </View>
              </View>
            </>
          )}

          {!cargando && cargaInicialFinalizada && roles.includes('conductor') ? (
            <>
              <Text style={styles.etiquetaGrupoRoles}>ROL DE CONDUCTOR</Text>
              <View style={styles.tarjeta}>
                <View style={styles.tarjetaContenido}>
                  <View style={styles.tarjetaCabecera}>
                    <View style={styles.rolIdentidad}>
                      <View style={styles.rolIconoConductor}>
                        <Icono nombre="car-front" tamano={20} color={colors.primaryDark} />
                      </View>
                      <View style={styles.rolTituloTocable}>
                        <Text style={styles.titulo}>Conductor</Text>
                        <Text style={styles.rolSubtitulo}>Publicá viajes y recibí solicitudes</Text>
                      </View>
                      <View style={[styles.estadoRolPill, styles.estadoRolPillActivo]}>
                        <Text style={[styles.estadoRolPillTexto, styles.estadoRolPillTextoActivo]}>HABILITADO</Text>
                      </View>
                    </View>
                  </View>
                  <Text style={styles.ayudaRol}>
                    Tu licencia y documentación quedan guardadas si desactivás el rol.
                  </Text>
                  <BotonAccion
                    label={guardando ? 'Desactivando…' : 'Desactivar rol'}
                    variante="secundario"
                    disabled={guardando}
                    onPress={() => { void solicitarDesactivacion(); }}
                    style={styles.iniciarAlta}
                  />
                </View>
              </View>
            </>
          ) : null}

          {!cargando && cargaInicialFinalizada && !roles.includes('conductor') ? (
            <>
              <Text style={styles.etiquetaGrupoRoles}>ROL DE CONDUCTOR</Text>
              <View style={styles.tarjeta}>
                <View style={styles.tarjetaContenido}>
                  <View style={styles.tarjetaCabecera}>
                    <View style={styles.rolIdentidad}>
                      <View style={styles.rolIconoConductor}>
                        <Icono nombre="car-front" tamano={20} color={colors.primaryDark} />
                      </View>
                      <View style={styles.rolTituloTocable}>
                        <Text style={styles.titulo}>Conductor</Text>
                        <Text style={styles.rolSubtitulo}>Publicá viajes y recibí solicitudes</Text>
                      </View>
                      <View style={[styles.estadoRolPill, styles.estadoRolPillInactivo]}>
                        <Text style={[styles.estadoRolPillTexto, styles.estadoRolPillTextoInactivo]}>DESACTIVADO</Text>
                      </View>
                    </View>
                  </View>
                  <Text style={styles.ayudaRol}>
                    Para habilitarlo, revisá los requisitos y la documentación.
                  </Text>
                  <BotonAccion
                    label="Habilitar Conductor"
                    variante="principal"
                    onPress={onHabilitarConductor}
                    style={styles.iniciarAlta}
                  />
                </View>
              </View>
            </>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      {renderDialogo}
      {renderToast}
    </ScreenContainer>
  );
}