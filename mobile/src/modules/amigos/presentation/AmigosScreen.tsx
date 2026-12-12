// Archivo: mobile/src/modules/amigos/presentation/AmigosScreen.tsx
/** Gestiona la lista de amistades, invitaciones y solicitudes recibidas. */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { colors, fontSize, radius, spacing } from '../../../core/theme/theme';
import type {
  Amigo,
  InvitacionAmistad,
  SolicitudAmistad,
  VistaInvitacionAmistad,
} from '../domain/Amistad';
import type { ServiciosAmigos } from './ServiciosAmigos';
import { Avatar } from '../../../presentation/components/Avatar';
import { Encabezado } from '../../../presentation/components/Encabezado';
import { EstadoVacio } from '../../../presentation/components/EstadoVacio';
import { BotonAccion } from '../../../presentation/components/BotonAccion';
import { ErrorBanner } from '../../../presentation/components/errors/BannerError';
import { Icono } from '../../../presentation/components/Icono';
import { ScreenContainer } from '../../../presentation/components/ScreenContainer';
import { SkeletonLista } from '../../../presentation/components/SkeletonLista';
import { BotonPrincipal } from '../../../presentation/components/BotonPrincipal';
import { useDialogosAplicacion } from '../../../presentation/hooks/useDialogosAplicacion';

interface Props {
  onVolver: () => void;
  onAbrirConversacion: (id: string) => void;
  codigoInicial?: string;
  servicios: ServiciosAmigos;
}

export function AmigosScreen({ onVolver, onAbrirConversacion, codigoInicial, servicios }: Props) {
  const { alertar, renderDialogo, renderToast } = useDialogosAplicacion();
  const [amigos, setAmigos] = useState<Amigo[]>([]);
  const [solicitudes, setSolicitudes] = useState<SolicitudAmistad[]>([]);
  const [vistaInvitacion, setVistaInvitacion] = useState<VistaInvitacionAmistad | null>(null);
  const [invitacion, setInvitacion] = useState<InvitacionAmistad | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [procesando, setProcesando] = useState<string | null>(null);
  const codigoProcesado = useRef('');
  const operacionAmigoRef = useRef(false);

  const consultaListaRef = useRef(0);
  const montadaRef = useRef(true);

  useEffect(() => {
    montadaRef.current = true;
    return () => {
      montadaRef.current = false;
      consultaListaRef.current += 1;
    };
  }, []);

  const cargar = useCallback(async () => {
    if (!montadaRef.current) return;
    const consulta = ++consultaListaRef.current;
    setCargando(true);
    setError(null);
    try {
      const [resultadoAmigos, resultadoSolicitudes] = await Promise.allSettled([
        servicios.obtenerAmigos(),
        servicios.obtenerSolicitudes(),
      ]);
      if (!montadaRef.current || consulta !== consultaListaRef.current) return;
      if (resultadoAmigos.status === 'fulfilled') {
        setAmigos(resultadoAmigos.value);
      } else setAmigos([]);
      if (resultadoSolicitudes.status === 'fulfilled') setSolicitudes(resultadoSolicitudes.value);
      else setSolicitudes([]);
      // Cargamos lo que esté disponible sin bloquear la lista de amigos por un endpoint secundario.
      if (resultadoAmigos.status === 'rejected' || resultadoSolicitudes.status === 'rejected') {
        setError(resultadoAmigos.status === 'rejected'
          ? 'No se pudo cargar la lista. Deslizá hacia abajo para volver a intentar.'
          : 'No se pudieron cargar las solicitudes. La lista de amigos sí está disponible.');
      }
    } catch (e) {
      if (montadaRef.current && consulta === consultaListaRef.current) {
        setError(e instanceof Error ? e.message : 'No se pudo cargar la sección de amigos.');
      }
    } finally {
      if (montadaRef.current && consulta === consultaListaRef.current) setCargando(false);
    }
  }, [servicios]);

  useEffect(() => {
    // Carga inicial de recursos externos; cargar gestiona el estado según el resultado de la API.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargar();
  }, [cargar]);

  useEffect(() => {
    if (!codigoInicial || codigoProcesado.current === codigoInicial) return;
    codigoProcesado.current = codigoInicial;
    let vigente = true;
    servicios.obtenerVistaInvitacion(codigoInicial)
      .then(resultado => {
        if (vigente && montadaRef.current) setVistaInvitacion(resultado);
      })
      .catch(e => {
        if (vigente && montadaRef.current) {
          alertar('No se pudo abrir la invitación', e instanceof Error ? e.message : 'Pedí un enlace nuevo.');
        }
      });
    return () => { vigente = false; };
  }, [codigoInicial, alertar, servicios]);

  const compartirInvitacion = async () => {
    if (operacionAmigoRef.current || !montadaRef.current) return;
    operacionAmigoRef.current = true;
    setProcesando('invitacion');
    try {
      const creada = await servicios.crearInvitacion();
      if (!montadaRef.current) return;
      setInvitacion(creada);
      await Share.share({ message: creada.mensaje, url: creada.url, title: 'Invitación a Ruta Compartida' });
    } catch (e) {
      if (montadaRef.current) alertar('No se pudo crear la invitación', e instanceof Error ? e.message : 'Intentá de nuevo.');
    } finally {
      operacionAmigoRef.current = false;
      if (montadaRef.current) setProcesando(null);
    }
  };

  const aceptarInvitacion = async () => {
    if (!vistaInvitacion || operacionAmigoRef.current || !montadaRef.current) return;
    operacionAmigoRef.current = true;
    setProcesando('aceptar-invitacion');
    try {
      const resultado = await servicios.aceptarInvitacion(vistaInvitacion.codigo);
      if (!montadaRef.current) return;
      setVistaInvitacion({ ...vistaInvitacion, estado: 'aceptada' });
      await cargar();
      alertar('¡Ya son amigos!', 'Ahora pueden comunicarse por mensajes dentro de Ruta Compartida.', [
        { text: 'Después', style: 'cancel' },
        { text: 'Enviar mensaje', onPress: () => onAbrirConversacion(resultado.conversacionId) },
      ]);
    } catch (e) {
      if (montadaRef.current) alertar('No se pudo aceptar', e instanceof Error ? e.message : 'Pedí que te compartan una nueva invitación.');
    } finally {
      operacionAmigoRef.current = false;
      if (montadaRef.current) setProcesando(null);
    }
  };

  const rechazarInvitacion = async () => {
    if (!vistaInvitacion || operacionAmigoRef.current || !montadaRef.current) return;
    operacionAmigoRef.current = true;
    setProcesando('rechazar-invitacion');
    try {
      await servicios.rechazarInvitacion(vistaInvitacion.codigo);
      if (!montadaRef.current) return;
      setVistaInvitacion({ ...vistaInvitacion, estado: 'rechazada' });
      alertar('Invitación rechazada', 'No se agregó a esta persona a tu lista de amigos.');
    } catch (e) {
      if (montadaRef.current) alertar('No se pudo rechazar', e instanceof Error ? e.message : 'Intentá de nuevo.');
    } finally {
      operacionAmigoRef.current = false;
      if (montadaRef.current) setProcesando(null);
    }
  };

  const resolverSolicitud = async (solicitud: SolicitudAmistad, aceptar: boolean) => {
    if (operacionAmigoRef.current || !montadaRef.current) return;
    operacionAmigoRef.current = true;
    setProcesando(solicitud.id);
    try {
      if (aceptar) await servicios.aceptarSolicitud(solicitud.id);
      else await servicios.rechazarSolicitud(solicitud.id);
      if (!montadaRef.current) return;
      await cargar();
    } catch (e) {
      if (montadaRef.current) alertar('No se pudo procesar la solicitud', e instanceof Error ? e.message : 'Intentá de nuevo.');
    } finally {
      operacionAmigoRef.current = false;
      if (montadaRef.current) setProcesando(null);
    }
  };

  const abrirChat = async (amigo: Amigo) => {
    if (amigo.conversacionId) {
      onAbrirConversacion(amigo.conversacionId);
      return;
    }
    await cargar();
    alertar('Conversación no disponible', 'Actualizá la lista o abrí el chat desde Mensajes.');
  };

  const persona = (nombre?: string | null, email?: string | null) => nombre?.trim() || email?.trim() || 'Contacto de Ruta Compartida';

  return (
    <ScreenContainer>
      <ScrollView
        alwaysBounceVertical
        contentContainerStyle={styles.contenido}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={cargando} onRefresh={cargar} tintColor={colors.primary} colors={[colors.primary]} />}
      >
        <Encabezado titulo="Amigos" subtitulo="Conectate y empezá a conversar" onVolver={onVolver} />
        {error ? <ErrorBanner mensaje={error} accionTitulo="Reintentar" onAccion={() => { void cargar(); }} /> : null}

        {vistaInvitacion ? (
          <View style={styles.invitacionCard}>
            <View style={styles.invitacionIcono}>
              <Icono nombre={vistaInvitacion.estado === 'pendiente' ? 'user-plus' : vistaInvitacion.estado === 'aceptada' ? 'check-circle' : 'user-x'} tamano={24} color={colors.primary} />
            </View>
            <Text style={styles.cardTitulo}>
              {vistaInvitacion.estado === 'pendiente'
                ? vistaInvitacion.nombreInvitador + ' quiere ser tu amigo'
                : vistaInvitacion.estado === 'aceptada'
                  ? '¡Ya son amigos!'
                  : vistaInvitacion.estado === 'vencida'
                    ? 'El enlace venció'
                    : 'Invitación rechazada'}
            </Text>
            <Text style={styles.cardTexto}>
              {vistaInvitacion.estado === 'pendiente'
                ? 'Si aceptás, van a poder encontrarse en la lista de amigos y enviarse mensajes dentro de Ruta Compartida.'
                : vistaInvitacion.estado === 'aceptada'
                  ? 'Ya pueden conversar por mensaje dentro de la app.'
                  : vistaInvitacion.estado === 'vencida'
                    ? 'Pedile a la persona que te envíe una invitación nueva.'
                    : 'No se creó una amistad.'}
            </Text>
            {vistaInvitacion.estado === 'pendiente' ? (
              <View style={styles.filaInvitacion}>
                <BotonPrincipal
                  titulo="Rechazar"
                  onPress={rechazarInvitacion}
                  variante="peligro"
                  deshabilitado={procesando !== null}
                  style={styles.botonRechazarInvitacion}
                  labelStyle={styles.botonRechazarTexto}
                />
                <BotonPrincipal
                  titulo="Aceptar invitación"
                  onPress={aceptarInvitacion}
                  cargando={procesando === 'aceptar-invitacion'}
                  deshabilitado={procesando !== null}
                  leadingIcon={<Icono nombre="check" color={colors.onPrimary} tamano={17} />}
                  style={styles.botonPrincipal}
                  labelStyle={styles.botonPrincipalTexto}
                />
              </View>
            ) : null}
          </View>
        ) : null}

        <View style={styles.invitacionCard}>
          <View style={styles.invitacionIcono}>
            <Icono nombre="user-plus" tamano={22} color={colors.primary} />
          </View>
          <Text style={styles.cardTitulo}>Invitá a tus amigos</Text>
          <Text style={styles.cardTexto}>Compartí un enlace por WhatsApp, mensaje o cualquier otra aplicación. Cuando la otra persona lo abra, verá tu invitación y podrá aceptarla o rechazarla. El enlace vence en 7 días.</Text>
          <BotonPrincipal
            titulo="Compartir invitación"
            onPress={compartirInvitacion}
            cargando={procesando === 'invitacion'}
            deshabilitado={procesando === 'invitacion'}
            leadingIcon={<Icono nombre="share-2" color={colors.onPrimary} tamano={17} />}
            style={[styles.botonPrincipal, styles.botonCompartirInvitacion]}
            labelStyle={styles.botonPrincipalTexto}
          />
          {invitacion ? <Text selectable style={styles.codigoAyuda}>Código: {invitacion.codigo}</Text> : null}
        </View>

        <Text style={styles.seccionTitulo}>Solicitudes de amistad</Text>
        {solicitudes.filter(s => s.direccion === 'recibida').map(solicitud => (
          <View key={solicitud.id} style={styles.personaFila}>
            <Avatar nombre={persona(solicitud.nombre)} foto={solicitud.foto ?? undefined} tamano={42} />
            <View style={styles.personaDatos}>
              <Text style={styles.personaNombre}>{persona(solicitud.nombre, solicitud.email)}</Text>
              <Text style={styles.personaEmail}>Quiere agregarte</Text>
            </View>
            <BotonAccion
              label="Aceptar"
              accessibilityLabel={`Aceptar solicitud de amistad de ${persona(solicitud.nombre, solicitud.email)}`}
              variante="principal"
              disabled={procesando === solicitud.id}
              cargando={procesando === solicitud.id}
              onPress={() => resolverSolicitud(solicitud, true)}
              style={styles.botonAgregar}
              labelStyle={styles.botonAgregarTexto}
            />
            <BotonAccion
              label=""
              accessibilityLabel={`Rechazar solicitud de amistad de ${persona(solicitud.nombre, solicitud.email)}`}
              variante="texto"
              disabled={procesando === solicitud.id}
              onPress={() => resolverSolicitud(solicitud, false)}
              leadingIcon={<Icono nombre="x" tamano={18} color={colors.textMuted} />}
              style={styles.botonRechazar}
            />
          </View>
        ))}
        {solicitudes.filter(s => s.direccion === 'enviada').map(solicitud => (
          <View key={solicitud.id} style={styles.personaFila}>
            <Avatar nombre={persona(solicitud.nombre, solicitud.email)} foto={solicitud.foto ?? undefined} tamano={42} />
            <View style={styles.personaDatos}>
              <Text style={styles.personaNombre}>{persona(solicitud.nombre, solicitud.email)}</Text>
              <Text style={styles.personaEmail}>Solicitud pendiente</Text>
            </View>
          </View>
        ))}

        <Text style={styles.seccionTitulo}>Tus amigos</Text>
        {cargando ? <SkeletonLista cantidad={4} /> : null}
        {!cargando && amigos.length === 0 ? (
          <EstadoVacio icono="users" titulo="Todavía no tenés amigos" detalle="Compartí un enlace de invitación para que puedan agregarte y empezar a conversar." />
        ) : null}
        {amigos.map(amigo => (
          <Pressable key={amigo.id} accessibilityRole="button" accessibilityLabel={`Abrir chat con ${persona(amigo.nombre, amigo.email)}`} onPress={() => abrirChat(amigo)} style={styles.personaFila}>
            <Avatar nombre={persona(amigo.nombre)} foto={amigo.foto ?? undefined} tamano={46} />
            <View style={styles.personaDatos}>
              <Text style={styles.personaNombre}>{persona(amigo.nombre, amigo.email)}</Text>
              <Text numberOfLines={1} style={styles.personaEmail}>{amigo.ultimoMensaje || 'Conversación privada'}</Text>
            </View>
            <Icono nombre="message-circle" tamano={21} color={colors.primary} />
          </Pressable>
        ))}
      </ScrollView>
      {renderDialogo}
      {renderToast}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  contenido: { paddingBottom: spacing.xl },
  invitacionCard: { padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surface, marginBottom: spacing.lg },
  invitacionIcono: { width: 42, height: 42, borderRadius: 13, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm },
  cardTitulo: { fontSize: fontSize.md, fontWeight: '700', color: colors.ink, marginBottom: spacing.xs },
  cardTexto: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 20, marginBottom: spacing.md },
  botonPrincipal: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primaryAction, borderRadius: radius.md, padding: spacing.md },
  botonPrincipalTexto: { color: colors.onPrimary, fontSize: 14, fontWeight: '700' },
  botonCompartirInvitacion: { width: '92%', maxWidth: 340, alignSelf: 'center', marginTop: spacing.xs, marginBottom: spacing.xs },
  codigoAyuda: { color: colors.textMuted, fontSize: 12, marginTop: spacing.sm },
  seccionTitulo: { color: colors.ink, fontSize: fontSize.md, fontWeight: '700', marginTop: spacing.md, marginBottom: spacing.sm },
  filaInvitacion: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  botonRechazarInvitacion: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.primarySoft },
  botonRechazarTexto: { color: colors.textMuted, fontWeight: '700' },
  personaFila: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center', paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  personaDatos: { flex: 1 },
  personaNombre: { color: colors.ink, fontWeight: '700', fontSize: 14 },
  personaEmail: { color: colors.textMuted, fontSize: 12, marginTop: 3 },
  botonAgregar: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, backgroundColor: colors.primarySoft, borderRadius: radius.md },
  botonAgregarTexto: { color: colors.primaryDark, fontWeight: '700', fontSize: 12 },
  botonRechazar: { padding: spacing.xs },
});
