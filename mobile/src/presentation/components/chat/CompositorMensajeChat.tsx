// Archivo: mobile/src/presentation/components/chat/CompositorMensajeChat.tsx
import React from 'react';
import {
  Animated,
  Keyboard,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { ArchivoAdjuntoLocal } from '../../../data/datasources/ViajesApi';
import { colors, spacing } from '../../../core/theme/theme';
import { BotonAccion } from '../BotonAccion';
import { Icono } from '../Icono';
import { MenuAdjuntosChat, type MenuAdjuntosChatHandle } from '../MenuAdjuntosChat';
import { GrabadorAudioChat } from '../GrabadorAudioChat';
import { styles } from '../../styles/PantallaMensajes.styles';
import { limitarCaracteresUnicode } from '../../utils/TextoUnicode';
import type { RespuestaActivaChat } from './presentacionRespuestaChat';

type PropsMenuAdjuntos = React.ComponentProps<typeof MenuAdjuntosChat>;
type PropsGrabador = React.ComponentProps<typeof GrabadorAudioChat>;

interface Props {
  conversacionId: string | null;
  nombreDestinatario: string;
  texto: string;
  progresoEnviar: Animated.Value;
  tecladoVisible: boolean;
  inputEnfocado: boolean;
  enviando: boolean;
  cargando: boolean;
  grabandoAudio: boolean;
  bloqueado: boolean;
  contactoEscribiendo: boolean;
  nombreContacto: string;
  permitirUbicacionTiempoReal: boolean;
  respuestaActiva?: RespuestaActivaChat | null;
  onCancelarRespuesta?: () => void;
  onCambiarTexto: (texto: string) => void;
  onInputFocus: () => void;
  onInputBlur: () => void;
  onEnviarTexto: () => void;
  onEstadoGrabacion: (grabando: boolean) => void;
  onEnviarAdjuntos: (archivos: ArchivoAdjuntoLocal[], pie: string) => void | Promise<void>;
  onEnviarUbicacion: NonNullable<PropsMenuAdjuntos['onEnviarUbicacion']>;
  onIniciarUbicacionTiempoReal: NonNullable<PropsMenuAdjuntos['onIniciarUbicacionTiempoReal']>;
  onEnviarAudio: PropsGrabador['onEnviar'];
}

/** Agrupa adjuntos, texto y notas de voz en un único compositor. */
export function CompositorMensajeChat({
  conversacionId,
  nombreDestinatario,
  texto,
  progresoEnviar,
  tecladoVisible,
  inputEnfocado,
  enviando,
  cargando,
  grabandoAudio,
  bloqueado,
  contactoEscribiendo,
  nombreContacto,
  permitirUbicacionTiempoReal,
  respuestaActiva,
  onCancelarRespuesta,
  onCambiarTexto,
  onInputFocus,
  onInputBlur,
  onEnviarTexto,
  onEstadoGrabacion,
  onEnviarAdjuntos,
  onEnviarUbicacion,
  onIniciarUbicacionTiempoReal,
  onEnviarAudio,
}: Props) {
  const deshabilitado = !conversacionId || enviando || cargando || bloqueado;
  const menuAdjuntosRef = React.useRef<MenuAdjuntosChatHandle>(null);

  return (
    <>
      {contactoEscribiendo ? (
        <Text
          accessibilityLiveRegion="polite"
          style={{
            paddingHorizontal: spacing.lg,
            paddingBottom: spacing.xs,
            color: colors.textMuted,
            fontSize: 13,
          }}
        >
          {nombreContacto || 'Tu contacto'} está escribiendo…
        </Text>
      ) : null}

      {respuestaActiva ? (
        <View style={styles.previaRespuestaCompositor}>
          <View style={styles.previaRespuestaTexto}>
            <Text style={styles.previaRespuestaTitulo}>
              Respondiendo a {respuestaActiva.autor}
            </Text>
            <Text numberOfLines={2} style={styles.previaRespuestaDetalle}>
              {respuestaActiva.contenido}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cancelar respuesta"
            onPress={onCancelarRespuesta}
            hitSlop={8}
            style={styles.previaRespuestaCerrar}
          >
            <Icono nombre="x" tamano={18} color={colors.textMuted} />
          </Pressable>
        </View>
      ) : null}

      <View style={[styles.compositor, grabandoAudio && styles.compositorGrabando]}>
        {!grabandoAudio ? (
          <>
            <View onTouchStart={() => { if (tecladoVisible) Keyboard.dismiss(); }}>
              <MenuAdjuntosChat
                ref={menuAdjuntosRef}
                habilitarUbicaciones
                deshabilitado={deshabilitado}
                onEnviar={onEnviarAdjuntos}
                onEnviarUbicacion={onEnviarUbicacion}
                onIniciarUbicacionTiempoReal={onIniciarUbicacionTiempoReal}
                permitirUbicacionTiempoReal={permitirUbicacionTiempoReal}
                nombreDestinatario={nombreDestinatario}
              />
            </View>

            <TextInput
              value={texto}
              editable={!bloqueado}
              onChangeText={valor => onCambiarTexto(limitarCaracteresUnicode(valor, 4000))}
              onFocus={onInputFocus}
              onBlur={onInputBlur}
              placeholder={respuestaActiva ? "Escribí tu respuesta..." : "Escribí un mensaje..."}
              placeholderTextColor={colors.textMuted}
              multiline
              showSoftInputOnFocus
              blurOnSubmit={false}
              returnKeyType="default"
              autoCapitalize="sentences"
              autoCorrect={false}
              spellCheck={false}
              autoComplete="off"
              accessibilityLabel="Escribir un mensaje"
              accessibilityHint={bloqueado ? "No podés enviar mensajes en esta conversación." : "Escribí tu mensaje. El campo crece hasta 120 puntos."}
              selectionColor={colors.primaryAction}
              scrollEnabled
              style={[styles.inputMensaje, inputEnfocado && styles.inputMensajeEnfocado]}
            />

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Abrir cámara para enviar una foto"
              accessibilityHint="Abre la cámara para tomar una foto y enviarla en este chat."
              accessibilityState={{ disabled: deshabilitado }}
              disabled={deshabilitado}
              onPress={() => menuAdjuntosRef.current?.abrirCamara()}
              style={({ pressed }) => [styles.botonCamara, pressed && styles.botonCamaraPresionado, deshabilitado && styles.opacidadCompositor]}
            >
              <Icono nombre="camera" tamano={20} color={colors.primaryDark} />
            </Pressable>

            {texto.trim() ? (
              <Animated.View
                style={[
                  styles.enviarContenedor,
                  {
                    opacity: progresoEnviar.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.48, 1],
                    }),
                    transform: [{
                      scale: progresoEnviar.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.92, 1],
                      }),
                    }],
                  },
                ]}
              >
                <BotonAccion
                  label=""
                  accessibilityLabel="Enviar mensaje"
                  variante="principal"
                  compacto
                  disabled={deshabilitado || !texto.trim()}
                  cargando={enviando}
                  onPress={onEnviarTexto}
                  leadingIcon={<Icono nombre="send" tamano={18} color={colors.onPrimary} />}
                  style={styles.enviar}
                />
              </Animated.View>
            ) : null}
          </>
        ) : null}

        <View style={[styles.grabadorCompacto, grabandoAudio && styles.grabacionExpandida]}>
          <GrabadorAudioChat
            key={conversacionId || 'sin-chat'}
            deshabilitado={deshabilitado}
            mostrarMicrofono={!texto.trim() && !grabandoAudio}
            onEstadoGrabacion={onEstadoGrabacion}
            onEnviar={onEnviarAudio}
          />
        </View>
      </View>
    </>
  );
}
