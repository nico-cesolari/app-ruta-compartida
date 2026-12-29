/**
 * Archivo: mobile/src/presentation/screens/PantallaPerfil.tsx
 * para que sirve? Presenta la cuenta, los accesos y las preferencias personales.
 * que hace? Resume la identidad, muestra el rol activo y agrupa las acciones por contexto.
 */
import Constants from 'expo-constants';
import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { DialogoAplicacion } from '../components/DialogoAplicacion';
import { colors, dimensions, fontSize, radius, reservationColors, shadow, spacing } from '../../core/theme/theme';
import { Avatar } from '../components/Avatar';
import { Icono, type NombreIcono } from '../components/Icono';
import { ScreenContainer } from '../components/ScreenContainer';
import { useAuth } from '../context/AuthContext';
import { useIdioma, type IdiomaApp } from '../context/IdiomaContext';
import { presentarCorreoCuenta } from '../utils/PresentacionCorreoCuenta';
import { useEntradaSplash } from '../components/auth/Entrada';

interface Props {
  onVolver?: () => void;
  onEditar: () => void;
  onConfiguracion: () => void;
  onNotificaciones: () => void;
  onAyuda: () => void;
  onRoles: () => void;
  solicitudVolverArriba?: number;
}

interface PropsFila {
  icono: NombreIcono;
  iconoPersonalizado?: React.ReactNode;
  titulo: string;
  subtitulo: string;
  onPress?: () => void;
  derecha?: React.ReactNode;
  tituloDerecha?: React.ReactNode;
  ultima?: boolean;
  advertencia?: boolean;
  /** Información adicional visible junto a la fila y que debe anunciar el lector de pantalla. */
  detalleAccesible?: string;
}

/** Presenta una opción con objetivo táctil amplio y jerarquía de dos niveles. */
function Fila({
  icono,
  iconoPersonalizado,
  titulo,
  subtitulo,
  onPress,
  derecha,
  tituloDerecha,
  ultima = false,
  advertencia = false,
  detalleAccesible,
}: PropsFila) {
  const etiquetaAccesible = [titulo, subtitulo, detalleAccesible].filter(Boolean).join('. ');
  const contenido = (
    <>
      <View style={[styles.filaIcono, advertencia && styles.filaIconoPeligro]}>
        {iconoPersonalizado ?? (
          <Icono
            nombre={icono}
            tamano={19}
            color={advertencia ? colors.danger : colors.primaryDark}
          />
        )}
      </View>
      <View style={styles.filaTextos}>
        <View style={styles.filaTituloFila}>
          <Text style={[styles.filaTitulo, advertencia && styles.filaTituloPeligro]} numberOfLines={tituloDerecha ? 1 : 2}>
            {titulo}
          </Text>
          {tituloDerecha ?? null}
        </View>
        <Text style={styles.filaSubtitulo} numberOfLines={1}>{subtitulo}</Text>
      </View>
      {derecha ?? (onPress ? <Icono nombre="chevron-right" tamano={19} color={colors.textMuted} /> : null)}
    </>
  );

  if (!onPress) {
    return (
      <View
        accessible
        accessibilityRole="text"
        accessibilityLabel={etiquetaAccesible}
        style={[styles.fila, !ultima && styles.filaBorde]}
      >
        {contenido}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiquetaAccesible}
      accessibilityHint="Abre esta sección."
      onPress={onPress}
      style={({ pressed }) => [
        styles.fila,
        !ultima && styles.filaBorde,
        pressed && styles.filaPresionada,
      ]}
    >
      {contenido}
    </Pressable>
  );
}

/** Presenta el perfil y permite administrar la cuenta sin mezclar preferencias con soporte. */
export function ProfileScreen({
  onVolver,
  onEditar,
  onConfiguracion,
  onNotificaciones,
  onAyuda,
  onRoles,
  solicitudVolverArriba = 0,
}: Props) {
  const insets = useSafeAreaInsets();
  const scrollPerfilRef = useRef<React.ElementRef<typeof ScrollView> | null>(null);
  const ultimaSolicitudVolverArribaRef = useRef(solicitudVolverArriba);
  const { usuario, cerrarSesion } = useAuth();
  const { idioma, cambiarIdioma, t } = useIdioma();
  const [selectorIdiomaVisible, setSelectorIdiomaVisible] = useState(false);
  const [confirmacionCierreVisible, setConfirmacionCierreVisible] = useState(false);
  const [cerrandoSesion, setCerrandoSesion] = useState(false);
  const [errorCierreSesion, setErrorCierreSesion] = useState<string | null>(null);
  const [errorIdiomaVisible, setErrorIdiomaVisible] = useState(false);
  const [seccionActiva, setSeccionActiva] = useState<'sobre-vos' | 'cuenta'>('sobre-vos');
  const { reiniciarAnimacionesEntrada } = useEntradaSplash();

  useEffect(() => {
    if (solicitudVolverArriba === ultimaSolicitudVolverArribaRef.current) return;
    ultimaSolicitudVolverArribaRef.current = solicitudVolverArriba;
    scrollPerfilRef.current?.scrollTo({ y: 0, animated: true });
  }, [solicitudVolverArriba]);

  /** Ejecuta el cierre de sesión y conserva la pantalla si el servidor devuelve un error. */
  const ejecutarCierreSesion = async () => {
    setCerrandoSesion(true);
    try {
      reiniciarAnimacionesEntrada();
      await cerrarSesion();
    } catch {
      setConfirmacionCierreVisible(false);
      setErrorCierreSesion(t("profile.errorCloseMessage"));
    } finally {
      setCerrandoSesion(false);
    }
  };



  if (!usuario) return null;

  const presentacionCorreo = presentarCorreoCuenta(usuario.email);

  // El checklist usa solo campos existentes del perfil; no realiza escrituras ni exige DNI.
  const camposChecklist = [
    { titulo: 'Nombre', icono: 'user' as const, completo: Boolean(usuario.nombre?.trim()) },
    { titulo: 'Foto de perfil', icono: 'camera' as const, completo: Boolean(usuario.foto) },
    { titulo: 'Teléfono', icono: 'phone' as const, completo: Boolean(usuario.telefono?.trim()) },
    { titulo: 'Sobre mí', icono: 'file-text' as const, completo: Boolean(usuario.bio?.trim()) },
  ];
  const camposPerfilCompletos = camposChecklist.filter(campo => campo.completo).length;
  const progresoPerfil = Math.round((camposPerfilCompletos / camposChecklist.length) * 100);

  return (
    <ScreenContainer>
      <ScrollView
        ref={scrollPerfilRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.contenido,
          { paddingBottom: Math.max(insets.bottom + spacing.xl + 32, 132) },
        ]}
      >
        {onVolver ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Volver a Tus atajos"
            onPress={onVolver}
            style={({ pressed }) => [styles.volverAtajos, pressed && styles.filaPresionada]}
          >
            <Icono nombre="arrow-left" tamano={18} color={colors.primaryDark} />
            <Text style={styles.volverAtajosTexto}>Volver a Tus atajos</Text>
          </Pressable>
        ) : null}
        <View style={styles.selectorSecciones} accessibilityRole="tablist">
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: seccionActiva === 'sobre-vos' }}
            onPress={() => setSeccionActiva('sobre-vos')}
            style={styles.selectorPestana}
          >
            <Text style={[
              styles.selectorPestanaTexto,
              seccionActiva === 'sobre-vos' && styles.selectorPestanaTextoActiva,
            ]}>Sobre vos</Text>
            {seccionActiva === 'sobre-vos' ? <View style={styles.selectorIndicador} /> : null}
          </Pressable>
          <Pressable
            accessibilityRole="tab"
            accessibilityState={{ selected: seccionActiva === 'cuenta' }}
            onPress={() => setSeccionActiva('cuenta')}
            style={styles.selectorPestana}
          >
            <Text style={[
              styles.selectorPestanaTexto,
              seccionActiva === 'cuenta' && styles.selectorPestanaTextoActiva,
            ]}>Cuenta</Text>
            {seccionActiva === 'cuenta' ? <View style={styles.selectorIndicador} /> : null}
          </Pressable>
        </View>

        {seccionActiva === 'sobre-vos' ? (
          <>
        <View style={styles.cabecera}>
          <View style={styles.avatarContenedor}>
            <View style={styles.avatarMarco}>
              <Avatar nombre={usuario.nombre} foto={usuario.foto} tamano={82} />
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('profile.editAvatar')}
              accessibilityHint={t('profile.editAvatarHint')}
              onPress={onEditar}
              style={({ pressed }) => [styles.botonCamara, pressed && styles.botonPresionado]}
            >
              <Icono nombre="camera" tamano={15} color={colors.onPrimary} />
            </Pressable>
          </View>

          <Text style={styles.nombre} numberOfLines={1}>{usuario.nombre}</Text>

          {usuario.ciudad ? (
            <View style={styles.ciudad}>
              <Icono nombre="map-pin" tamano={14} color={colors.textMuted} />
              <Text style={styles.ciudadTexto} numberOfLines={1}>
                {usuario.ciudad.trim().replace(/(^|[\s,])\p{L}/gu, letra => letra.toLocaleUpperCase('es-AR'))}
              </Text>
            </View>
          ) : null}

          {usuario.bio ? <Text style={styles.bio} numberOfLines={2}>{usuario.bio}</Text> : null}

          <View style={styles.perfilProgreso}>
            <View style={styles.perfilProgresoEncabezado}>
              <View style={styles.perfilProgresoTextos}>
                <Text style={styles.perfilProgresoTitulo}>
                  {progresoPerfil === 100 ? 'Perfil completo' : 'Completá tu perfil'}
                </Text>
                <Text style={styles.perfilProgresoDetalle}>
                  {camposPerfilCompletos} de {camposChecklist.length} datos agregados
                </Text>
              </View>
              <Text style={styles.perfilProgresoPorcentaje}>{progresoPerfil}%</Text>
            </View>
            <View style={styles.perfilChecklist} accessibilityLabel="Datos del perfil">
              {camposChecklist.map(campo => (
                <Pressable
                  key={campo.titulo}
                  accessibilityRole="button"
                  accessibilityLabel={`Editar ${campo.titulo}. Estado: ${campo.completo ? 'completo' : 'pendiente'}`}
                  accessibilityHint="Abre la edición del perfil para revisar o completar este dato."
                  onPress={onEditar}
                  style={({ pressed }) => [
                    styles.perfilChecklistItem,
                    pressed && styles.filaPresionada,
                  ]}
                >
                  <Icono
                    nombre={campo.completo ? 'check-circle' : campo.icono}
                    tamano={14}
                    color={campo.completo ? colors.success : colors.textMuted}
                  />
                  <Text style={[
                    styles.perfilChecklistTexto,
                    campo.completo && styles.perfilChecklistTextoCompleto,
                  ]}>{campo.titulo}</Text>
                </Pressable>
              ))}
            </View>
            <View
              style={styles.perfilProgresoPista}
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel="Completitud del perfil"
              accessibilityValue={{
                min: 0,
                max: 100,
                now: progresoPerfil,
                text: `${progresoPerfil}% completado. ${camposPerfilCompletos} de ${camposChecklist.length} datos agregados.`,
              }}
            >
              <View style={[styles.perfilProgresoRelleno, { width: `${progresoPerfil}%` }]} />
            </View>
            {progresoPerfil < 100 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Completar información del perfil"
                accessibilityHint="Abre la edición de perfil para agregar los datos que faltan."
                onPress={onEditar}
                style={({ pressed }) => [styles.perfilProgresoAccion, pressed && styles.filaPresionada]}
              >
                <Text style={styles.perfilProgresoAccionTexto}>Agregar información</Text>
                <Icono nombre="arrow-right" tamano={15} color={colors.primaryDark} />
              </Pressable>
            ) : null}
          </View>
            </View>
            <Text accessibilityRole="header" style={styles.seccion}>Tu perfil</Text>
            <View style={styles.grupo}>
          <Fila icono="edit-2" titulo={t("profile.edit")} subtitulo={t("profile.editSubtitle")} onPress={onEditar} />
          <Fila
            icono="user-check"
            titulo="Roles y permisos"
            subtitulo="Activá o desactivá Conductor"
            onPress={onRoles}
          />
          <Fila
            icono="map-pin"
            iconoPersonalizado={
              <Svg width={27} height={27} viewBox="0 0 24 24" fill="none">
                {/* Asa superior */}
                <Path
                  d="M9 7V5.2a3 3 0 0 1 6 0V7"
                  stroke={colors.primaryDark}
                  strokeWidth={1.9}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Cuerpo de la mochila */}
                <Path
                  d="M8.5 7h7A3.5 3.5 0 0 1 19 10.5v7a3.5 3.5 0 0 1-3.5 3.5h-7A3.5 3.5 0 0 1 5 17.5v-7A3.5 3.5 0 0 1 8.5 7Z"
                  stroke={colors.primaryDark}
                  strokeWidth={1.9}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Bolsillo frontal */}
                <Path
                  d="M8 12.5h8v4a1.5 1.5 0 0 1-1.5 1.5h-5A1.5 1.5 0 0 1 8 16.5v-4Z"
                  stroke={colors.primaryDark}
                  strokeWidth={1.9}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Cierre del bolsillo */}
                <Path
                  d="M10 12.5v1.2h4v-1.2"
                  stroke={colors.primaryDark}
                  strokeWidth={1.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
            }
            titulo="Modo mochilero"
            subtitulo="Disponible después del lanzamiento"
            tituloDerecha={
              <View style={styles.etiquetaProximamente}>
                <Text style={styles.etiquetaProximamenteTexto}>PRÓXIMAMENTE</Text>
              </View>
            }
            detalleAccesible="Función no disponible hasta después del lanzamiento."
            ultima
          />
            </View>
          </>
        ) : null}

        {seccionActiva === 'cuenta' ? (
          <>
            <Text accessibilityRole="header" style={styles.seccion}>Datos de acceso</Text>
            <View style={styles.grupo}>
              <Fila
                icono="mail"
                titulo="Correo de acceso"
                subtitulo={presentacionCorreo.valorVisible}
                ultima
              />
            </View>
            <Text accessibilityRole="header" style={styles.seccion}>{t("profile.preferences")}</Text>
            <View style={styles.grupo}>
          <Fila icono="bell" titulo={t("profile.notificationPreferences")} subtitulo={t("profile.notificationPreferencesSubtitle")} onPress={onNotificaciones} />
          <Fila
            icono="globe"
            titulo={t("profile.language")}
            subtitulo={t("profile.languageSubtitle")}
            onPress={() => setSelectorIdiomaVisible(true)}
            detalleAccesible={`Idioma actual: ${idioma.toUpperCase()}`}
            derecha={<View style={styles.etiquetaIdioma}><Text style={styles.etiquetaIdiomaTexto}>{idioma.toUpperCase()}</Text></View>}
          />
          <Fila
            icono="sliders"
            titulo={t("profile.appSettings")}
            subtitulo={t("profile.appSettingsSubtitle")}
            onPress={onConfiguracion}
            ultima
          />
        </View>

        <Text accessibilityRole="header" style={styles.seccion}>{t("profile.support")}</Text>
        <View style={styles.grupo}>
          <Fila icono="help-circle" titulo={t("profile.help")} subtitulo={t("profile.helpSubtitle")} onPress={onAyuda} ultima />
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t("profile.closeSession")}
          accessibilityHint={t('profile.closeSessionHint')}
          onPress={() => setConfirmacionCierreVisible(true)}
          style={({ pressed }) => [styles.cerrarSesion, pressed && styles.filaPresionada]}
        >
          <View style={styles.iconoCerrarSesion}>
            <Icono nombre="log-out" tamano={18} color={reservationColors.danger} />
          </View>
          <View style={styles.cerrarSesionTextos}>
            <Text style={styles.cerrarSesionTitulo}>{t("profile.closeSession")}</Text>
          </View>
          <Icono nombre="chevron-right" tamano={19} color={reservationColors.danger} />
        </Pressable>

            <Text style={styles.version}>Ruta Compartida · Versión {Constants.expoConfig?.version ?? '—'}</Text>
          </>
        ) : null}
      </ScrollView>

      <Modal
        visible={selectorIdiomaVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setSelectorIdiomaVisible(false)}
      >
        <Pressable
          style={styles.fondoModalIdioma}
          onPress={() => setSelectorIdiomaVisible(false)}
          accessibilityRole="button"
          accessibilityLabel={t("common.back")}
        >
          <View style={styles.modalIdioma} onStartShouldSetResponder={() => true}>
            <Text style={styles.modalIdiomaTitulo}>{t("profile.languageDialogTitle")}</Text>
            {([
              ["es-AR", t("profile.languageSpanish")],
              ["en", t("profile.languageEnglish")],
              ["pt-BR", t("profile.languagePortuguese")],
            ] as [IdiomaApp, string][]).map(([codigo, nombre]) => {
              const seleccionado = idioma === codigo;
              return (
                <Pressable
                  key={codigo}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: seleccionado }}
                  onPress={() => {
                    void cambiarIdioma(codigo)
                      .then(() => setSelectorIdiomaVisible(false))
                      .catch(() => setErrorIdiomaVisible(true));
                  }}
                  style={({ pressed }) => [styles.opcionIdioma, seleccionado && styles.opcionIdiomaActiva, pressed && styles.filaPresionada]}
                >
                  <Text style={[styles.opcionIdiomaTexto, seleccionado && styles.opcionIdiomaTextoActivo]}>{nombre}</Text>
                  {seleccionado ? <Icono nombre="check" tamano={18} color={colors.onPrimary} /> : null}
                </Pressable>
              );
            })}
          </View>
        </Pressable>
      </Modal>

      <DialogoAplicacion
        visible={errorIdiomaVisible}
        titulo={t("profile.language")}
        mensaje={t("profile.languageSaveError")}
        tipo="error"
        onConfirmar={() => setErrorIdiomaVisible(false)}
      />
      <DialogoAplicacion
        visible={confirmacionCierreVisible}
        titulo={t("profile.closeSessionTitle")}
        mensaje={t("profile.closeSessionMessage")}
        tipo="peligro"
        textoConfirmar={t('profile.closeSessionConfirm')}
        textoCancelar={t("profile.cancel")}
        onConfirmar={() => { void ejecutarCierreSesion(); }}
        onCancelar={() => { if (!cerrandoSesion) setConfirmacionCierreVisible(false); }}
        cargando={cerrandoSesion}
      />
      <DialogoAplicacion
        visible={errorCierreSesion !== null}
        titulo={t("profile.errorCloseTitle")}
        mensaje={errorCierreSesion ?? t("profile.errorCloseMessage")}
        tipo="error"
        onConfirmar={() => setErrorCierreSesion(null)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  contenido: {
    paddingTop: spacing.md,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  selectorSecciones: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xl,
    minHeight: 48,
    paddingHorizontal: spacing.xs,
    marginBottom: spacing.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  selectorPestana: {
    minHeight: 48,
    minWidth: 88,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    position: 'relative',
  },
  selectorPestanaTexto: {
    color: colors.textMuted,
    fontSize: 15,
    fontWeight: '600',
  },
  selectorPestanaTextoActiva: {
    color: colors.ink,
    fontWeight: '800',
  },
  selectorIndicador: {
    position: 'absolute',
    bottom: -1,
    left: spacing.sm,
    right: spacing.sm,
    height: 3,
    borderRadius: 3,
    backgroundColor: colors.primaryAction,
  },
  volverAtajos: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.xs, marginBottom: spacing.xs },
  volverAtajosTexto: { color: colors.primaryDark, fontSize: 13, fontWeight: '700' },
  cabecera: {
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...shadow.card,
  },
  avatarContenedor: { width: 88, height: 88, marginBottom: spacing.xs },
  avatarMarco: {
    width: 88,
    height: 88,
    padding: 3,
    borderRadius: 44,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonCamara: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: colors.surface,
    backgroundColor: colors.primaryAction,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.card,
  },
  nombre: {
    maxWidth: '100%',
    fontSize: fontSize.xl,
    fontWeight: '700',
    color: colors.ink,
    letterSpacing: -0.4,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
  emailNormalFila: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    width: '100%',
    marginTop: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  emailNormal: { flex: 1, minWidth: 0, flexShrink: 1, fontSize: 14, lineHeight: 20, color: colors.ink, textAlign: 'center' },
  ciudad: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs, maxWidth: '100%' },
  ciudadTexto: { flexShrink: 1, fontSize: 14, color: colors.textMuted },
  bio: { marginTop: spacing.sm, color: colors.textMuted, fontSize: 14, lineHeight: 19, textAlign: 'center' },
  perfilProgreso: {
    width: '100%',
    marginTop: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  perfilProgresoEncabezado: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  perfilChecklist: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  perfilChecklistItem: { minWidth: '46%', flexGrow: 1, flexBasis: '46%', minHeight: 30, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  perfilChecklistTexto: { flex: 1, minWidth: 0, color: colors.textMuted, fontSize: 12, lineHeight: 16, fontWeight: '600' },
  perfilChecklistTextoCompleto: { color: colors.text },
  perfilProgresoTextos: { flex: 1, minWidth: 0, gap: 2 },
  perfilProgresoTitulo: { color: colors.ink, fontSize: 13, fontWeight: '800' },
  perfilProgresoDetalle: { color: colors.textMuted, fontSize: 11, lineHeight: 15 },
  perfilProgresoPorcentaje: { color: colors.primaryDark, fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] },
  perfilProgresoPista: { height: 6, overflow: 'hidden', borderRadius: radius.pill, backgroundColor: colors.border },
  perfilProgresoRelleno: { height: '100%', borderRadius: radius.pill, backgroundColor: colors.primaryAction },
  perfilProgresoAccion: { minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: spacing.xs },
  perfilProgresoAccionTexto: { color: colors.primaryDark, fontSize: 12, fontWeight: '800' },
  seccion: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    color: colors.textMuted,
    marginTop: spacing.mdPlus,
    marginBottom: spacing.smPlus,
    marginHorizontal: spacing.xs,
  },
  grupo: {
    padding: 0,
    marginBottom: spacing.sm,
    overflow: 'hidden',
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  fila: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: spacing.md,
  },
  filaBorde: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  filaPresionada: { opacity: 0.74 },
  botonPresionado: { opacity: 0.82, transform: [{ scale: 0.97 }] },
  filaIcono: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  filaIconoPeligro: { backgroundColor: colors.dangerBg },
  filaTextos: { flex: 1, minWidth: 0, justifyContent: 'center', gap: 2 },
  filaTituloFila: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minWidth: 0 },
  filaTitulo: { flex: 1, minWidth: 0, color: colors.ink, fontSize: 15, lineHeight: 21, fontWeight: '700', letterSpacing: -0.1 },
  filaTituloPeligro: { color: colors.danger },
  filaSubtitulo: { color: colors.textMuted, fontSize: 13, lineHeight: 18 },
  etiquetaIdioma: {
    minHeight: 28,
    minWidth: 54,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  etiquetaIdiomaTexto: { color: colors.primaryDark, fontSize: 12, fontWeight: '800', letterSpacing: 0.4 },
  etiquetaProximamente: {
    minHeight: 28,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  etiquetaProximamenteTexto: {
    color: colors.primaryDark,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.35,
  },
  fondoModalIdioma: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg, backgroundColor: colors.overlay },
  modalIdioma: { width: '100%', maxWidth: 360, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.surface, gap: spacing.sm, ...shadow.raised },
  modalIdiomaTitulo: { color: colors.ink, fontSize: fontSize.lg, fontWeight: '800', marginBottom: spacing.xs },
  opcionIdioma: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.background },
  opcionIdiomaActiva: { backgroundColor: colors.primaryAction },
  opcionIdiomaTexto: { color: colors.ink, fontSize: 15, fontWeight: '600' },
  opcionIdiomaTextoActivo: { color: colors.onPrimary },
  cerrarSesion: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    backgroundColor: 'transparent',
  },
  iconoCerrarSesion: {
    width: dimensions.touchTarget,
    height: dimensions.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cerrarSesionTextos: { flex: 1, minWidth: 0, gap: 2 },
  cerrarSesionTitulo: { color: reservationColors.danger, fontSize: 16, fontWeight: '800' },
  version: { color: colors.textMuted, fontSize: 13, textAlign: 'center', marginTop: spacing.md },
});
