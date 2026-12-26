// Archivo: mobile/src/presentation/screens/PantallaPerfilPublico.tsx
/**
 * Perfil público seguro de una persona de Ruta Compartida.
 * Solo presenta campos devueltos por el endpoint público; nunca consume /me.
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { colors, fontSize, radius, shadow, spacing } from '../../core/theme/theme';
import { useAuth } from '../context/AuthContext';
import { Avatar } from '../components/Avatar';
import { Encabezado } from '../components/Encabezado';
import { ErrorBanner } from '../components/errors/BannerError';
import { EstadoVacio } from '../components/EstadoVacio';
import { SkeletonPerfilPublico } from '../components/SkeletonContenido';
import { BotonAccion } from '../components/BotonAccion';
import { Icono } from '../components/Icono';
import { ScreenContainer } from '../components/ScreenContainer';
import { useDialogosAplicacion } from '../hooks/useDialogosAplicacion';
import { useServiciosPerfilPublico } from '../hooks/useServiciosPerfilPublico';
import { useDatosPerfilPublico, type TipoChatPublico } from '../hooks/useDatosPerfilPublico';
import { presentarMesAnioPerfil } from '../utils/PresentacionFechaPerfil';

interface Props {
  usuarioId: string;
  onVolver: () => void;
  onAbrirChat: (conversacionId: string, tipo: TipoChatPublico) => void;
}

function fechaResena(valor: string): string {
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime())
    ? ''
    : fecha.toLocaleDateString('es-AR', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function PerfilPublicoScreen({ usuarioId, onVolver, onAbrirChat }: Props) {
  const servicios = useServiciosPerfilPublico();
  const { alertar, renderDialogo, renderToast } = useDialogosAplicacion();
  const { usuario } = useAuth();
  const {
    perfil,
    error,
    cargando,
    conversacion,
    cargandoChat,
    cargarPerfil,
  } = useDatosPerfilPublico({
    usuarioId,
    usuarioActualId: usuario?.googleId,
    servicios,
  });
  const [procesando, setProcesando] = useState(false);
  const [reporteVisible, setReporteVisible] = useState(false);
  const [motivoReporte, setMotivoReporte] = useState('');
  const [errorReporte, setErrorReporte] = useState<string | null>(null);
  const [resenasExpandidas, setResenasExpandidas] = useState<string[]>([]);
  const procesandoRef = useRef(false);
  const montadaRef = useRef(true);

  useEffect(() => {
    montadaRef.current = true;
    return () => { montadaRef.current = false; };
  }, []);
  const confirmarBloqueo = () => {
    if (!perfil || procesando || procesandoRef.current) return;
    alertar(
      'Bloquear a ' + perfil.nombre,
      'Esta persona no podrá iniciar nuevas interacciones con vos. Podés revisar los bloqueos desde las opciones de tu cuenta.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Bloquear',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              if (procesandoRef.current) return;
              procesandoRef.current = true;
              setProcesando(true);
              try {
                await servicios.bloquearUsuario(usuarioId);
                if (!montadaRef.current) return;
                alertar('Perfil bloqueado', 'Se guardó el bloqueo.', [{ text: 'Entendido', onPress: onVolver }]);
              } catch (e) {
                alertar('No se pudo bloquear', e instanceof Error ? e.message : 'Intentá nuevamente.');
              } finally {
                procesandoRef.current = false;
                if (montadaRef.current) setProcesando(false);
              }
            })();
          },
        },
      ],
    );
  };

  const enviarReporte = async () => {
    if (!perfil || procesando || procesandoRef.current) return;
    const motivo = motivoReporte.trim();
    if (motivo.length < 10) {
      setErrorReporte('Contanos un poco más (al menos 10 caracteres).');
      return;
    }
    procesandoRef.current = true;
    setProcesando(true);
    setErrorReporte(null);
    try {
      const respuesta = await servicios.registrarTicket({
        nombre: usuario?.nombre?.trim() || 'Usuario de Ruta Compartida',
        email: usuario?.email?.trim() || '',
        tipo: 'seguridad',
        asunto: `Reporte de perfil: ${perfil.nombre}`.slice(0, 120),
        descripcion: [
          'Reporte enviado desde un perfil público.',
          `Usuario reportado (referencia interna): ${perfil.usuario_id}`,
          `Nombre visible: ${perfil.nombre}`,
          '',
          'Motivo:',
          motivo,
        ].join('\n'),
        origen: 'mobile',
      });
      if (!montadaRef.current) return;
      setReporteVisible(false);
      setMotivoReporte('');
      alertar('Reporte enviado', `Gracias por avisarnos. Referencia: ${respuesta.id || 'Registrada'}.`);
    } catch (e) {
      if (montadaRef.current) {
        setErrorReporte(e instanceof Error ? e.message : 'No pudimos registrar el reporte. Intentá nuevamente.');
      }
    } finally {
      procesandoRef.current = false;
      if (montadaRef.current) setProcesando(false);
    }
  };

  const puedeAbrirChat = Boolean(conversacion && !cargandoChat && perfil && usuario?.googleId !== usuarioId);
  const nombreVehiculo = perfil?.vehiculo?.marca_modelo?.trim() || 'Vehículo registrado';
  const colorVehiculo = perfil?.vehiculo?.color?.trim() || '';
  const versionVehiculo = perfil?.vehiculo?.version?.trim() || '';
  const fotoVehiculo = perfil?.vehiculo?.foto_vehiculo?.trim() || '';
  const anioVehiculo = typeof perfil?.vehiculo?.anio === 'number'
    && Number.isInteger(perfil.vehiculo.anio)
    && perfil.vehiculo.anio > 0
    ? String(perfil.vehiculo.anio)
    : '';
  const fechaMiembro = presentarMesAnioPerfil(perfil?.miembro_desde);
  const fechaConductor = presentarMesAnioPerfil(perfil?.conductor_desde);

  return (
    <ScreenContainer>
      <ScrollView
        contentContainerStyle={styles.contenido}
        showsVerticalScrollIndicator={false}
      >
        <Encabezado titulo="Perfil" subtitulo="Información pública de esta persona y su actividad en Ruta Compartida." onVolver={onVolver} />

        {cargando ? (
          <SkeletonPerfilPublico />
        ) : error ? (
          <View style={styles.errorContenedor}>
            <ErrorBanner mensaje={error} accionTitulo="Reintentar" onAccion={() => { void cargarPerfil(); }} />
            <BotonAccion label="Volver" accessibilityLabel="Volver al perfil anterior" onPress={onVolver} variante="secundario" anchoCompleto />
          </View>
        ) : perfil ? (
          <>
            <View style={styles.tarjetaCabecera}>
              <Avatar nombre={perfil.nombre} foto={perfil.foto ?? undefined} tamano={92} />
              <View style={styles.nombreFila}>
                <Text style={styles.nombre}>{perfil.nombre}</Text>
                {perfil.conductor_verificado ? (
                  <View style={styles.insignia}>
                    <Icono nombre="shield" tamano={14} color={colors.success} />
                    <Text style={styles.insigniaTexto}>Verificado</Text>
                  </View>
                ) : null}
                {perfil.mochilero?.insignia_visible ? (
                  <View style={styles.insignia}>
                    <Icono nombre="map-pin" tamano={14} color={colors.primaryDark} />
                    <Text style={styles.insigniaTexto}>Mochilero/a</Text>
                  </View>
                ) : null}
              </View>
              {perfil.ciudad?.trim() ? (
                <View style={styles.ciudadFila}>
                  <Icono nombre="map-pin" tamano={15} color={colors.textMuted} />
                  <Text style={styles.ciudad}>{perfil.ciudad.trim()}</Text>
                </View>
              ) : null}
              {perfil.bio?.trim() ? <Text style={styles.bio}>{perfil.bio.trim()}</Text> : null}

              {(fechaMiembro || (perfil.es_conductor && fechaConductor)) ? (
                <View style={styles.antiguedad} accessibilityLabel={[
                  fechaMiembro ? `Miembro desde ${fechaMiembro}` : null,
                  perfil.es_conductor && fechaConductor
                    ? `${perfil.conductor_desde_referencial ? 'Actividad registrada desde' : 'Conductor desde'} ${fechaConductor}`
                    : null,
                ].filter(Boolean).join('. ')}>
                  {fechaMiembro ? (
                    <View style={styles.antiguedadDato}>
                      <Icono nombre="calendar" tamano={14} color={colors.textMuted} />
                      <Text style={styles.antiguedadTexto}>Miembro desde {fechaMiembro}</Text>
                    </View>
                  ) : null}
                  {perfil.es_conductor && fechaConductor ? (
                    <View style={styles.antiguedadDato}>
                      <Icono nombre="car" tamano={14} color={colors.textMuted} />
                      <Text style={styles.antiguedadTexto}>
                        {perfil.conductor_desde_referencial ? 'Actividad registrada desde' : 'Conductor desde'} {fechaConductor}
                      </Text>
                    </View>
                  ) : null}
                  {perfil.es_conductor && fechaConductor && perfil.conductor_desde_referencial ? (
                    <Text style={styles.antiguedadNota}>
                      Fecha orientativa basada en el primer vehículo registrado
                    </Text>
                  ) : null}
                </View>
              ) : null}

              {perfil.es_conductor ? (
                <View
                  style={styles.estadisticas}
                  accessibilityLabel={`${perfil.viajes_finalizados} viajes finalizados. Valoración promedio: ${typeof perfil.valoracion_promedio === 'number' ? perfil.valoracion_promedio.toLocaleString('es-AR', { maximumFractionDigits: 2 }) : 'Sin calificaciones'}. ${perfil.cantidad_calificaciones} reseñas.`}
                >
                  <View style={styles.estadistica}>
                    <Text style={styles.estadisticaValor}>{perfil.viajes_finalizados}</Text>
                    <Text style={styles.estadisticaEtiqueta}>Viajes</Text>
                  </View>
                  <View style={styles.divisorEstadistica} />
                  <View style={styles.estadistica}>
                    <View style={styles.valoracionFila}>
                      <Icono nombre="star" tamano={15} color={colors.warning} />
                      <Text style={styles.estadisticaValor}>
                        {typeof perfil.valoracion_promedio === 'number'
                          ? perfil.valoracion_promedio.toLocaleString('es-AR', { maximumFractionDigits: 2 })
                          : '—'}
                      </Text>
                    </View>
                    <Text style={styles.estadisticaEtiqueta}>Promedio</Text>
                  </View>
                  <View style={styles.divisorEstadistica} />
                  <View style={styles.estadistica}>
                    <Text style={styles.estadisticaValor}>{perfil.cantidad_calificaciones}</Text>
                    <Text style={styles.estadisticaEtiqueta}>Reseñas</Text>
                  </View>
                </View>
              ) : null}
            </View>

            {perfil.vehiculo ? (
              <View style={styles.vehiculoTarjeta} accessibilityLabel={`Vehículo del conductor: ${nombreVehiculo}${colorVehiculo ? `, color ${colorVehiculo}` : ''}${anioVehiculo ? `, año ${anioVehiculo}` : ''}`}>
                <View style={styles.vehiculoCabecera}>
                  {fotoVehiculo ? (
                    <Image
                      source={{ uri: fotoVehiculo }}
                      style={styles.vehiculoIconoHero}
                      resizeMode="cover"
                      accessibilityLabel={`Foto del vehículo ${nombreVehiculo}`}
                    />
                  ) : (
                    <View style={styles.vehiculoIconoHero}>
                      <Icono nombre="truck" tamano={23} color={colors.primaryDark} />
                    </View>
                  )}
                  <View style={styles.vehiculoInfoPrincipal}>
                    <Text style={styles.vehiculoEyebrow}>VEHÍCULO DEL CONDUCTOR</Text>
                    <Text style={styles.vehiculoNombre} numberOfLines={2}>{nombreVehiculo}</Text>
                  </View>
                </View>
                {(versionVehiculo || colorVehiculo || anioVehiculo) ? (
                  <View style={styles.vehiculoDetalles}>
                    {versionVehiculo ? (
                      <View style={styles.vehiculoDato}>
                        <Icono nombre="tag" tamano={14} color={colors.textMuted} />
                        <Text style={styles.vehiculoDatoTexto}>Versión · {versionVehiculo}</Text>
                      </View>
                    ) : null}
                    {colorVehiculo ? (
                      <View style={styles.vehiculoDato}>
                        <Icono nombre="droplet" tamano={14} color={colors.textMuted} />
                        <Text style={styles.vehiculoDatoTexto}>Color · {colorVehiculo}</Text>
                      </View>
                    ) : null}
                    {anioVehiculo ? (
                      <View style={styles.vehiculoDato}>
                        <Icono nombre="calendar" tamano={14} color={colors.textMuted} />
                        <Text style={styles.vehiculoDatoTexto}>Año · {anioVehiculo}</Text>
                      </View>
                    ) : null}
                  </View>
                ) : null}
                <View style={styles.notaPrivacidadFila}>
                  <Icono nombre="lock" tamano={13} color={colors.textMuted} />
                  <Text style={styles.notaPrivacidad}>
                    La patente y los identificadores del vehículo permanecen privados.
                  </Text>
                </View>
              </View>
            ) : null}

            {perfil.mochilero?.destinos_visitados?.length ? (
              <View style={styles.seccionTarjeta}>
                <View style={styles.seccionTituloFila}>
                  <View style={styles.iconoSeccion}><Icono nombre="map-pin" tamano={18} color={colors.primaryDark} /></View>
                  <Text style={styles.seccionTitulo}>Destinos que visitó</Text>
                </View>
                {perfil.mochilero.destinos_visitados.map(destino => (
                  <View key={destino.id} style={styles.resena}>
                    <Text style={styles.resenaAutor}>{destino.nombre}</Text>
                    <Text style={styles.textoSecundario}>{destino.localidad}, {destino.provincia}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            {perfil.es_conductor ? (
              <View style={styles.seccionTarjeta}>
                <View style={styles.seccionTituloFila}>
                  <View style={styles.iconoSeccion}><Icono nombre="star" tamano={18} color={colors.primaryDark} /></View>
                  <Text style={styles.seccionTitulo}>Opiniones de pasajeros</Text>
                </View>
                {perfil.resenas.length ? perfil.resenas.map((resena, indice) => {
                  const claveResena = `${resena.fecha}-${indice}`;
                  const comentarioCompleto = resenasExpandidas.includes(claveResena);
                  const comentario = resena.comentario.trim();
                  const puedeExpandir = comentario.length > 180;
                  return (
                  <View key={claveResena} style={[styles.resena, indice === 0 && styles.resenaPrimera]}>
                    <View style={styles.resenaCabecera}>
                      <Text style={styles.resenaAutor}>{resena.nombre || 'Usuario'}</Text>
                      <Text style={styles.resenaFecha}>{fechaResena(resena.fecha)}</Text>
                    </View>
                    <View style={styles.resenaPuntaje}>
                      {Array.from({ length: 5 }, (_, punto) => (
                        <Icono key={punto} nombre="star" tamano={12} color={punto < resena.puntaje ? colors.warning : colors.border} />
                      ))}
                    </View>
                    {comentario ? (
                      <>
                        <Text style={styles.resenaComentario} numberOfLines={comentarioCompleto ? undefined : 4}>
                          {comentario}
                        </Text>
                        {puedeExpandir ? (
                          <Pressable
                            testID={`review-toggle-${indice}`}
                            accessibilityRole="button"
                            accessibilityLabel={comentarioCompleto ? 'Mostrar menos del comentario' : `Ver comentario completo de ${resena.nombre || 'este pasajero'}`}
                            accessibilityHint={comentarioCompleto ? 'Contrae el comentario.' : 'Expande el comentario para leerlo completo.'}
                            onPress={() => setResenasExpandidas(actual => comentarioCompleto
                              ? actual.filter(clave => clave !== claveResena)
                              : [...actual, claveResena])}
                            hitSlop={6}
                            style={styles.resenaExpandir}
                          >
                            <Text style={styles.resenaExpandirTexto}>
                              {comentarioCompleto ? 'Mostrar menos' : 'Ver comentario completo'}
                            </Text>
                            <Icono nombre={comentarioCompleto ? 'chevron-up' : 'chevron-down'} tamano={14} color={colors.primaryDark} />
                          </Pressable>
                        ) : null}
                      </>
                    ) : <Text style={styles.textoSecundario}>Sin comentario escrito.</Text>}
                  </View>
                  );
                }) : (
                  <EstadoVacio icono="message-circle" titulo="Todavía no tiene reseñas" />
                )}
              </View>
            ) : null}

            <View style={styles.acciones}>
              {puedeAbrirChat ? (
                <BotonAccion
                  label="Enviar mensaje"
                  accessibilityLabel={`Enviar mensaje a ${perfil.nombre}`}
                  variante="principal"
                  onPress={() => {
                    if (conversacion) onAbrirChat(conversacion.id, conversacion.tipo);
                  }}
                  leadingIcon={<Icono nombre="message-circle" tamano={18} color={colors.onPrimary} />}
                  style={styles.botonPrincipal}
                  labelStyle={styles.botonPrincipalTexto}
                />
              ) : cargandoChat ? (
                <View style={styles.estadoChat}>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text style={styles.textoSecundario}>Comprobando opciones de contacto…</Text>
                </View>
              ) : null}
              <View style={styles.accionesSecundarias}>
                <BotonAccion
                  label="Reportar"
                  accessibilityLabel={`Reportar perfil de ${perfil.nombre}`}
                  variante="contorno"
                  onPress={() => { setErrorReporte(null); setReporteVisible(true); }}
                  leadingIcon={<Icono nombre="flag" tamano={16} color={colors.textMuted} />}
                  style={styles.botonSecundario}
                  labelStyle={styles.botonSecundarioTexto}
                />
                {usuario?.googleId !== usuarioId ? (
                  <BotonAccion
                    label="Bloquear"
                    accessibilityLabel={`Bloquear a ${perfil.nombre}`}
                    variante="peligro"
                    cargando={procesando}
                    onPress={confirmarBloqueo}
                    leadingIcon={<Icono nombre="slash" tamano={16} color={colors.danger} />}
                    style={styles.botonSecundario}
                    labelStyle={styles.botonBloquearTexto}
                  />
                ) : null}
              </View>
            </View>
          </>
        ) : (
          <EstadoVacio icono="user" titulo="Perfil no disponible" detalle="Es posible que la cuenta haya sido eliminada o que no tengas permiso para verla." />
        )}
      </ScrollView>

      <Modal
        visible={reporteVisible}
        transparent
        animationType="fade"
        onRequestClose={() => { if (!procesando) setReporteVisible(false); }}
      >
        <KeyboardAvoidingView
          style={styles.modalFondo}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Pressable accessibilityRole="button" accessibilityLabel="Cerrar reporte de perfil" style={StyleSheet.absoluteFill} onPress={() => { if (!procesando) setReporteVisible(false); }} />
          <View style={styles.modalTarjeta}>
            <View style={styles.modalTituloFila}>
              <View style={styles.iconoSeccion}><Icono nombre="flag" tamano={18} color={colors.primaryDark} /></View>
              <Text style={styles.seccionTitulo}>Reportar perfil</Text>
            </View>
            <Text style={styles.textoSecundario}>
              El reporte se envía al equipo de seguridad. No se comparte públicamente.
            </Text>
            <TextInput
              value={motivoReporte}
              onChangeText={valor => { setMotivoReporte(valor); setErrorReporte(null); }}
              placeholder="Contanos qué ocurrió y por qué te preocupa este perfil"
              placeholderTextColor={colors.textMuted}
              multiline
              textAlignVertical="top"
              maxLength={1800}
              editable={!procesando}
              accessibilityLabel="Motivo del reporte"
              style={styles.campoReporte}
            />
            {errorReporte ? <Text style={styles.errorReporte} accessibilityRole="alert">{errorReporte}</Text> : null}
            <View style={styles.modalAcciones}>
              <BotonAccion label="Cancelar" onPress={() => setReporteVisible(false)} variante="texto" disabled={procesando} style={styles.modalCancelar} labelStyle={styles.botonSecundarioTexto} />
              <BotonAccion label="Enviar reporte" onPress={() => { void enviarReporte(); }} variante="principal" cargando={procesando} leadingIcon={<Icono nombre="send" tamano={16} color={colors.onPrimary} />} style={styles.modalEnviar} labelStyle={styles.botonPrincipalTexto} />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
      {renderDialogo}
      {renderToast}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  contenido: { flexGrow: 1, paddingBottom: spacing.xl, gap: spacing.xs },
  errorContenedor: { gap: spacing.md },
  tarjetaCabecera: { alignItems: 'center', backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, borderRadius: radius.lg, paddingHorizontal: spacing.lg, paddingVertical: spacing.lg, marginBottom: spacing.md, ...shadow.card },
  nombreFila: { alignItems: 'center', gap: spacing.xs, marginTop: spacing.md, width: '100%' },
  nombre: { color: colors.ink, fontSize: fontSize.xl, lineHeight: 34, fontWeight: '700', textAlign: 'center', letterSpacing: -0.35 },
  insignia: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: radius.pill, backgroundColor: colors.successBg, paddingHorizontal: spacing.sm, paddingVertical: 5 },
  insigniaTexto: { color: colors.success, fontSize: 12, fontWeight: '700' },
  ciudadFila: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, marginTop: spacing.sm },
  ciudad: { color: colors.textMuted, fontSize: fontSize.sm },
  bio: { color: colors.text, fontSize: fontSize.sm, lineHeight: 21, marginTop: spacing.md, textAlign: 'center' },
  antiguedad: {
    width: '100%',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  antiguedadDato: { minHeight: 26, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  antiguedadTexto: { color: colors.textMuted, fontSize: 12, lineHeight: 17, fontWeight: '600' },
  antiguedadNota: { color: colors.textMuted, fontSize: 11, lineHeight: 15, textAlign: 'center' },
  estadisticas: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', width: '100%', backgroundColor: colors.background, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, borderRadius: radius.lg, marginTop: spacing.lg, paddingVertical: spacing.md, paddingHorizontal: spacing.sm },
  estadistica: { flex: 1, alignItems: 'center', gap: 3 },
  estadisticaValor: { color: colors.ink, fontSize: 22, lineHeight: 28, fontWeight: '800', fontVariant: ['tabular-nums'] },
  valoracionFila: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  estadisticaEtiqueta: { color: colors.textMuted, fontSize: 13, textAlign: 'center', fontWeight: '600' },
  divisorEstadistica: { width: StyleSheet.hairlineWidth, height: 35, backgroundColor: colors.border },
  seccionTarjeta: { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, marginBottom: spacing.md, ...shadow.card },
  seccionTituloFila: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md, paddingBottom: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  modalTituloFila: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  iconoSeccion: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  seccionTitulo: { flex: 1, color: colors.ink, fontSize: fontSize.md, fontWeight: '700' },
  vehiculoTarjeta: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    ...shadow.card,
  },
  vehiculoCabecera: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  vehiculoIconoHero: {
    width: 56,
    height: 56,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
  },
  vehiculoInfoPrincipal: { flex: 1, minWidth: 0, gap: 4 },
  vehiculoEyebrow: { color: colors.primaryDark, fontSize: 11, lineHeight: 14, fontWeight: '800', letterSpacing: 0.65 },
  vehiculoNombre: { color: colors.ink, fontSize: fontSize.md, lineHeight: 22, fontWeight: '800' },
  vehiculoDetalles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.md },
  vehiculoDato: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.background,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  vehiculoDatoTexto: { color: colors.text, fontSize: 12, fontWeight: '600' },
  notaPrivacidadFila: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  notaPrivacidad: { flex: 1, color: colors.textMuted, fontSize: 11, lineHeight: 16 },
  textoSecundario: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 20, marginTop: spacing.xs },
  resena: { paddingVertical: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, gap: spacing.sm },
  resenaPrimera: { borderTopWidth: 0, paddingTop: 0 },
  resenaCabecera: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  resenaAutor: { flex: 1, color: colors.ink, fontSize: 13, fontWeight: '700' },
  resenaFecha: { color: colors.textMuted, fontSize: 12 },
  resenaPuntaje: { flexDirection: 'row', gap: 2 },
  resenaComentario: { color: colors.text, fontSize: fontSize.sm, lineHeight: 20 },
  resenaExpandir: { minHeight: 36, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: spacing.xs, paddingVertical: spacing.xs },
  resenaExpandirTexto: { color: colors.primaryDark, fontSize: 12, fontWeight: '700' },
  acciones: { gap: spacing.sm, marginTop: spacing.xs },
  botonPrincipal: { minHeight: 50, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: spacing.sm, borderRadius: radius.md, paddingHorizontal: spacing.md, backgroundColor: colors.primaryAction },
  botonPrincipalTexto: { color: colors.onPrimary, fontSize: fontSize.sm, fontWeight: '700' },
  estadoChat: { minHeight: 44, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: spacing.sm },
  accionesSecundarias: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  botonSecundario: { minHeight: 46, flex: 1, minWidth: 132, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: spacing.xs, borderRadius: radius.md, paddingHorizontal: spacing.sm, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  botonSecundarioTexto: { color: colors.textMuted, fontSize: 12, fontWeight: '700' },
  botonBloquearTexto: { color: colors.danger, fontSize: 12, fontWeight: '700' },
  modalFondo: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg, backgroundColor: colors.overlayModal },
  modalTarjeta: { width: '100%', maxWidth: 480, padding: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  campoReporte: { minHeight: 120, maxHeight: 240, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.md, color: colors.text, backgroundColor: colors.background, marginTop: spacing.md },
  errorReporte: { color: colors.danger, fontSize: 12, lineHeight: 17, marginTop: spacing.sm },
  modalAcciones: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  modalCancelar: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: radius.md },
  modalEnviar: { flex: 1.3, minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, borderRadius: radius.md, paddingHorizontal: spacing.sm, backgroundColor: colors.primaryAction },
});
