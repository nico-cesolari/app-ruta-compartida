// Archivo: mobile/src/presentation/components/AudioMensajeChat.tsx
/** Reproduce notas de voz dentro de una conversación. */
// Admite URL firmadas o URI locales y utiliza el reproductor administrado por Expo Audio.
import React, { useEffect } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { colors, dimensions, fontSize, radius, spacing } from '../../core/theme/theme';
import { Icono } from './Icono';

interface Props {
  source: string;
  propio: boolean;
  estadoEnvio?: 'sending' | 'sent' | 'delivered' | 'read' | 'failed';
  progreso?: number;
  onCancelar?: () => void;
  onReintentar?: () => void;
}

const BARRAS = [7, 13, 9, 17, 11, 21, 14, 8, 18, 12, 24, 15, 9, 19, 12, 22, 10, 16, 7, 14, 20, 11];

function tiempoAudio(segundos: number): string {
  const valor = Number.isFinite(segundos) ? Math.max(0, Math.floor(segundos)) : 0;
  return `${Math.floor(valor / 60)}:${String(valor % 60).padStart(2, '0')}`;
}

export function AudioMensajeChat({
  source,
  propio,
  estadoEnvio = 'sent',
  progreso = 0,
  onCancelar,
  onReintentar,
}: Props) {
  // Las notas de voz son breves: descargarlas antes de reproducir evita fallos de streaming
  // con enlaces privados firmados y servidores que no entregan rangos parciales.
  const reproductor = useAudioPlayer(source, { updateInterval: 150, downloadFirst: true });
  const estado = useAudioPlayerStatus(reproductor);
  const progresoAudio = estado.duration > 0 ? Math.min(1, Math.max(0, estado.currentTime / estado.duration)) : 0;
  const colorIcono = colors.primaryDark;
  const colorOnda = colors.primary;
  const colorOndaRestante = colors.border;
  const colorDetalle = colors.textMuted;

  useEffect(() => () => { reproductor.pause(); }, [reproductor]);

  const alternarReproduccion = async () => {
    try {
      await setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false });
      if (estado.error) {
        reproductor.replace(source);
        reproductor.play();
        return;
      }
      if (estado.playing) {
        reproductor.pause();
        return;
      }
      if (estado.duration > 0 && estado.currentTime >= estado.duration - 0.1) {
        await reproductor.seekTo(0);
      }
      reproductor.play();
    } catch (error) {
      if (__DEV__) console.warn('[AudioMensajeChat] No se pudo iniciar la reproducción:', error);
    }
  };

  return (
    <View style={styles.contenedor}>
      <View style={styles.filaAudio}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={estado.playing ? 'Pausar mensaje de voz' : 'Reproducir mensaje de voz'}
          accessibilityHint="Controla la reproducción de la nota de voz."
          accessibilityState={{
            disabled: estadoEnvio === 'sending' || (!estado.isLoaded && !estado.error),
            selected: estado.playing,
            busy: estado.isBuffering || (!estado.isLoaded && !estado.error),
          }}
          disabled={estadoEnvio === 'sending' || (!estado.isLoaded && !estado.error)}
          onPress={() => { void alternarReproduccion(); }}
          style={({ pressed }) => [styles.botonAudio, propio ? styles.botonAudioPropio : styles.botonAudioOtro, pressed && styles.presionado]}
        >
          {estado.isBuffering || (!estado.isLoaded && !estado.error && estadoEnvio !== 'sending')
            ? <ActivityIndicator size="small" color={colorIcono} />
            : <Icono nombre={estado.playing ? 'pause' : 'play'} tamano={21} color={colorIcono} />}
        </Pressable>
        <View style={styles.detalleAudio}>
          <View
            style={styles.ondaContenedor}
            accessible
            accessibilityLabel={`Progreso de reproducción: ${Math.round(progresoAudio * 100)} por ciento`}
          >
            <View style={styles.onda}>
              {BARRAS.map((alto, indice) => (
                <View
                  key={indice}
                  style={{
                    width: 3,
                    height: alto,
                    borderRadius: 2,
                    backgroundColor: progresoAudio >= (indice + 1) / BARRAS.length ? colorOnda : colorOndaRestante,
                  }}
                />
              ))}
            </View>
            <View style={[styles.puntoProgreso, { left: `${Math.min(97, Math.max(0, progresoAudio * 100))}%` }]} />
          </View>
          <Text style={[styles.duracion, { color: colorDetalle }]}>
            {estado.isLoaded && estado.duration > 0
              ? `${tiempoAudio(estado.currentTime)} / ${tiempoAudio(estado.duration)}`
              : 'Audio'}
          </Text>
        </View>
      </View>

      {estadoEnvio === 'sending' ? (
        <View style={styles.filaEstado}>
          <View style={[styles.progresoFondo, propio && styles.progresoFondoPropio]}>
            <View style={[styles.progresoBarra, { width: `${Math.max(2, Math.min(100, progreso * 100))}%` }]} />
          </View>
          <Text style={[styles.estadoTexto, propio && styles.estadoTextoPropio]}>Enviando {Math.round(progreso * 100)}%</Text>
          {onCancelar ? (
            <Pressable onPress={onCancelar} accessibilityRole="button" accessibilityLabel="Cancelar envío de audio" hitSlop={8}>
              <Icono nombre="x" tamano={16} color={colorDetalle} />
            </Pressable>
          ) : null}
        </View>
      ) : estadoEnvio === 'failed' ? (
        <View style={styles.filaEstado}>
          <Text style={[styles.errorTexto, propio && styles.errorTextoPropio]}>No se pudo enviar</Text>
          {onReintentar ? (
            <Pressable
              onPress={onReintentar}
              style={styles.accionReintentar}
              accessibilityRole="button"
              accessibilityLabel="Reintentar envío de nota de voz"
              accessibilityHint="Vuelve a intentar enviar el audio."
            >
              <Text style={[styles.reintentar, propio && styles.reintentarPropio]}>Reintentar</Text>
            </Pressable>
          ) : null}
        </View>
      ) : estado.error ? (
        <View style={styles.filaEstado}>
          <Text style={[styles.errorTexto, propio && styles.errorTextoPropio]}>No se pudo cargar el audio</Text>
          <Pressable
            onPress={() => { void alternarReproduccion(); }}
            style={styles.accionReintentar}
            accessibilityRole="button"
            accessibilityLabel="Reintentar reproducción de nota de voz"
          >
            <Text style={[styles.reintentar, propio && styles.reintentarPropio]}>Reintentar</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  contenedor: { minWidth: 218, maxWidth: 278, width: 252, gap: spacing.xs, paddingVertical: 2 },
  filaAudio: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  botonAudio: { width: dimensions.touchTarget, height: dimensions.touchTarget, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  botonAudioPropio: { backgroundColor: colors.primaryTint },
  botonAudioOtro: { backgroundColor: colors.primarySoft },
  presionado: { opacity: 0.76, transform: [{ scale: 0.96 }] },
  detalleAudio: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  ondaContenedor: { flex: 1, minWidth: 0, height: 28, justifyContent: 'center', position: 'relative' },
  onda: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 26, gap: 2, overflow: 'hidden' },
  puntoProgreso: { position: 'absolute', top: 10, width: 8, height: 8, borderRadius: 4, marginLeft: -4, backgroundColor: colors.primaryAction, borderWidth: 1.5, borderColor: colors.surface },
  duracion: { fontSize: fontSize.xs, fontWeight: '600', fontVariant: ['tabular-nums'] },
  filaEstado: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: 2 },
  progresoFondo: { height: 3, flex: 1, borderRadius: radius.pill, overflow: 'hidden', backgroundColor: colors.border },
  progresoFondoPropio: { backgroundColor: colors.primarySoftBorder },
  progresoBarra: { height: 3, borderRadius: radius.pill, backgroundColor: colors.primaryAction },
  estadoTexto: { color: colors.textMuted, fontSize: fontSize.xs },
  estadoTextoPropio: { color: colors.textMuted },
  errorTexto: { color: colors.danger, fontSize: fontSize.xs, fontWeight: '700' },
  errorTextoPropio: { color: colors.danger },
  accionReintentar: { minHeight: dimensions.touchTarget, justifyContent: 'center', paddingHorizontal: spacing.xs },
  reintentar: { color: colors.primaryDark, fontSize: fontSize.xs, fontWeight: '700' },
  reintentarPropio: { color: colors.primaryDark },
});
