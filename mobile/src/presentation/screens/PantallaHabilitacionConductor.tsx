// Archivo: mobile/src/presentation/screens/PantallaHabilitacionConductor.tsx
/** Gestiona el rol Conductor y resume los requisitos documentales. */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import type { EstadoLicenciaDto, RolViajes } from '../../data/datasources/ViajesApi';
import { ScreenContainer } from '../components/ScreenContainer';
import { Icono } from '../components/Icono';
import { BotonAccion } from '../components/BotonAccion';
import { SkeletonRol } from '../components/SkeletonContenido';
import { ErrorBanner } from '../components/errors/BannerError';
import { Encabezado } from '../components/Encabezado';
import { tokensDocumentos as tokens } from '../../core/theme/tokensDocumentos';
import { spacing } from '../../core/theme/theme';
import { useDialogosAplicacion } from '../hooks/useDialogosAplicacion';
import { useServiciosRoles } from '../hooks/useServiciosRoles';
import { useAltaConductor } from '../hooks/useAltaConductor';
import { useAuth } from '../context/AuthContext';
import { licenciaVigente } from '../utils/ReglasAltaConductor';

interface Props {
  onVolver: () => void;
  onVerDocumentos: () => void;
  onCompletarPerfil: () => void;
  onVerMisViajes: () => void
  onRolesActualizados: (roles: RolViajes[]) => void;
}

type TonoFila = 'success' | 'warning' | 'danger' | 'neutral';

interface EstadoPresentacionLicencia {
  icono: 'check-circle' | 'clock' | 'alert-circle';
  tono: TonoFila;
  texto: string;
}

function presentarFecha(valor?: string | null): string | null {
  if (!valor) return null;

  const fecha = new Date(`${valor.slice(0, 10)}T12:00:00`);

  return Number.isNaN(fecha.getTime())
    ? null
    : fecha.toLocaleDateString('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
}

function obtenerEstadoLicencia(
  licencia: EstadoLicenciaDto | null,
): EstadoPresentacionLicencia {
  if (!licencia) {
    return {
      icono: 'alert-circle',
      tono: 'warning',
      texto: 'Todavía no presentada',
    };
  }

  if (licencia.estado === 'pendiente') {
    const vencimiento = presentarFecha(licencia.vencimiento);

    return {
      icono: 'clock',
      tono: 'warning',
      texto: vencimiento
        ? `En revisión · Vence ${vencimiento}`
        : 'En revisión',
    };
  }

  if (licencia.estado === 'rechazada') {
    return {
      icono: 'alert-circle',
      tono: 'danger',
      texto: 'Necesita corrección',
    };
  }

  if (licencia.estado === 'vencida' || !licenciaVigente(licencia)) {
    const vencimiento = presentarFecha(licencia.vencimiento);

    return {
      icono: 'alert-circle',
      tono: 'warning',
      texto: vencimiento ? `Vencida · Venció ${vencimiento}` : 'Licencia vencida',
    };
  }

  const vencimiento = presentarFecha(licencia.vencimiento);

  return {
    icono: 'check-circle',
    tono: 'success',
    texto: vencimiento
      ? `Cargada y vigente hasta ${vencimiento}`
      : 'Licencia aprobada y vigente',
  };
}

interface SwitchConductorProps {
  activo: boolean;
  deshabilitado: boolean;
  onPress: () => void;
}

function SwitchConductor({
  activo,
  deshabilitado,
  onPress,
}: SwitchConductorProps) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel="Modo Conductor"
      accessibilityState={{
        checked: activo,
        disabled: deshabilitado,
      }}
      accessibilityHint={
        deshabilitado
          ? 'Necesitás una licencia aprobada y vigente y mantener otro rol activo.'
          : activo
            ? 'Desactiva el modo Conductor.'
            : 'Activa el modo Conductor.'
      }
      disabled={deshabilitado}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [
        styles.switchObjetivo,
        deshabilitado && styles.switchDeshabilitado,
        pressed && !deshabilitado && styles.switchPresionado,
      ]}
    >
      <View style={[
        styles.switchPista,
        activo ? styles.switchPistaActiva : styles.switchPistaInactiva,
      ]}>
        <View style={[
          styles.switchPerilla,
          activo ? styles.switchPerillaActiva : styles.switchPerillaInactiva,
        ]} />
      </View>
    </Pressable>
  );
}

/** Pantalla de habilitación separada de la administración de documentos. */
export function HabilitacionConductorScreen({
  onVolver,
  onVerDocumentos,
  onCompletarPerfil,
  onVerMisViajes,
  onRolesActualizados,
}: Props) {
  const servicios = useServiciosRoles();
  const { usuario } = useAuth();

  const {
    alertar,
    preguntar,
    notificarToast,
    renderDialogo,
    renderToast,
  } = useDialogosAplicacion({ dentroAreaSegura: true });

  const mostrarAvisoViajesAsociados = useCallback((cantidad: number) => {
    const mensaje = cantidad === 1
      ? 'Tenés 1 viaje asociado. Resolvelo primero para poder desactivarlo.'
      : `Tenés ${cantidad} viajes asociados. Resolvelos primero para poder desactivarlo.`;

    notificarToast({
      variante: 'aviso',
      titulo: 'No se pudo desactivar',
      mensaje,
      duracionMs: 8000,
      accion: {
        etiqueta: 'Ver mis viajes ›',
        onPress: onVerMisViajes,
      },
    });
  }, [notificarToast, onVerMisViajes]);

  const alta = useAltaConductor({
    servicios,
    alertar,
    notificarViajesAsociados: mostrarAvisoViajesAsociados,
  });

  const {
    roles,
    cargando,
    cargaInicialFinalizada,
    errorCarga,
    recargar,
    guardando,
    licencia,
    gestionarConductor,
  } = alta;

  const [confirmandoDesactivacion, setConfirmandoDesactivacion] = useState(false);
  const accionDesactivacionRef = useRef(false);
  const rolesAnterioresRef = useRef<string | null>(null);

  const conductorActivo = roles.includes('conductor');
  const camposPerfilCompletos = [
    Boolean(usuario?.nombre?.trim()),
    Boolean(usuario?.foto),
    Boolean(usuario?.telefono?.trim()),
    Boolean(usuario?.ciudad?.trim()),
    Boolean(usuario?.bio?.trim()),
  ].filter(Boolean).length;
  const progresoPerfil = Math.round((camposPerfilCompletos / 5) * 100);
  const perfilCompleto = progresoPerfil === 100;
  const licenciaAprobada = licenciaVigente(licencia);
  // El servicio móvil todavía no expone el estado de aprobación del DNI.
  // Hasta integrar ese dato, Documentación permanece pendiente y no habilita Conductor.
  const dniAprobado: boolean = false;
  const documentacionCompleta = dniAprobado && licenciaAprobada;
  const puedeActivar = perfilCompleto && documentacionCompleta;
  const estadoLicencia = obtenerEstadoLicencia(licencia);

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

  /** Confirma la intención y deja que el backend valide las dependencias del rol. */
  const solicitarDesactivacion = async () => {
    if (
      accionDesactivacionRef.current
      || guardando
      || cargando
    ) return;

    accionDesactivacionRef.current = true;
    setConfirmandoDesactivacion(true);

    try {
      const confirmado = await preguntar(
        'Desactivar modo Conductor',
        'Vas a dejar de tener acceso a la publicación y gestión de viajes. Tus documentos y vehículos se conservan. ¿Querés continuar?',
        'Desactivar',
        'Mantener activo',
        'peligro',
      );

      if (confirmado) {
        await gestionarConductor();
      }
    } finally {
      accionDesactivacionRef.current = false;
      setConfirmandoDesactivacion(false);
    }
  };

  const gestionarCambioConductor = () => {
    if (cargando || guardando || confirmandoDesactivacion) return;

    if (conductorActivo) {
      void solicitarDesactivacion();
      return;
    }

    if (!perfilCompleto) {
      onCompletarPerfil();
      return;
    }

    if (!puedeActivar) {
      alertar(
        'Necesitás una licencia vigente',
        'Presentá una licencia de conducir y esperá a que sea aprobada antes de activar el modo Conductor.',
      );
      onVerDocumentos();
      return;
    }

    void gestionarConductor();
  };

  /** Inicia el recorrido por el primer requisito obligatorio pendiente. */
  const iniciarHabilitacion = () => {
    if (cargando || guardando || confirmandoDesactivacion) return;
    if (!perfilCompleto) {
      onCompletarPerfil();
      return;
    }
    if (!documentacionCompleta) {
      onVerDocumentos();
      return;
    }
    void gestionarConductor();
  };

  const switchDeshabilitado = cargando
    || guardando
    || confirmandoDesactivacion
    || (!conductorActivo && !puedeActivar);

  const textoNota = conductorActivo
    ? 'Al desactivar el rol, tu información se conserva.'
    : 'Al activar el rol vas a poder publicar viajes. Tus documentos y vehículos se conservan.';

  return (
    <ScreenContainer
      fondo={tokens.color.fondo}
      sinPadding
      edges={['top', 'right', 'bottom', 'left']}
    >
      <ScrollView
        style={{ backgroundColor: '#F6F4F0' }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.contenidoPagina}
      >
        <Encabezado
          titulo="Habilitación de conductor"
          subtitulo="La habilitación es personal. Los vehículos se administran por separado."
          onVolver={onVolver}
        />

        {cargando && !cargaInicialFinalizada ? (
          <SkeletonRol titulo="Conductor" />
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
              style={[
                styles.tarjeta,
                !conductorActivo && {
                  backgroundColor: '#FFFFFF',
                  borderColor: '#E6E8EF',
                  borderWidth: 1,
                  borderRadius: 24,
                  paddingHorizontal: 16,
                  paddingVertical: 20,
                  gap: 0,
                  ...tokens.sombraTarjeta,
                },
              ]}
            >
              {conductorActivo ? (
                <>
                  <View style={styles.identidad}>
                    <View style={styles.iconoRol}>
                      <Icono nombre="user" tamano={25} color={tokens.color.acento} />
                    </View>
                    <View style={styles.identidadTextos}>
                      <Text style={styles.tituloRol}>Conductor</Text>
                      <Text style={styles.subtituloRol} numberOfLines={2}>
                        Publicá recorridos y compartí gastos
                      </Text>
                    </View>
                    <SwitchConductor
                      activo={conductorActivo}
                      deshabilitado={switchDeshabilitado}
                      onPress={gestionarCambioConductor}
                    />
                  </View>

                  {confirmandoDesactivacion || guardando ? (
                    <ActivityIndicator
                      size="small"
                      color={tokens.color.acento}
                      style={styles.indicador}
                    />
                  ) : null}

                  <View style={styles.badgeHabilitado}>
                    <Text style={styles.badgeHabilitadoTexto}>HABILITADO</Text>
                  </View>

                  <BotonAccion
                    label="Ver y actualizar documentos"
                    variante="secundario"
                    anchoCompleto
                    onPress={onVerDocumentos}
                    style={styles.botonSecundario}
                    labelStyle={styles.botonSecundarioTexto}
                  />
                </>
              ) : (
                <>
                  <Text
                    style={{
                      color: '#545A75',
                      fontSize: 15,
                      fontWeight: '700',
                      paddingBottom: tokens.espacio.md,
                    }}
                  >
                    Requisitos de habilitación
                  </Text>
                  <View
                    style={{
                      height: 1,
                      backgroundColor: '#E6E8EF',
                      marginBottom: tokens.espacio.xs,
                    }}
                  />

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Datos personales. ${perfilCompleto ? 'Completado' : 'Falta'}.`}
                    accessibilityHint="Abre la edición de tu perfil para completar tus datos personales."
                    onPress={onCompletarPerfil}
                    style={({ pressed }) => [
                      {
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 10,
                        minHeight: 72,
                        paddingVertical: 22,
                        borderBottomWidth: 1,
                        borderBottomColor: tokens.color.divisor,
                      },
                      pressed && { opacity: 0.72 },
                    ]}
                  >
                    <View style={{ width: 48, height: 48, position: 'relative', flexShrink: 0 }}>
                      <View
                        style={{
                          width: 48,
                          height: 48,
                          borderRadius: 24,
                          backgroundColor: '#F6E9DE',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Svg
                          width={26}
                          height={26}
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="#A75822"
                          strokeWidth={1.8}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <Circle cx="12" cy="12" r="9.5" />
                          <Circle cx="12" cy="9.5" r="3" />
                          <Path d="M6 18.5c1.2-4 10.8-4 12 0" />
                        </Svg>
                      </View>
                      <View
                        style={{
                          position: 'absolute',
                          right: -4,
                          bottom: -4,
                          width: 22,
                          height: 22,
                          borderRadius: 11,
                          backgroundColor: '#A75822',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Text style={{ color: '#FFFFFF', fontSize: 11, lineHeight: 13, fontWeight: '800' }}>
                          01
                        </Text>
                      </View>
                    </View>

                    <View style={{ flex: 1, minWidth: 0, marginLeft: 6, gap: tokens.espacio.xs }}>
                      <Text
                        style={{
                          color: tokens.color.principal,
                          fontSize: 14,
                          fontWeight: '700',
                          flexShrink: 1,
                        }}
                      >
                        Datos personales
                      </Text>
                      <Text
                        style={{
                          color: tokens.color.secundario,
                          fontSize: 12,
                          flexShrink: 1,
                        }}
                      >
                        Completá tu información básica de perfil.
                      </Text>
                    </View>

                    <View style={{ width: 52, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      {perfilCompleto ? (
                        <View
                          accessible
                          accessibilityRole="text"
                          accessibilityLabel="Completado"
                          style={{
                            width: 26,
                            height: 26,
                            borderRadius: 13,
                            backgroundColor: '#1C7044',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Icono nombre="check" tamano={15} color="#FFFFFF" />
                        </View>
                      ) : (
                        <View
                          accessible
                          accessibilityRole="text"
                          accessibilityLabel="Falta"
                          style={{
                            width: 52,
                            minHeight: 26,
                            borderRadius: tokens.radio.pastilla,
                            backgroundColor: '#FFF0C9',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Text style={{ color: '#855400', fontSize: tokens.fuente.chip, fontWeight: '700' }}>
                            Falta
                          </Text>
                        </View>
                      )}
                    </View>
                  </Pressable>

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Documentación obligatoria. ${documentacionCompleta ? 'Completado' : 'Falta'}.`}
                    accessibilityHint={`Abre tus documentos para presentar el DNI y la licencia. Estado de la licencia: ${estadoLicencia.texto}.`}
                    onPress={onVerDocumentos}
                    style={({ pressed }) => [
                      {
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 10,
                        minHeight: 72,
                        paddingVertical: 22,
                      },
                      pressed && { opacity: 0.72 },
                    ]}
                  >
                    <View style={{ width: 48, height: 48, position: 'relative', flexShrink: 0 }}>
                      <View
                        style={{
                          width: 48,
                          height: 48,
                          borderRadius: 24,
                          backgroundColor: '#F6E9DE',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Svg
                          width={26}
                          height={26}
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="#A75822"
                          strokeWidth={1.8}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <Rect x="3" y="5" width="18" height="14" rx="2" />
                          <Circle cx="8.5" cy="10.5" r="2" />
                          <Path d="M5.5 16c.5-3 5.5-3 6 0M14 10h4M14 14h4" />
                        </Svg>
                      </View>
                      <View
                        style={{
                          position: 'absolute',
                          right: -4,
                          bottom: -4,
                          width: 22,
                          height: 22,
                          borderRadius: 11,
                          backgroundColor: '#A75822',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Text style={{ color: '#FFFFFF', fontSize: 11, lineHeight: 13, fontWeight: '800' }}>
                          02
                        </Text>
                      </View>
                    </View>

                    <View style={{ flex: 1, minWidth: 0, marginLeft: 6, gap: tokens.espacio.xs }}>
                      <Text
                        style={{
                          color: tokens.color.principal,
                          fontSize: 14,
                          fontWeight: '700',
                          flexShrink: 1,
                        }}
                      >
                        Documentación obligatoria
                      </Text>
                      <Text
                        style={{
                          color: tokens.color.secundario,
                          fontSize: 12,
                          flexShrink: 1,
                        }}
                      >
                        Adjuntá tu documentación vigente.
                      </Text>
                    </View>

                    <View style={{ width: 52, alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      {documentacionCompleta ? (
                        <View
                          accessible
                          accessibilityRole="text"
                          accessibilityLabel="Completado"
                          style={{
                            width: 26,
                            height: 26,
                            borderRadius: 13,
                            backgroundColor: '#1C7044',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Icono nombre="check" tamano={15} color="#FFFFFF" />
                        </View>
                      ) : (
                        <View
                          accessible
                          accessibilityRole="text"
                          accessibilityLabel="Falta"
                          style={{
                            width: 52,
                            minHeight: 26,
                            borderRadius: tokens.radio.pastilla,
                            backgroundColor: '#FFF0C9',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Text style={{ color: '#855400', fontSize: tokens.fuente.chip, fontWeight: '700' }}>
                            Falta
                          </Text>
                        </View>
                      )}
                    </View>
                  </Pressable>

                  <BotonAccion
                    label="Empezar habilitación →"
                    variante="principal"
                    anchoCompleto
                    disabled={cargando || guardando || confirmandoDesactivacion}
                    onPress={iniciarHabilitacion}
                    style={[
                      styles.botonPrincipal,
                      { marginTop: tokens.espacio.bloque },
                      {
                        height: 56,
                        minHeight: 56,
                        borderRadius: 14,
                        backgroundColor: '#A75822',
                        borderColor: '#A75822',
                        justifyContent: 'center',
                      },
                    ]}
                    labelStyle={[styles.botonPrincipalTexto, { color: '#FFFFFF' }]}
                  />

                  <View
                    style={{
                      flexDirection: 'row',
                      flexWrap: 'nowrap',
                      alignItems: 'center',
                      alignSelf: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      marginTop: 12,
                      paddingHorizontal: 0,
                    }}
                  >
                    <View style={{ flexShrink: 0, marginTop: 0 }}>
                      <Icono nombre="info" tamano={16} color={tokens.color.acento} />
                    </View>
                    <Text
                      numberOfLines={1}
                      style={{
                        color: tokens.color.secundario,
                        fontSize: 12,
                        textAlign: 'center',
                        flexShrink: 0,
                      }}
                    >
                      Tus datos están protegidos.
                    </Text>
                  </View>
                </>
              )}
            </View>
          </>
        )}

        <View style={[
          styles.nota,
          conductorActivo ? styles.notaActiva : styles.notaInactiva,
        ]}>
          <Text style={[
            styles.notaTexto,
            conductorActivo ? styles.notaTextoActiva : styles.notaTextoInactiva,
          ]}>
            {textoNota}
          </Text>
        </View>
      </ScrollView>

      {renderDialogo}
      {renderToast}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  contenidoPagina: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: tokens.espacio.lg,
    gap: spacing.md,
  },
  tarjeta: {
    backgroundColor: tokens.color.superficie,
    borderWidth: 1,
    borderColor: tokens.color.divisor,
    borderRadius: tokens.radio.tarjeta,
    padding: tokens.espacio.pagina,
    gap: tokens.espacio.bloque,
    ...tokens.sombraTarjeta,
  },
  identidad: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  iconoRol: {
    width: 48,
    height: 48,
    borderRadius: tokens.radio.boton,
    borderWidth: 1.5,
    borderColor: tokens.color.acento,
    backgroundColor: tokens.color.acentoSuave,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  identidadTextos: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  tituloRol: {
    color: tokens.color.principal,
    fontSize: tokens.fuente.seccion,
    lineHeight: 23,
    fontWeight: '800',
  },
  subtituloRol: {
    color: tokens.color.secundario,
    fontSize: tokens.fuente.secundaria,
    lineHeight: 18,
  },
  switchObjetivo: {
    width: 52,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  switchPista: {
    width: 52,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  switchPistaActiva: {
    backgroundColor: tokens.color.acento,
  },
  switchPistaInactiva: {
    backgroundColor: '#C4C7D4',
  },
  switchPerilla: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
  },
  switchPerillaActiva: {
    alignSelf: 'flex-end',
  },
  switchPerillaInactiva: {
    alignSelf: 'flex-start',
  },
  switchDeshabilitado: {
    opacity: 0.55,
  },
  switchPresionado: {
    opacity: 0.8,
  },
  indicador: {
    alignSelf: 'center',
    marginTop: -tokens.espacio.sm,
  },
  badgeHabilitado: {
    alignSelf: 'flex-start',
    paddingHorizontal: tokens.espacio.md,
    paddingVertical: 5,
    borderRadius: tokens.radio.pastilla,
    backgroundColor: tokens.color.exitoFondo,
  },
  badgeHabilitadoTexto: {
    color: tokens.color.exito,
    fontSize: tokens.fuente.micro,
    lineHeight: 16,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  etiquetaSeccion: {
    color: tokens.color.secundario,
    fontSize: tokens.fuente.secundaria,
    lineHeight: 18,
    fontWeight: '800',
    letterSpacing: 0.7,
    marginBottom: -tokens.espacio.sm,
  },
  listaDocumentos: {
    gap: 0,
  },
  aclaracionDocumentos: {
    color: tokens.color.secundario,
    fontSize: tokens.fuente.micro,
    lineHeight: 17,
    marginTop: -tokens.espacio.sm,
  },
  botonPrincipal: {
    minHeight: 52,
    height: 52,
    borderRadius: tokens.radio.boton,
    backgroundColor: tokens.color.acento,
    paddingHorizontal: tokens.espacio.bloque,
  },
  botonPrincipalTexto: {
    color: '#FFFFFF',
    fontSize: 16,
    lineHeight: 21,
    fontWeight: '800',
  },
  botonSecundario: {
    minHeight: 48,
    height: 48,
    borderRadius: tokens.radio.boton,
    backgroundColor: tokens.color.botonSecundario,
    paddingHorizontal: tokens.espacio.bloque,
  },
  botonSecundarioTexto: {
    color: tokens.color.principal,
    fontSize: tokens.fuente.fila,
    lineHeight: 20,
    fontWeight: '700',
  },
  botonTexto: {
    minHeight: 44,
    height: 44,
    backgroundColor: 'transparent',
  },
  botonTextoLabel: {
    color: tokens.color.principal,
    fontSize: tokens.fuente.fila,
    lineHeight: 20,
    fontWeight: '700',
  },
  nota: {
    display: 'none',
    paddingHorizontal: tokens.espacio.bloque,
    paddingVertical: 14,
    borderRadius: tokens.radio.boton,
  },
  notaActiva: {
    backgroundColor: tokens.color.acentoSuave,
  },
  notaInactiva: {
    backgroundColor: tokens.color.neutroFondo,
  },
  notaTexto: {
    fontSize: tokens.fuente.secundaria,
    lineHeight: 19,
  },
  notaTextoActiva: {
    color: tokens.color.acentoTexto,
  },
  notaTextoInactiva: {
    color: tokens.color.neutro,
  },
});