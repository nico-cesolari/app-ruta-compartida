// Archivo: mobile/src/presentation/screens/PantallaRoles.tsx
/** Muestra el rol Pasajero como acceso permanente de la cuenta. */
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
    cargando,
    cargaInicialFinalizada,
    errorCarga,
    recargar,
  } = useAltaConductor({ servicios, alertar });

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
            subtitulo="Pasajero permanece habilitado. La habilitación de Conductor se gestiona por separado."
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

                  <Text style={styles.detalle}>
                    Buscá recorridos, elegí asientos para vos o tus acompañantes,
                    coordiná con el conductor y seguí tu viaje.
                  </Text>

                  <Text style={styles.ayudaRolPasajero}>
                    El acceso de Pasajero permanece habilitado para que siempre
                    puedas buscar viajes y reservar lugares.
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