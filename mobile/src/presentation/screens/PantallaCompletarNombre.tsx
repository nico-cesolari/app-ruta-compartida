// Archivo: mobile/src/presentation/screens/PantallaCompletarNombre.tsx
/** Solicita el nombre público necesario para completar el perfil. */

import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { colors, fontSize, spacing } from '../../core/theme/theme';
import { edadPermitidaParaUsarLaApp, fechaNacimientoVisibleAISO, formatearFechaNacimientoVisible } from '../../core/utils/fechaNacimiento';

import { CampoTexto } from '../components/CampoTexto';
import { ErrorBanner } from '../components/errors/BannerError';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenContainer } from '../components/ScreenContainer';
import { BotonVolver } from '../components/BotonVolver';

import { useServiciosEditarPerfil } from '../hooks/useServiciosEditarPerfil';
import { useBorradorPerfilEdicion } from '../hooks/useBorradorPerfilEdicion';

import { useAuth } from '../context/AuthContext';

import type { CamposPerfilBorrador } from '../utils/BorradorPerfilEdicion';

import { normalizarNombrePersona } from '../utils/PerfilEdicion';

function pareceNombreDeCorreo(nombre: string, correo: string): boolean {
  const usuarioCorreo = correo.split('@')[0]?.trim().toLocaleLowerCase('es-AR');
  const candidato = nombre.trim().toLocaleLowerCase('es-AR');

  return !candidato || candidato === usuarioCorreo || /[._\d]/.test(candidato);
}

interface Props {
  onCuentaCreada?: () => void;
  fechaNacimientoInicial?: string;
  onVolver?: () => void;
}

export function CompletarNombreScreen({
  onCuentaCreada,
  fechaNacimientoInicial,
  onVolver,
}: Props) {
  const servicios = useServiciosEditarPerfil();
  const { usuario, actualizarUsuario } = useAuth();

  const camposOriginales = useMemo<CamposPerfilBorrador>(() => {
    const fecha = usuario?.fechaNacimiento ?? fechaNacimientoInicial;

    return {
      nombre: usuario && pareceNombreDeCorreo(usuario.nombre, usuario.email)
        ? ''
        : usuario?.nombre ?? '',
      telefono: usuario?.telefono ?? '',
      ciudad: usuario?.ciudad ?? '',
      bio: usuario?.bio ?? '',
      fechaNacimientoTexto:
        fecha && /^\d{4}-\d{2}-\d{2}$/.test(fecha)
          ? `${fecha.slice(8, 10)}/${fecha.slice(5, 7)}/${fecha.slice(0, 4)}`
          : '',
    };
  }, [
    usuario?.googleId,
    usuario?.nombre,
    usuario?.email,
    usuario?.telefono,
    usuario?.ciudad,
    usuario?.bio,
    usuario?.fechaNacimiento,
    fechaNacimientoInicial,
  ]);

  const [nombre, setNombre] = useState(camposOriginales.nombre);
  const [fechaNacimiento, setFechaNacimiento] = useState(
    camposOriginales.fechaNacimientoTexto,
  );
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const guardandoRef = useRef(false);

  const camposActuales = useMemo<CamposPerfilBorrador>(
    () => ({
      ...camposOriginales,
      nombre,
      fechaNacimientoTexto: fechaNacimiento,
    }),
    [camposOriginales, nombre, fechaNacimiento],
  );

  const aplicarBorrador = useCallback((borrador: CamposPerfilBorrador) => {
    setNombre(borrador.nombre);
    setFechaNacimiento(borrador.fechaNacimientoTexto);
  }, []);

  const {
    restaurandoBorrador,
    borradorRecuperado,
    estadoBorrador,
    limpiarBorrador,
  } = useBorradorPerfilEdicion({
    usuarioId: usuario?.googleId,
    original: usuario ? camposOriginales : null,
    actual: camposActuales,
    aplicar: aplicarBorrador,
  });

  const guardar = async () => {
    if (guardandoRef.current || restaurandoBorrador || !usuario) {
      return;
    }

    const completo = normalizarNombrePersona(nombre);

    if (completo.length < 2 || !/\p{L}/u.test(completo)) {
      setError('Ingresá tu nombre para continuar.');
      return;
    }

    const fechaISO = fechaNacimientoVisibleAISO(fechaNacimiento);

    if (!fechaISO || !edadPermitidaParaUsarLaApp(fechaISO)) {
      setError('Ingresá una fecha válida. Debés tener entre 18 y 99 años.');
      return;
    }

    guardandoRef.current = true;
    setGuardando(true);
    setError(null);

    try {
      const actualizado = await servicios.actualizarPerfil({
        nombre: completo,
        fechaNacimiento: fechaISO,
      });

      await limpiarBorrador().catch(() => undefined);

      actualizarUsuario(actualizado);
      onCuentaCreada?.();
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : 'No pudimos guardar tu nombre. Revisá los datos e intentá de nuevo.',
      );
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
        {onVolver ? (
          <BotonVolver
            onPress={onVolver}
            style={styles.volver}
          />
        ) : null}

        <ScrollView
          contentContainerStyle={styles.contenido}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        >
          <View style={styles.marca}>
            <Text style={styles.marcaTexto}>RutaCompartida</Text>
          </View>

          <Text style={styles.titulo}>¡Bienvenido!</Text>

          <Text style={styles.descripcion}>
            Completá tus datos para personalizar tu perfil y mantener tu cuenta segura.
          </Text>

          {restaurandoBorrador ? (
            <Text style={styles.estadoBorrador}>
              Recuperando los datos guardados…
            </Text>
          ) : borradorRecuperado ? (
            <Text style={styles.estadoBorrador}>
              Recuperamos tu avance. Podés continuar donde lo dejaste.
            </Text>
          ) : estadoBorrador === 'guardado' ? (
            <Text style={styles.estadoBorrador}>
              Tus datos se guardan automáticamente en este dispositivo.
            </Text>
          ) : estadoBorrador === 'error' ? (
            <Text style={[styles.estadoBorrador, styles.estadoBorradorError]}>
              No pudimos guardar el avance localmente. Completá y guardá los datos antes de cerrar.
            </Text>
          ) : null}

          <View style={styles.nota}>
            <Text style={styles.notaTitulo}>Usá tu nombre real</Text>

            <Text style={styles.notaTexto}>
              Como pasajero podés elegir cómo querés aparecer. Para activar el rol de conductor, el nombre debe coincidir con el que figura en tu licencia de conducir.
            </Text>
          </View>

          {error ? (
            <ErrorBanner
              mensaje={error}
              onCerrar={() => setError(null)}
            />
          ) : null}

          <CampoTexto
            etiqueta="Nombre y apellido"
            placeholder="Ej. Nicolás Cesolari"
            value={nombre}
            onChangeText={setNombre}
            editable={!restaurandoBorrador && !guardando}
            autoCapitalize="words"
            maxLength={80}
            returnKeyType="done"
            onSubmitEditing={guardar}
          />

          <CampoTexto
            etiqueta="Fecha de nacimiento"
            placeholder="DD/MM/AAAA"
            value={fechaNacimiento}
            onChangeText={valor => {
              setFechaNacimiento(formatearFechaNacimientoVisible(valor));
              setError(null);
            }}
            editable={!restaurandoBorrador && !guardando}
            keyboardType="numbers-and-punctuation"
            maxLength={10}
            returnKeyType="done"
            onSubmitEditing={guardar}
          />

          <PrimaryButton
            titulo="Guardar y continuar"
            onPress={guardar}
            cargando={guardando}
            deshabilitado={restaurandoBorrador}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  contenido: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: spacing.xl,
  },
  marca: {
    marginBottom: spacing.xl,
  },
  marcaTexto: {
    color: colors.primaryDark,
    fontSize: fontSize.lg,
    fontWeight: '700',
  },
  titulo: {
    color: colors.ink,
    fontSize: 30,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  descripcion: {
    color: colors.textMuted,
    fontSize: fontSize.md,
    lineHeight: 24,
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
  estadoBorrador: {
    color: colors.textMuted,
    fontSize: fontSize.sm,
    lineHeight: 19,
    marginBottom: spacing.md,
  },
  estadoBorradorError: {
    color: colors.danger,
  },
  nota: {
    backgroundColor: colors.primarySoft,
    borderRadius: 18,
    padding: spacing.md + 2,
    marginBottom: spacing.lg,
  },
  notaTitulo: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: spacing.xs,
  },
  notaTexto: {
    color: colors.textMuted,
    fontSize: 13,
    lineHeight: 20,
  },
  volver: {
    position: 'absolute',
    top: 8,
    left: 4,
    zIndex: 10,
  },
});