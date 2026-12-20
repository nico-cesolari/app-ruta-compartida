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
import type { EstadoLicenciaDto, RolViajes } from '../../data/datasources/ViajesApi';
import { ScreenContainer } from '../components/ScreenContainer';
import { Icono } from '../components/Icono';
import { BotonAccion } from '../components/BotonAccion';
import { SkeletonRol } from '../components/SkeletonContenido';
import { ErrorBanner } from '../components/errors/BannerError';
import { EncabezadoDocumentos } from '../components/documentos/EncabezadoDocumentos';
import { FilaEstadoDocumento } from '../components/documentos/TarjetaDocumento';
import { tokensDocumentos as tokens } from '../../core/theme/tokensDocumentos';
import { useDialogosAplicacion } from '../hooks/useDialogosAplicacion';
import { useServiciosRoles } from '../hooks/useServiciosRoles';
import { useAltaConductor } from '../hooks/useAltaConductor';
import { licenciaVigente } from '../utils/ReglasAltaConductor';

interface Props {
  onVolver: () => void;
  onVerDocumentos: () => void;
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
  onVerMisViajes,
  onRolesActualizados,
}: Props) {
  const servicios = useServiciosRoles();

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
  const puedeActivar = licenciaVigente(licencia);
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
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.contenidoPagina}
      >
        <EncabezadoDocumentos
          titulo="Habilitación de conductor"
          subtitulo=""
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

            <View style={styles.tarjeta}>
              <View style={styles.identidad}>
                <View style={styles.iconoRol}>
                  <Icono
                    nombre="user"
                    tamano={25}
                    color={tokens.color.acento}
                  />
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

              {conductorActivo ? (
                <View style={styles.badgeHabilitado}>
                  <Text style={styles.badgeHabilitadoTexto}>
                    HABILITADO
                  </Text>
                </View>
              ) : null}

              <Text style={styles.etiquetaSeccion}>
                {conductorActivo ? 'DOCUMENTACIÓN' : 'PARA ACTIVAR NECESITÁS'}
              </Text>

              <View style={styles.listaDocumentos}>
                <FilaEstadoDocumento
                  titulo="DNI"
                  subtitulo={conductorActivo
                    ? 'Presentación y verificación próximamente'
                    : 'Todavía no disponible · No requerido actualmente'}
                  icono="info"
                  tono="neutral"
                />

                <FilaEstadoDocumento
                  titulo="Licencia de conducir"
                  subtitulo={estadoLicencia.texto}
                  icono={estadoLicencia.icono}
                  tono={estadoLicencia.tono}
                  ultima
                />
              </View>

              {!conductorActivo ? (
                <Text style={styles.aclaracionDocumentos}>
                  La carga y verificación del DNI todavía no están integradas.
                  Actualmente, la habilitación requiere una licencia aprobada y vigente.
                </Text>
              ) : null}

              {conductorActivo ? (
                <BotonAccion
                  label="Ver y actualizar documentos"
                  variante="secundario"
                  anchoCompleto
                  onPress={onVerDocumentos}
                  leadingIcon={(
                    <Icono
                      nombre="file-text"
                      tamano={18}
                      color={tokens.color.principal}
                    />
                  )}
                  style={styles.botonSecundario}
                  labelStyle={styles.botonSecundarioTexto}
                />
              ) : (
                <>
                  <BotonAccion
                    label={puedeActivar ? 'Activar modo Conductor' : 'Completar documentación'}
                    variante="principal"
                    anchoCompleto
                    disabled={guardando || confirmandoDesactivacion}
                    onPress={puedeActivar
                      ? gestionarCambioConductor
                      : onVerDocumentos}
                    style={styles.botonPrincipal}
                    labelStyle={styles.botonPrincipalTexto}
                  />

                  <BotonAccion
                    label="Ver y actualizar documentos"
                    variante="texto"
                    anchoCompleto
                    onPress={onVerDocumentos}
                    style={styles.botonTexto}
                    labelStyle={styles.botonTextoLabel}
                  />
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
    paddingHorizontal: tokens.espacio.pagina,
    paddingTop: tokens.espacio.pagina,
    paddingBottom: tokens.espacio.lg,
    gap: tokens.espacio.bloque,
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