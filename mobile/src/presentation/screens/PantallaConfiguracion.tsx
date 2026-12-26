/** Permite ajustar las preferencias generales de la aplicación. */
// Archivo: mobile/src/presentation/screens/PantallaConfiguracion.tsx
// Configuración centrada en el tema visual y el radio de búsqueda de viajes.

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, PanResponder, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { fontSize, radius, spacing } from '../../core/theme/theme';
import { obtenerPreferenciasInicio, guardarPreferenciasInicio, RADIOS_BUSQUEDA_KM, PREFERENCIAS_INICIO_DEFAULT } from '../../core/utils/preferenciasInicio';
import { Encabezado } from '../components/Encabezado';
import { DialogoAplicacion, type TipoDialogoAplicacion } from '../components/DialogoAplicacion';
import { Icono } from '../components/Icono';
import { PrimaryButton } from '../components/PrimaryButton';

import { ErrorBanner } from '../components/errors/BannerError';
import { useServiciosConfiguracion } from '../hooks/useServiciosConfiguracion';
import { BotonAccion } from '../components/BotonAccion';
import { ScreenContainer } from '../components/ScreenContainer';
import { Tarjeta } from '../components/Tarjeta';
import { useTema, type ModoColor } from '../context/TemaContext';
import { useAuth } from '../context/AuthContext';
import { useIdioma } from '../context/IdiomaContext';
import { useEntradaSplash } from '../components/auth/Entrada';

interface Props {
  onVolver: () => void;
}

interface EstadoDialogo {
  titulo: string;
  mensaje: string;
  tipo?: TipoDialogoAplicacion;
  textoConfirmar?: string;
  textoCancelar?: string;
  alConfirmar?: () => void;
}

interface PreferenciasEditables {
  radioBusquedaKm: number;
  modoColor: ModoColor;
}

export function ConfiguracionScreen({ onVolver }: Props) {
  const servicios = useServiciosConfiguracion();
  const { palette, aplicarModoColor } = useTema();
  const { t } = useIdioma();
  const { cerrarSesion } = useAuth();
  const [eliminandoCuenta, setEliminandoCuenta] = useState(false);
  const [radioBusquedaKm, setRadioBusquedaKm] = useState(PREFERENCIAS_INICIO_DEFAULT.radioBusquedaKm);
  const [modoColorBorrador, setModoColorBorrador] = useState<ModoColor>(PREFERENCIAS_INICIO_DEFAULT.modoColor);
  const [preferenciasIniciales, setPreferenciasIniciales] = useState<PreferenciasEditables | null>(null);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [dialogo, setDialogo] = useState<EstadoDialogo | null>(null);
  const barraRadioRef = useRef<React.ComponentRef<typeof View>>(null);
  const izquierdaBarraRadioRef = useRef(0);
  const anchoBarraRadioRef = useRef(0);
  const indiceRadio = Math.max(0, RADIOS_BUSQUEDA_KM.indexOf(radioBusquedaKm as (typeof RADIOS_BUSQUEDA_KM)[number]));
  const { reiniciarAnimacionesEntrada } = useEntradaSplash();

  const seleccionarRadioPorPosicion = useCallback((posicionX: number) => {
    const anchoUtil = Math.max(1, anchoBarraRadioRef.current - 24);
    const posicionUtil = Math.max(0, Math.min(anchoUtil, posicionX - izquierdaBarraRadioRef.current - 12));
    const indice = Math.round(posicionUtil / anchoUtil * (RADIOS_BUSQUEDA_KM.length - 1));
    setRadioBusquedaKm(RADIOS_BUSQUEDA_KM[indice]);
  }, []);

  const responderRadio = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => !cargando && !guardando,
    onMoveShouldSetPanResponder: (_evento, gesto) => (
      !cargando && !guardando && Math.abs(gesto.dx) > Math.abs(gesto.dy)
    ),
    onPanResponderGrant: (_evento, gesto) => seleccionarRadioPorPosicion(gesto.x0),
    onPanResponderMove: (_evento, gesto) => seleccionarRadioPorPosicion(gesto.moveX),
  }), [cargando, guardando, seleccionarRadioPorPosicion]);

  const cambiarRadioPorAccesibilidad = useCallback((direccion: -1 | 1) => {
    const siguiente = Math.max(0, Math.min(
      RADIOS_BUSQUEDA_KM.length - 1,
      indiceRadio + direccion,
    ));
    setRadioBusquedaKm(RADIOS_BUSQUEDA_KM[siguiente]);
  }, [indiceRadio]);

  const hayCambiosSinGuardar = preferenciasIniciales !== null && (
    radioBusquedaKm !== preferenciasIniciales.radioBusquedaKm
    || modoColorBorrador !== preferenciasIniciales.modoColor
  );

  const cargarPreferencias = useCallback(async () => {
    try {
      const preferencias = await obtenerPreferenciasInicio();
      const iniciales: PreferenciasEditables = {
        radioBusquedaKm: preferencias.radioBusquedaKm,
        modoColor: preferencias.modoColor,
      };
      setRadioBusquedaKm(iniciales.radioBusquedaKm);
      setModoColorBorrador(iniciales.modoColor);
      setPreferenciasIniciales(iniciales);
    } catch {
      const iniciales: PreferenciasEditables = { ...PREFERENCIAS_INICIO_DEFAULT };
      setRadioBusquedaKm(iniciales.radioBusquedaKm);
      setModoColorBorrador(iniciales.modoColor);
      setPreferenciasIniciales(iniciales);
      setErrorCarga('No se pudieron cargar las preferencias. Mostramos los valores predeterminados. Revisá y guardá tus preferencias antes de salir.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    let vigente = true;
    void Promise.resolve().then(() => {
      if (vigente) void cargarPreferencias();
    });
    return () => { vigente = false; };
  }, [cargarPreferencias]);

  const guardar = async () => {
    if (cargando || guardando || !hayCambiosSinGuardar) return;
    setGuardando(true);
    try {
      const preferenciasGuardadas: PreferenciasEditables = { radioBusquedaKm, modoColor: modoColorBorrador };
      // Solo se aplica el tema después de confirmar que la persistencia terminó correctamente.
      await guardarPreferenciasInicio(preferenciasGuardadas);
      aplicarModoColor(modoColorBorrador);
      setPreferenciasIniciales(preferenciasGuardadas);
      setDialogo({
        titulo: t('settings.savedTitle'),
        mensaje: t('settings.savedMessage'),
        tipo: 'exito',
        textoConfirmar: t('settings.done'),
        alConfirmar: onVolver,
      });
    } catch {
      setDialogo({
        titulo: t('settings.saveErrorTitle'),
        mensaje: t('settings.saveErrorMessage'),
        tipo: 'error',
      });
    } finally {
      setGuardando(false);
    }
  };

  const ejecutarEliminacionCuenta = async () => {
    setEliminandoCuenta(true);
    try {
      const respuesta = await servicios.eliminarCuenta();
      if (!respuesta.ok) throw new Error('El servidor no confirmó la eliminación de la cuenta.');
      setEliminandoCuenta(false);
      reiniciarAnimacionesEntrada();
      await cerrarSesion();
    } catch (e) {
      setEliminandoCuenta(false);
      setDialogo({
        titulo: 'No se pudo eliminar la cuenta',
        mensaje: e instanceof Error ? e.message : 'Revisá tu conexión e intentá nuevamente.',
        tipo: 'error',
      });
    }
  };

  const confirmarEliminacionCuenta = () => {
    setDialogo({
      titulo: t('settings.deleteConfirmTitle'),
      mensaje: t('settings.deleteConfirmMessage'),
      tipo: 'peligro',
      textoConfirmar: 'Eliminar cuenta',
      textoCancelar: t('profile.cancel'),
      alConfirmar: () => { void ejecutarEliminacionCuenta(); },
    });
  };

  const restablecer = () => {
    // Restablecer modifica solo el borrador: las preferencias actuales siguen vigentes hasta Guardar.
    setRadioBusquedaKm(PREFERENCIAS_INICIO_DEFAULT.radioBusquedaKm);
    setModoColorBorrador(PREFERENCIAS_INICIO_DEFAULT.modoColor);
  };

  const solicitarSalida = useCallback(() => {
    if (guardando || eliminandoCuenta) return;
    if (!hayCambiosSinGuardar) {
      onVolver();
      return;
    }
    setDialogo({
      titulo: t('settings.exitTitle'),
      mensaje: t('settings.exitMessage'),
      tipo: 'advertencia',
      textoConfirmar: t('settings.exit'),
      textoCancelar: t('settings.keepEditing'),
      alConfirmar: onVolver,
    });
  }, [guardando, eliminandoCuenta, hayCambiosSinGuardar, onVolver]);

  useEffect(() => {
    const suscripcion = BackHandler.addEventListener('hardwareBackPress', () => {
      solicitarSalida();
      return true;
    });
    return () => suscripcion.remove();
  }, [solicitarSalida]);

  return (
    <ScreenContainer>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.contenido}>
        <Encabezado titulo={t('settings.title')} subtitulo={t('settings.subtitle')} onVolver={solicitarSalida} />

        <Text accessibilityRole="header" style={[styles.seccion, { color: palette.textMuted }]}>{t('settings.appearance')}</Text>
        <View style={[styles.filaTema, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <View style={styles.filaTemaTexto}>
            <View style={[styles.iconoModo, { backgroundColor: palette.primarySoft }]}>
              <Icono nombre={modoColorBorrador === 'oscuro' ? 'moon' : 'sun'} tamano={19} color={typeof palette.primary === 'string' ? palette.primary : '#F26A1B'} />
            </View>
            <Text style={[styles.tituloFila, { color: palette.ink }]}>{t('settings.darkMode')}</Text>
          </View>
          <View style={styles.switchTema}>
            <Switch
              value={modoColorBorrador === 'oscuro'}
              disabled={cargando || guardando}
              onValueChange={valor => setModoColorBorrador(valor ? 'oscuro' : 'claro')}
              trackColor={{ false: palette.border as string, true: palette.primary as string }}
              thumbColor="#FFFFFF"
              accessibilityLabel="Activar modo oscuro"
              accessibilityState={{ checked: modoColorBorrador === 'oscuro', disabled: cargando || guardando }}
            />
          </View>
        </View>

        <Text accessibilityRole="header" style={[styles.seccion, { color: palette.ink }]}>{t('settings.nearbyTrips')}</Text>
        <Tarjeta style={[styles.tarjeta, { backgroundColor: palette.surface }]}>
          <View style={styles.fila}>
            <View style={[styles.iconoFila, { backgroundColor: palette.primarySoft }]}>
              <Icono nombre="map-pin" tamano={19} color={typeof palette.primary === 'string' ? palette.primary : '#F26A1B'} />
            </View>
            <View style={styles.textosFila}>
              <Text style={[styles.tituloFila, { color: palette.ink }]}>{t('settings.searchRadius')}</Text>
              <Text style={[styles.detalleFila, { color: palette.textMuted }]}>{t('settings.searchRadiusDescription')}</Text>
            </View>
          </View>
          <View
            ref={barraRadioRef}
            onLayout={() => {
              barraRadioRef.current?.measureInWindow((x, _y, ancho) => {
                izquierdaBarraRadioRef.current = x;
                anchoBarraRadioRef.current = ancho;
              });
            }}
            {...responderRadio.panHandlers}
            accessibilityRole="adjustable"
            accessibilityLabel={t('settings.searchRadius')}
            accessibilityHint="Deslizá la barra para elegir la distancia máxima de búsqueda."
            accessibilityValue={{
              min: RADIOS_BUSQUEDA_KM[0],
              max: RADIOS_BUSQUEDA_KM[RADIOS_BUSQUEDA_KM.length - 1],
              now: radioBusquedaKm,
              text: `${radioBusquedaKm} kilómetros`,
            }}
            accessibilityActions={[
              { name: 'increment', label: 'Aumentar radio de búsqueda' },
              { name: 'decrement', label: 'Reducir radio de búsqueda' },
            ]}
            onAccessibilityAction={evento => {
              cambiarRadioPorAccesibilidad(evento.nativeEvent.actionName === 'increment' ? 1 : -1);
            }}
            style={[styles.sliderRadioContenedor, (cargando || guardando) && styles.sliderRadioDeshabilitado]}
          >
            <View style={styles.sliderRadioValorFila}>
              <Text style={[styles.sliderRadioValor, { color: palette.primaryDark }]}>{radioBusquedaKm} km</Text>
              <Text style={[styles.sliderRadioEtiqueta, { color: palette.textMuted }]}>Radio máximo</Text>
            </View>
            <View style={styles.sliderRadioPistaZona}>
              <View style={[styles.sliderRadioPista, { backgroundColor: palette.border }]}>
                <View
                  style={[
                    styles.sliderRadioRelleno,
                    {
                      width: `${(indiceRadio / (RADIOS_BUSQUEDA_KM.length - 1)) * 100}%`,
                      backgroundColor: palette.primary,
                    },
                  ]}
                />
                {RADIOS_BUSQUEDA_KM.map((km, indice) => (
                  <View
                    key={km}
                    style={[
                      styles.sliderRadioMarca,
                      { left: `${(indice / (RADIOS_BUSQUEDA_KM.length - 1)) * 100}%` },
                      { backgroundColor: indice <= indiceRadio ? palette.onPrimary : palette.textMuted },
                    ]}
                  />
                ))}
              </View>
              <View
                pointerEvents="none"
                style={[
                  styles.sliderRadioPulgar,
                  {
                    left: `${(indiceRadio / (RADIOS_BUSQUEDA_KM.length - 1)) * 100}%`,
                    borderColor: palette.primary,
                    backgroundColor: palette.surface,
                  },
                ]}
              >
                <View style={[styles.sliderRadioPulgarCentro, { backgroundColor: palette.primary }]} />
              </View>
            </View>
            <View style={styles.sliderRadioEtiquetas}>
              {RADIOS_BUSQUEDA_KM.map(km => (
                <Text
                  key={km}
                  style={[
                    styles.sliderRadioEtiquetaMarca,
                    { color: radioBusquedaKm === km ? palette.primaryDark : palette.textMuted },
                    radioBusquedaKm === km && styles.sliderRadioEtiquetaActiva,
                  ]}
                >
                  {km}
                </Text>
              ))}
            </View>
          </View>
          <Text style={[styles.ayuda, { color: palette.textMuted }]}>{t('settings.searchRadiusHelp')}</Text>
        </Tarjeta>

        {errorCarga ? <ErrorBanner mensaje={errorCarga} accionTitulo="Reintentar" onAccion={() => { setCargando(true); setErrorCarga(null); void cargarPreferencias(); }} /> : null}
        {cargando ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md }}>
            <ActivityIndicator size="small" color={palette.primary} />
            <Text style={{ color: palette.textMuted, fontSize: 12 }}>Cargando preferencias guardadas…</Text>
          </View>
        ) : null}
        {hayCambiosSinGuardar && !cargando ? (
          <Text style={[styles.avisoCambiosPendientes, { color: palette.warning }]}>{t('settings.pendingChanges')}</Text>
        ) : null}
        <PrimaryButton titulo={t('settings.save')} onPress={guardar} cargando={guardando} deshabilitado={cargando || !hayCambiosSinGuardar} />
        <BotonAccion
          label={t('settings.reset')}
          accessibilityLabel={t('settings.reset')}
          variante="texto"
          disabled={cargando || guardando || (
            radioBusquedaKm === PREFERENCIAS_INICIO_DEFAULT.radioBusquedaKm
            && modoColorBorrador === PREFERENCIAS_INICIO_DEFAULT.modoColor
          )}
          onPress={restablecer}
          style={styles.restablecer}
          labelStyle={[styles.restablecerTexto, { color: palette.primaryDark }]}
        />

        <Text accessibilityRole="header" style={[styles.seccion, { color: palette.textMuted }]}>{t('settings.accountSection')}</Text>
        <View style={[styles.zonaEliminarCuenta, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <Text style={[styles.tituloEliminarCuenta, { color: palette.ink }]}>{t('settings.deleteAccount')}</Text>
          <Text style={[styles.detalleEliminarCuenta, { color: palette.textMuted }]}>{t('settings.deleteAccountDescription')}</Text>
          <BotonAccion
            label={eliminandoCuenta ? 'Eliminando…' : t('settings.deleteAccountButton')}
            accessibilityLabel={eliminandoCuenta ? 'Eliminando mi cuenta' : 'Eliminar mi cuenta'}
            variante="peligro"
            cargando={eliminandoCuenta}
            onPress={confirmarEliminacionCuenta}
            style={styles.botonEliminarCuenta}
            labelStyle={[styles.textoBotonEliminarCuenta, { color: palette.danger }]}
            leadingIcon={!eliminandoCuenta ? <Icono nombre="trash-2" tamano={16} color={typeof palette.danger === 'string' ? palette.danger : '#C62828'} /> : undefined}
          />
        </View>
      </ScrollView>
      <DialogoAplicacion
        visible={dialogo !== null}
        titulo={dialogo?.titulo ?? ''}
        mensaje={dialogo?.mensaje ?? ''}
        tipo={dialogo?.tipo ?? 'informacion'}
        textoConfirmar={dialogo?.textoConfirmar ?? 'Entendido'}
        textoCancelar={dialogo?.textoCancelar}
        onConfirmar={() => {
          const accion = dialogo?.alConfirmar;
          setDialogo(null);
          accion?.();
        }}
        onCancelar={() => setDialogo(null)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  contenido: { paddingBottom: spacing.xl },
  filaTema: {
    minHeight: 82,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    marginBottom: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  filaTemaTexto: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  iconoModo: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  switchTema: { width: 56, height: 52, alignItems: 'center', justifyContent: 'center', marginLeft: spacing.xs },
  seccion: {
    fontSize: fontSize.sm,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: spacing.sm,
    marginTop: spacing.md,
  },
  tarjeta: { padding: spacing.lg, marginBottom: spacing.lg },
  fila: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  iconoFila: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  textosFila: { flex: 1, minWidth: 0 },
  tituloFila: { fontSize: 15, fontWeight: '800', lineHeight: 20 },
  detalleFila: { fontSize: 13, lineHeight: 19, marginTop: 4 },
  sliderRadioContenedor: { marginTop: spacing.md, paddingHorizontal: spacing.xs, paddingTop: spacing.sm, paddingBottom: spacing.xs },
  sliderRadioDeshabilitado: { opacity: 0.48 },
  sliderRadioValorFila: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: spacing.md },
  sliderRadioValor: { fontSize: 24, lineHeight: 30, fontWeight: '900', fontVariant: ['tabular-nums'] },
  sliderRadioEtiqueta: { fontSize: 12, fontWeight: '600' },
  sliderRadioPistaZona: { height: 34, justifyContent: 'center', marginHorizontal: 12 },
  sliderRadioPista: { height: 6, borderRadius: 99, position: 'relative', overflow: 'visible' },
  sliderRadioRelleno: { height: 6, borderRadius: 99 },
  sliderRadioMarca: { position: 'absolute', top: -2, width: 2, height: 10, marginLeft: -1, borderRadius: 2 },
  sliderRadioPulgar: { position: 'absolute', top: 5, width: 24, height: 24, marginLeft: -12, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center', elevation: 2 },
  sliderRadioPulgarCentro: { width: 8, height: 8, borderRadius: 4 },
  sliderRadioEtiquetas: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 0, marginTop: spacing.xs },
  sliderRadioEtiquetaMarca: { minWidth: 26, textAlign: 'center', fontSize: 11, fontWeight: '600', fontVariant: ['tabular-nums'] },
  sliderRadioEtiquetaActiva: { fontWeight: '900' },
  ayuda: { fontSize: 13, lineHeight: 19, marginTop: spacing.md },
  avisoCambiosPendientes: { fontSize: fontSize.sm, fontWeight: '700', lineHeight: 19, marginBottom: spacing.sm },
  restablecer: { alignItems: 'center', paddingVertical: spacing.md },
  restablecerTexto: { fontSize: 13, fontWeight: '700' },
  zonaEliminarCuenta: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, marginTop: spacing.lg, padding: spacing.lg, gap: spacing.xs },
  tituloEliminarCuenta: { fontSize: 15, fontWeight: '800' },
  detalleEliminarCuenta: { fontSize: 13, lineHeight: 19, marginTop: 4 },
  botonEliminarCuenta: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, alignSelf: 'stretch', paddingHorizontal: spacing.sm, marginTop: spacing.md },
  textoBotonEliminarCuenta: { fontSize: 13, fontWeight: '800' },
});
