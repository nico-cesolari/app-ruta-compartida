// Archivo: mobile/src/presentation/screens/PantallaEditarPerfil.tsx
/** Permite editar la información personal del perfil. */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors, fontSize, shadow, spacing } from '../../core/theme/theme';
import { Avatar } from '../components/Avatar';
import { CampoTexto } from '../components/CampoTexto';
import { Encabezado } from '../components/Encabezado';
import { DialogoAplicacion } from '../components/DialogoAplicacion';
import { ErrorBanner } from '../components/errors/BannerError';
import { useServiciosEditarPerfil } from '../hooks/useServiciosEditarPerfil';
import { BotonAccion } from '../components/BotonAccion';
import { Icono } from '../components/Icono';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { useAuth } from '../context/AuthContext';
import { mensajeDeError } from '../hooks/useErrorMensaje';
import { calcularEdadDesdeISO, fechaNacimientoVisibleAISO, formatearFechaNacimientoVisible } from '../../core/utils/fechaNacimiento';
import { presentarCorreoCuenta } from '../utils/PresentacionCorreoCuenta';
import { normalizarNombrePersona, tieneCambiosPerfilSinGuardar } from '../utils/PerfilEdicion';
import { useBorradorPerfilEdicion } from '../hooks/useBorradorPerfilEdicion';
import type { CamposPerfilBorrador } from '../utils/BorradorPerfilEdicion';

interface Props {
  onVolver: () => void;
}

export function EditarPerfilScreen({ onVolver }: Props) {
  const servicios = useServiciosEditarPerfil();
  const { usuario, actualizarUsuario } = useAuth();
  const [nombre, setNombre] = useState(usuario?.nombre ?? '');
  const [telefono, setTelefono] = useState(usuario?.telefono ?? '');
  const [ciudad, setCiudad] = useState(usuario?.ciudad ?? '');
  const [bio, setBio] = useState(usuario?.bio ?? '');
  const [fechaNacimientoTexto, setFechaNacimientoTexto] = useState(() => {
    const fecha = usuario?.fechaNacimiento;
    if (!fecha || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return '';
    return `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}/${fecha.slice(0, 4)}`;
  });
  const camposOriginales = useMemo<CamposPerfilBorrador>(() => {
    const fecha = usuario?.fechaNacimiento;
    return {
      nombre: usuario?.nombre ?? '',
      telefono: usuario?.telefono ?? '',
      ciudad: usuario?.ciudad ?? '',
      bio: usuario?.bio ?? '',
      fechaNacimientoTexto: fecha && /^\d{4}-\d{2}-\d{2}$/.test(fecha)
        ? `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}/${fecha.slice(0, 4)}`
        : '',
    };
  }, [usuario?.googleId, usuario?.nombre, usuario?.telefono, usuario?.ciudad, usuario?.bio, usuario?.fechaNacimiento]);

  const camposActuales = useMemo<CamposPerfilBorrador>(() => ({
    nombre, telefono, ciudad, bio, fechaNacimientoTexto,
  }), [nombre, telefono, ciudad, bio, fechaNacimientoTexto]);

  const aplicarBorrador = useCallback((campos: CamposPerfilBorrador) => {
    setNombre(campos.nombre);
    setTelefono(campos.telefono);
    setCiudad(campos.ciudad);
    setBio(campos.bio);
    setFechaNacimientoTexto(campos.fechaNacimientoTexto);
  }, []);

  const { restaurandoBorrador, borradorRecuperado, estadoBorrador, limpiarBorrador } =
    useBorradorPerfilEdicion({
      usuarioId: usuario?.googleId,
      original: usuario ? camposOriginales : null,
      actual: camposActuales,
      aplicar: aplicarBorrador,
    });
  const restaurandoBorradorRef = useRef(true);
  restaurandoBorradorRef.current = restaurandoBorrador;
  // undefined = sin cambios; "" = quitar foto; otro = foto nueva
  const [fotoNueva, setFotoNueva] = useState<string | undefined>(undefined);
  const [errorNombre, setErrorNombre] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [dialogoPermisoFotosVisible, setDialogoPermisoFotosVisible] = useState(false);
  const [dialogoDescartarVisible, setDialogoDescartarVisible] = useState(false);
  const guardandoRef = useRef(false);
  const cambiosSinGuardarRef = useRef(false);
  const onVolverRef = useRef(onVolver);
  onVolverRef.current = onVolver;

  useEffect(() => {
    const suscripcion = BackHandler.addEventListener('hardwareBackPress', () => {
      if (guardandoRef.current || restaurandoBorradorRef.current) return true;
      if (cambiosSinGuardarRef.current) {
        setDialogoDescartarVisible(true);
        return true;
      }
      onVolverRef.current();
      return true;
    });
    return () => suscripcion.remove();
  }, []);

  if (!usuario) {
    return null;
  }

  const fotoMostrada = fotoNueva === undefined ? usuario.foto : fotoNueva || undefined;
  const fechaNacimientoOriginal = usuario.fechaNacimiento && /^\d{4}-\d{2}-\d{2}$/.test(usuario.fechaNacimiento)
    ? `${usuario.fechaNacimiento.slice(8, 10)}/${usuario.fechaNacimiento.slice(5, 7)}/${usuario.fechaNacimiento.slice(0, 4)}`
    : '';
  const hayCambiosSinGuardar = tieneCambiosPerfilSinGuardar(
    {
      nombre: usuario.nombre ?? '',
      telefono: usuario.telefono ?? '',
      ciudad: usuario.ciudad ?? '',
      bio: usuario.bio ?? '',
      fechaNacimiento: fechaNacimientoOriginal,
      foto: usuario.foto ?? '',
    },
    {
      nombre,
      telefono,
      ciudad,
      bio,
      fechaNacimiento: fechaNacimientoTexto,
      foto: fotoNueva === undefined ? usuario.foto ?? '' : fotoNueva,
    },
  );
  cambiosSinGuardarRef.current = hayCambiosSinGuardar;
  const presentacionCorreo = presentarCorreoCuenta(usuario.email);

  const solicitarVolver = () => {
    if (guardandoRef.current || restaurandoBorrador) return;
    if (hayCambiosSinGuardar) {
      setDialogoDescartarVisible(true);
      return;
    }
    onVolver();
  };

  const descartarYVolver = () => {
    if (guardandoRef.current || restaurandoBorrador) return;
    setDialogoDescartarVisible(false);
    onVolver();
  };

  const elegirFoto = async () => {
    setError(null);
    try {
      // Un solo diálogo nativo: "RutaCompartida quiere acceder a tus fotos".
      let permiso = await servicios.consultarPermisoGaleria();
      if (permiso === 'pendiente') {
        permiso = await servicios.pedirPermisoGaleria();
        if (permiso !== 'concedido' && permiso !== 'noDisponible') {
          return; // acaba de decir que no: respetamos la decisión sin insistir
        }
      } else if (permiso === 'bloqueado') {
        // Rechazado antes: el sistema no deja volver a preguntar.
        setDialogoPermisoFotosVisible(true);
        return;
      }
      // 'concedido' o 'noDisponible' (el selector del sistema no necesita permiso).
      const foto = await servicios.elegirFoto();
      if (foto) {
        setFotoNueva(foto);
      }
    } catch (e) {
      setError(mensajeDeError(e, 'No se pudo elegir la foto.'));
    }
  };

  const guardar = async () => {
    if (guardandoRef.current) return;
    const nombreNormalizado = normalizarNombrePersona(nombre);
    if (!nombreNormalizado || !/\p{L}/u.test(nombreNormalizado)) {
      setErrorNombre('El nombre no puede estar vacío.');
      return;
    }
    setErrorNombre(undefined);
    setError(null);
    const fechaNacimientoIngresada = fechaNacimientoTexto.trim();
    const fechaNacimiento = fechaNacimientoIngresada
      ? fechaNacimientoVisibleAISO(fechaNacimientoIngresada)
      : undefined;
    if (fechaNacimientoIngresada && !fechaNacimiento) {
      setError('Ingresá una fecha real en formato DD/MM/AAAA.');
      return;
    }
    if (fechaNacimiento) {
      const edad = calcularEdadDesdeISO(fechaNacimiento);
      if (edad === null || edad < 18 || edad >= 100) {
        setError('La fecha de nacimiento debe corresponder a una persona de 18 a 99 años.');
        return;
      }
    }
    guardandoRef.current = true;
    setGuardando(true);
    try {
      const actualizado = await servicios.actualizarPerfil({
        nombre: nombreNormalizado,
        telefono: telefono.trim(),
        ciudad: ciudad.trim(),
        bio: bio.trim(),
        ...(fechaNacimientoIngresada
          ? { fechaNacimiento: fechaNacimiento! }
          : usuario.fechaNacimiento ? { fechaNacimiento: null } : {}),
        ...(fotoNueva !== undefined ? { foto: fotoNueva } : {}),
      });
      actualizarUsuario(actualizado);
      await limpiarBorrador().catch(() => undefined);
      onVolver();
    } catch (e) {
      setError(mensajeDeError(e, 'No se pudo guardar el perfil.'));
    } finally {
      guardandoRef.current = false;
      setGuardando(false);
    }
  };

  return (
    <ScreenContainer>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          contentContainerStyle={styles.contenido}
        >
          <Encabezado titulo="Editar perfil" onVolver={solicitarVolver} />
          {restaurandoBorrador ? (
            <Text style={styles.estadoBorrador}>Revisando los cambios guardados…</Text>
          ) : borradorRecuperado ? (
            <Text style={styles.estadoBorrador}>Recuperamos tu borrador. Podés continuar donde lo dejaste.</Text>
          ) : estadoBorrador === 'guardado' ? (
            <Text style={styles.estadoBorrador}>Borrador guardado automáticamente en este dispositivo.</Text>
          ) : estadoBorrador === 'error' ? (
            <Text style={[styles.estadoBorrador, styles.estadoBorradorError]}>No pudimos guardar el borrador en este dispositivo. Guardá los cambios antes de cerrar.</Text>
          ) : null}

          <View style={styles.fotoCaja}>
            <Text style={styles.fotoTitulo}>Foto de perfil</Text>
            <Pressable
              onPress={elegirFoto}
              disabled={restaurandoBorrador || guardando}
              accessibilityRole="button"
              accessibilityLabel="Cambiar foto de perfil"
              accessibilityHint="Abre la galería para elegir una nueva imagen."
            >
              <Avatar nombre={nombre || usuario.nombre} foto={fotoMostrada} tamano={104} />
              <View style={styles.camara}>
                <Icono nombre="camera" tamano={16} color="#FFF" />
              </View>
            </Pressable>
            <Text style={styles.fotoDetalle}>Tocá la cámara para cambiar tu imagen.</Text>
            {fotoMostrada ? (
              <BotonAccion
                label="Quitar foto"
                accessibilityLabel="Quitar foto de perfil"
                variante="texto"
                disabled={restaurandoBorrador || guardando}
                onPress={() => setFotoNueva('')}
                style={styles.quitar}
                labelStyle={styles.quitarTexto}
              />
            ) : null}
          </View>

          {error ? <ErrorBanner mensaje={error} onCerrar={() => setError(null)} /> : null}

          <View style={styles.formulario}>
            <View style={styles.formularioTituloFila}>
              <View style={styles.iconoSeccion}>
                <Icono nombre="user" tamano={17} color={colors.primary} />
              </View>
              <View style={styles.flexTitulo}>
                <Text style={styles.tituloSeccion}>Datos personales</Text>
              </View>
            </View>
            <CampoTexto
              etiqueta="Nombre"
              value={nombre}
              onChangeText={setNombre}
              editable={!restaurandoBorrador && !guardando}
              error={errorNombre}
              autoCapitalize="words"
              maxLength={80}
            />
            <CampoTexto
              etiqueta="Teléfono"
              placeholder="Ej: 381 555 1234"
              value={telefono}
              onChangeText={setTelefono}
              editable={!restaurandoBorrador && !guardando}
              keyboardType="phone-pad"
              maxLength={30}
            />
            <CampoTexto
              etiqueta="Ciudad"
              placeholder="Ej: Leones, Córdoba"
              value={ciudad}
              onChangeText={setCiudad}
              editable={!restaurandoBorrador && !guardando}
              autoCapitalize="words"
              maxLength={80}
            />
          </View>

          <View style={styles.formulario}>
            <View style={styles.formularioTituloFila}>
              <View style={styles.iconoSeccion}>
                <Icono nombre="shield" tamano={17} color={colors.primary} />
              </View>
              <View style={styles.flexTitulo}>
                <Text style={styles.tituloSeccion}>Cuenta</Text>
              </View>
            </View>
            <CampoTexto
              etiqueta="Correo"
              value={presentacionCorreo.valorVisible}
              editable={false}
              style={styles.deshabilitado}
            />
            <Text style={styles.ayudaCorreo}>
              {presentacionCorreo.descripcion}
            </Text>
          </View>

          <View style={styles.formulario}>
            <View style={styles.formularioTituloFila}>
              <View style={styles.iconoSeccion}>
                <Icono nombre="message-circle" tamano={17} color={colors.primary} />
              </View>
              <View style={styles.flexTitulo}>
                <Text style={styles.tituloSeccion}>Información adicional</Text>
              </View>
            </View>
            <CampoTexto
              etiqueta="Fecha de nacimiento"
              placeholder="DD/MM/AAAA"
              value={fechaNacimientoTexto}
              onChangeText={valor => setFechaNacimientoTexto(formatearFechaNacimientoVisible(valor))}
              editable={!restaurandoBorrador && !guardando}
              keyboardType="numbers-and-punctuation"
              maxLength={10}
            />
            <Text style={styles.ayudaFechaNacimiento}>
              Opcional · DD/MM/AAAA · Debés tener entre 18 y 99 años.
            </Text>
            <CampoTexto
              etiqueta="Sobre mí"
              placeholder="Contales a tus compañeros de viaje quién sos"
              value={bio}
              onChangeText={setBio}
              editable={!restaurandoBorrador && !guardando}
              autoCapitalize="sentences"
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              style={styles.bioInput}
              maxLength={300}
            />
            <Text style={styles.contadorBio} accessibilityLiveRegion="polite">
              {Array.from(bio).length}/300 caracteres
            </Text>
          </View>

          <PrimaryButton
            titulo="Guardar cambios"
            onPress={guardar}
            cargando={guardando}
            deshabilitado={!hayCambiosSinGuardar || restaurandoBorrador || guardando}
          />
        </ScrollView>
      </KeyboardAvoidingView>
      <DialogoAplicacion
        visible={dialogoDescartarVisible}
        titulo="¿Salir del editor?"
        mensaje="Tus textos se guardan como borrador en este dispositivo. Podés salir y continuar más tarde sin perderlos."
        tipo="advertencia"
        textoConfirmar="Salir y conservar borrador"
        textoCancelar="Seguir editando"
        onConfirmar={descartarYVolver}
        onCancelar={() => setDialogoDescartarVisible(false)}
      />
      <DialogoAplicacion
        visible={dialogoPermisoFotosVisible}
        titulo="Acceso a fotos desactivado"
        mensaje="Para elegir una foto de perfil, habilitá el acceso a Fotos desde los Ajustes de tu dispositivo."
        tipo="advertencia"
        textoConfirmar="Abrir Ajustes"
        textoCancelar="Ahora no"
        onConfirmar={() => {
          setDialogoPermisoFotosVisible(false);
          void Linking.openSettings().catch(() => {
            setError('No pudimos abrir Ajustes. Abrilos manualmente y habilitá el acceso a Fotos.');
          });
        }}
        onCancelar={() => setDialogoPermisoFotosVisible(false)}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  contenido: { paddingBottom: spacing.xl, gap: spacing.sm },
  estadoBorrador: { color: colors.textMuted, fontSize: fontSize.xs, lineHeight: 18, paddingHorizontal: spacing.xs },
  estadoBorradorError: { color: colors.danger },
  fotoCaja: {
    alignItems: 'center',
    marginBottom: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  fotoTitulo: { color: colors.ink, fontSize: fontSize.md, fontWeight: '700' },
  fotoDetalle: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 19, textAlign: 'center', marginBottom: spacing.sm },
  formulario: {
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  formularioTituloFila: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  iconoSeccion: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  flexTitulo: { flex: 1, minWidth: 0 },
  tituloSeccion: { color: colors.ink, fontSize: fontSize.md, fontWeight: '700' },
  camara: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.primaryAction,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow.card,
  },
  quitar: { minHeight: 44, justifyContent: 'center' },
  quitarTexto: { color: colors.textMuted, fontSize: fontSize.sm },
  deshabilitado: { color: colors.textMuted },
  ayudaCorreo: { color: colors.textMuted, fontSize: fontSize.sm, lineHeight: 19, marginTop: -spacing.xs, marginBottom: spacing.md, paddingHorizontal: spacing.xs },
  bioInput: { minHeight: 104, paddingTop: spacing.sm, paddingBottom: spacing.sm },
  contadorBio: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'right', marginTop: -spacing.sm, marginBottom: spacing.sm, fontVariant: ['tabular-nums'] },
  ayudaFechaNacimiento: { color: colors.textMuted, fontSize: fontSize.xs, lineHeight: 17, marginTop: -spacing.sm, marginBottom: spacing.md, paddingHorizontal: spacing.xs },
});
