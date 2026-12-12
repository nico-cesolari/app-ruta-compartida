// Archivo: mobile/src/presentation/components/GrabadorAudioChat.tsx
/** Graba y prepara una nota de voz para enviarla en una conversación. */
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';
import { colors, dimensions, fontSize, radius, spacing } from '../../core/theme/theme';
import type { ArchivoAdjuntoLocal } from '../../data/datasources/ViajesApi';
import { Icono } from './Icono';
import { useDialogosAplicacion } from '../hooks/useDialogosAplicacion';
import {
  DURACION_MINIMA_GRABACION_MS,
  obtenerDuracionRealGrabacion,
} from '../utils/DuracionGrabacionAudio';

interface Props {
  deshabilitado?: boolean;
  mostrarMicrofono?: boolean;
  onEstadoGrabacion?: (grabando: boolean) => void;
  onEnviar: (archivos: ArchivoAdjuntoLocal[], pie: string) => void | Promise<void>;
}

function tiempoLegible(milisegundos: number): string {
  const segundos = Math.max(0, Math.floor(milisegundos / 1000));
  return `${String(Math.floor(segundos / 60)).padStart(2, '0')}:${String(segundos % 60).padStart(2, '0')}`;
}

export function GrabadorAudioChat({
  deshabilitado = false,
  mostrarMicrofono = true,
  onEstadoGrabacion,
  onEnviar,
}: Props) {
  const { alertar, renderDialogo, renderToast } = useDialogosAplicacion();
  const grabadora = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const estadoGrabacion = useAudioRecorderState(grabadora, 200);
  const [grabando, setGrabando] = useState(false);
  const [enviandoAudio, setEnviandoAudio] = useState(false);
  const finalizandoRef = useRef(false);
  const inicioGrabacionRef = useRef<number | null>(null);

  useEffect(() => () => {
    // Si la persona cambia de conversación o sale de la pantalla mientras graba,
    // cerramos y borramos el archivo incompleto para no cruzar notas de voz entre chats.
    if (!grabadora.isRecording) return;
    const uri = grabadora.uri;
    void grabadora.stop()
      .then(async () => {
        if (uri) await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => undefined);
        await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).catch(() => undefined);
      })
      .catch(() => undefined);
  }, [grabadora]);

  const iniciarGrabacion = async () => {
    if (deshabilitado || grabando || enviandoAudio || finalizandoRef.current) return;
    try {
      const permiso = await AudioModule.requestRecordingPermissionsAsync();
      if (!permiso.granted) {
        alertar(
          'Necesitamos el micrófono',
          'Permití el acceso al micrófono para grabar y enviar mensajes de voz.',
        );
        return;
      }
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: true });
      await grabadora.prepareToRecordAsync();
      grabadora.record();
      inicioGrabacionRef.current = Date.now();
      setGrabando(true);
      onEstadoGrabacion?.(true);
    } catch (error) {
      inicioGrabacionRef.current = null;
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).catch(() => undefined);
      alertar('No se pudo iniciar la grabación', error instanceof Error ? error.message : 'Revisá el permiso del micrófono e intentá de nuevo.');
    }
  };

  const detenerGrabacion = async (descartar: boolean) => {
    if (!grabando || finalizandoRef.current || enviandoAudio) return;
    finalizandoRef.current = true;
    setEnviandoAudio(!descartar);
    try {
      // Leemos el estado nativo ANTES de detener. Después de stop algunos
      // dispositivos reinician durationMillis y reportan cero aunque el archivo exista.
      const uriAntesDeDetener = grabadora.uri;
      const estadoAntesDeDetener = grabadora.getStatus();
      const duracionGrabacion = obtenerDuracionRealGrabacion({
        iniciadaEn: inicioGrabacionRef.current,
        duracionNativaMs: estadoAntesDeDetener.durationMillis,
        duracionVisibleMs: estadoGrabacion.durationMillis,
      });
      await grabadora.stop();
      const uri = grabadora.uri ?? uriAntesDeDetener;
      setGrabando(false);
      onEstadoGrabacion?.(false);
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });

      if (!uri) {
        if (!descartar) alertar('Audio no disponible', 'No se pudo recuperar la grabación. Probá de nuevo.');
        return;
      }

      if (descartar) {
        await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => undefined);
        return;
      }

      if (duracionGrabacion < DURACION_MINIMA_GRABACION_MS) {
        await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => undefined);
        alertar('Audio vacío', 'Mantené pulsado un instante más para grabar tu mensaje.');
        return;
      }

      const informacion = await FileSystem.getInfoAsync(uri);
      const tamanio = informacion.exists && 'size' in informacion && typeof informacion.size === 'number'
        ? informacion.size
        : 0;
      const archivo: ArchivoAdjuntoLocal = {
        id: `audio-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        uri,
        name: `mensaje-de-voz-${Date.now()}.m4a`,
        mimeType: 'audio/mp4',
        size: tamanio,
        tipo: 'audio',
      };
      await onEnviar([archivo], '');
    } catch (error) {
      alertar('No se pudo enviar el audio', error instanceof Error ? error.message : 'Revisá la conexión e intentá nuevamente.');
    } finally {
      finalizandoRef.current = false;
      inicioGrabacionRef.current = null;
      setGrabando(false);
      setEnviandoAudio(false);
      onEstadoGrabacion?.(false);
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false }).catch(() => undefined);
    }
  };

  if (!mostrarMicrofono && !grabando && !enviandoAudio) return <>{renderDialogo}{renderToast}</>;

  if (!grabando && !enviandoAudio) {
    return (
      <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Grabar mensaje de voz"
        accessibilityHint="Activa el micrófono para grabar una nota de voz."
        accessibilityState={{ disabled: deshabilitado || enviandoAudio, busy: enviandoAudio }}
        disabled={deshabilitado || enviandoAudio}
        onPress={() => { void iniciarGrabacion(); }}
        style={({ pressed }) => [
          styles.botonMicrofono,
          (deshabilitado || enviandoAudio) && styles.deshabilitado,
          pressed && styles.presionado,
        ]}
      >
        <Icono nombre="mic" tamano={20} color={colors.onPrimary} />
      </Pressable>
      {renderDialogo}
      {renderToast}
      </>
    );
  }

  return (
    <>
    <View style={styles.controlesGrabacion}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Descartar grabación"
        accessibilityState={{ disabled: enviandoAudio, busy: enviandoAudio }}
        onPress={() => { void detenerGrabacion(true); }}
        disabled={enviandoAudio}
        style={styles.cancelar}
      >
        <Icono nombre="x" tamano={17} color={colors.danger} />
      </Pressable>
      <View style={styles.estado}>
        <View style={styles.puntoGrabando} />
        <Text style={styles.tiempo}>{enviandoAudio ? 'Enviando…' : tiempoLegible(estadoGrabacion.durationMillis)}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Enviar mensaje de voz"
        accessibilityState={{ disabled: enviandoAudio, busy: enviandoAudio }}
        disabled={enviandoAudio}
        onPress={() => { void detenerGrabacion(false); }}
        style={({ pressed }) => [styles.enviar, pressed && styles.presionado, enviandoAudio && styles.deshabilitado]}
      >
        {enviandoAudio
          ? <ActivityIndicator color={colors.onPrimary} size="small" />
          : <Icono nombre="send" tamano={18} color={colors.onPrimary} />}
      </Pressable>
    </View>
    {renderDialogo}
    {renderToast}
    </>
  );
}

const styles = StyleSheet.create({
  botonMicrofono: {
    width: dimensions.touchTarget,
    height: dimensions.touchTarget,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primaryAction,
    borderWidth: 0,
  },
  controlesGrabacion: {
    flex: 1,
    width: '100%',
    minWidth: 0,
    minHeight: dimensions.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.dangerBg,
  },
  cancelar: {
    width: 30,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  estado: { flexDirection: 'row', alignItems: 'center', gap: 5, minWidth: 51 },
  puntoGrabando: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.danger },
  tiempo: { color: colors.danger, fontSize: fontSize.xs, fontWeight: '700', fontVariant: ['tabular-nums'] },
  enviar: {
    width: dimensions.touchTarget - 4,
    height: dimensions.touchTarget - 4,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryAction,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presionado: { transform: [{ scale: 0.96 }], opacity: 0.9 },
  deshabilitado: { opacity: 0.48 },
});
