// Archivo: mobile/src/presentation/components/chat/ContenidoBurbujaChat.tsx
import React, { useState } from 'react';
import { ActionSheetIOS, Alert, Platform, Pressable, Share, Text, View, type NativeSyntheticEvent } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import type { AdjuntoMensajeDto, ReaccionMensajeDto } from '../../../data/datasources/ViajesApi';
import type { MensajeChatDto } from '../../hooks/useColaMensajesOffline';
import type { EstadoDescargaChat } from '../../hooks/useGestionArchivosChat';
import type { PuntoEncuentroChat, VisorMapaChat } from '../../hooks/TiposUbicacionesVivasChat';
import { horaLista } from '../../utils/FormatearChat';
import { BurbujaAnimada } from './BurbujaAnimada';
import { PieMensajeChat } from './PieMensajeChat';
import { ContenidoAdjuntoChat } from '../ContenidoAdjuntoChat';
import { ContenidoUbicacionMensaje } from './ContenidoUbicacionMensaje';
import { ContenidoUbicacionVivaMensaje } from './ContenidoUbicacionVivaMensaje';
import { styles } from '../../styles/PantallaMensajes.styles';
import { interpretarRespuestaChat } from './presentacionRespuestaChat';
import { SelectorReaccionChat } from './SelectorReaccionChat';

export interface ContextoVisualMensajeChat {
  reducirMovimiento: boolean | null;
  oscuro: boolean;
  reloj: number;
  puntoEncuentro: PuntoEncuentroChat | null;
  descargas: Record<string, EstadoDescargaChat>;
}

export interface AccionesContenidoMensajeChat {
  verMapa: (visor: VisorMapaChat) => void;
  verFotos: (adjuntos: AdjuntoMensajeDto[], indice: number, pie: string) => void;
  abrirArchivo: (adjunto: AdjuntoMensajeDto) => Promise<void>;
  cancelarAdjunto: (id: string) => void;
  reintentarAdjunto: (mensaje: MensajeChatDto) => void;
  reportarAdjunto: (mensaje: MensajeChatDto) => void;
  reintentarTexto: (mensaje: MensajeChatDto) => void;
  detenerUbicacion: (mensaje: MensajeChatDto) => void;
  eliminarMensaje: (mensaje: MensajeChatDto) => void;
  responderMensaje: (mensaje: MensajeChatDto) => void;
  editarMensaje: (mensaje: MensajeChatDto) => void;
  reaccionarMensaje: (mensaje: MensajeChatDto, emoji: ReaccionMensajeDto['emoji']) => void;
}

interface Props {
  mensaje: MensajeChatDto;
  destacado?: boolean;
  propio: boolean;
  mismoEmisorAnterior: boolean;
  mismoEmisorSiguiente: boolean;
  contexto: ContextoVisualMensajeChat;
  acciones: AccionesContenidoMensajeChat;
}

/** Renderiza el contenido y las acciones de una burbuja según el tipo de mensaje. */
export function ContenidoBurbujaChat({
  mensaje,
  destacado = false,
  propio,
  mismoEmisorAnterior,
  mismoEmisorSiguiente,
  contexto,
  acciones,
}: Props) {
  const {
    reducirMovimiento,
    oscuro,
    reloj,
    puntoEncuentro,
    descargas,
  } = contexto;
  const {
    verMapa,
    verFotos,
    abrirArchivo,
    cancelarAdjunto,
    reintentarAdjunto,
    reportarAdjunto,
    reintentarTexto,
    detenerUbicacion,
    eliminarMensaje,
    responderMensaje,
    editarMensaje,
    reaccionarMensaje,
  } = acciones;
  const [selectorReaccionesVisible, setSelectorReaccionesVisible] = useState(false);
  const primerAdjunto = mensaje.adjuntos?.[0];
  const estadoDescarga = primerAdjunto ? descargas[primerAdjunto.url] : undefined;
  const puedeAccionar = mensaje.estado_envio !== 'sending' && mensaje.estado_envio !== 'failed';
  const respuesta = mensaje.tipo === 'text'
    ? interpretarRespuestaChat(mensaje.contenido)
    : null;
  const resumenCompartible = mensaje.tipo === 'text'
    ? (respuesta?.mensaje ?? mensaje.contenido)
    : mensaje.tipo === 'image'
      ? 'Foto'
      : mensaje.tipo === 'audio'
        ? 'Nota de voz'
        : mensaje.tipo === 'file'
          ? primerAdjunto?.fileName || 'Archivo adjunto'
          : mensaje.tipo === 'location'
            ? mensaje.location?.address || 'Ubicación compartida'
            : 'Ubicación en tiempo real';

  const copiarMensaje = () => {
    void Clipboard.setStringAsync(resumenCompartible)
      .then(() => Alert.alert('Copiado', 'El contenido quedó en el portapapeles.'))
      .catch(() => Alert.alert('No se pudo copiar', 'Intentá de nuevo.'));
  };
  const compartirMensaje = () => {
    void Share.share({
      message: `${mensaje.autor_nombre || 'Contacto'}: ${resumenCompartible}`,
    }).catch(() => undefined);
  };
  const mostrarSelectorReacciones = () => setSelectorReaccionesVisible(true);
  const elegirReaccion = (emoji: ReaccionMensajeDto['emoji']) => {
    setSelectorReaccionesVisible(false);
    reaccionarMensaje(mensaje, emoji);
  };
  const mostrarAccionesMensaje = () => {
    if (!puedeAccionar) return;
    const puedeEditar = propio && mensaje.tipo === 'text';
    if (Platform.OS === 'ios') {
      const opciones = ['Cancelar', 'Responder', 'Reaccionar', 'Copiar', 'Compartir'];
      if (puedeEditar) opciones.push('Editar');
      opciones.push('Eliminar para mí');
      const indiceEliminar = opciones.length - 1;
      ActionSheetIOS.showActionSheetWithOptions({
        title: 'Acciones del mensaje',
        message: resumenCompartible.slice(0, 120),
        options: opciones,
        cancelButtonIndex: 0,
        destructiveButtonIndex: indiceEliminar,
      }, indice => {
        const accion = opciones[indice];
        if (accion === 'Responder') responderMensaje(mensaje);
        if (accion === 'Reaccionar') mostrarSelectorReacciones();
        if (accion === 'Copiar') copiarMensaje();
        if (accion === 'Compartir') compartirMensaje();
        if (accion === 'Editar') editarMensaje(mensaje);
        if (accion === 'Eliminar para mí') eliminarMensaje(mensaje);
      });
      return;
    }
    Alert.alert('Mensaje', resumenCompartible.slice(0, 120), [
      { text: 'Responder', onPress: () => responderMensaje(mensaje) },
      { text: 'Reaccionar', onPress: mostrarSelectorReacciones },
      {
        text: 'Más acciones',
        onPress: () => Alert.alert('Más acciones', undefined, [
          { text: 'Copiar', onPress: copiarMensaje },
          { text: 'Compartir', onPress: compartirMensaje },
          {
            text: 'Administrar mensaje',
            onPress: () => Alert.alert('Administrar mensaje', undefined, [
              ...(puedeEditar ? [{ text: 'Editar', onPress: () => editarMensaje(mensaje) }] : []),
              { text: 'Eliminar para mí', style: 'destructive', onPress: () => eliminarMensaje(mensaje) },
              { text: 'Cancelar', style: 'cancel' },
            ]),
          },
        ]),
      },
    ], { cancelable: true });
  };
  const manejarAccionAccesible = (evento: NativeSyntheticEvent<{ actionName: string }>) => {
    if (evento.nativeEvent.actionName === 'longpress') mostrarAccionesMensaje();
  };

  return (
    <>
    <Pressable
      onLongPress={puedeAccionar ? mostrarAccionesMensaje : undefined}
      delayLongPress={500}
      accessibilityActions={puedeAccionar ? [{ name: 'longpress', label: 'Mostrar acciones del mensaje' }] : undefined}
      onAccessibilityAction={manejarAccionAccesible}
    >
    <BurbujaAnimada reducirMovimiento={reducirMovimiento} style={[
      styles.burbuja,
      propio ? styles.mensajePropio : styles.mensajeOtro,
      destacado && styles.burbujaMensajeObjetivo,
      mismoEmisorAnterior && (propio ? styles.burbujaPropiaAgrupada : styles.burbujaOtraAgrupada),
      mismoEmisorSiguiente && (propio ? styles.burbujaPropiaContinuada : styles.burbujaOtraContinuada),
    ]}>
      {mensaje.tipo === 'location' && mensaje.location ? (
        <ContenidoUbicacionMensaje
          ubicacion={mensaje.location}
          propio={propio}
          hora={horaLista(mensaje.creado)}
          onVerMapa={() => verMapa({
            lat: mensaje.location!.lat,
            lng: mensaje.location!.lng,
            address: mensaje.location!.address || 'Ubicación compartida',
          })}
        />
      ) : mensaje.tipo === 'live_location' && mensaje.liveLocation ? (
        <ContenidoUbicacionVivaMensaje
          ubicacion={mensaje.liveLocation}
          nombreAutor={mensaje.autor_nombre}
          propio={propio}
          oscuro={oscuro}
          reloj={reloj}
          puntoEncuentro={puntoEncuentro}
          onVerMapa={verMapa}
          onDetener={() => detenerUbicacion(mensaje)}
        />
      ) : mensaje.tipo === 'image' || mensaje.tipo === 'file' || mensaje.tipo === 'audio' ? (
        <ContenidoAdjuntoChat
          mensaje={mensaje}
          propio={propio}
          hora={horaLista(mensaje.creado)}
          leido={Boolean(mensaje.leido)}
          entregado={Boolean(mensaje.entregado)}
          onVerFotos={verFotos}
          onAbrirArchivo={abrirArchivo}
          onCancelar={mensaje.estado_envio === 'sending'
            ? () => cancelarAdjunto(mensaje.id)
            : undefined}
          onReintentar={mensaje.estado_envio === 'failed'
            ? () => reintentarAdjunto(mensaje)
            : undefined}
          descargando={Boolean(estadoDescarga?.descargando)}
          progresoDescarga={estadoDescarga?.progreso ?? 0}
          errorDescarga={Boolean(estadoDescarga?.error)}
        />
      ) : respuesta ? (
        <View style={styles.contenidoRespuestaMensaje}>
          <View style={styles.citaRespuestaMensaje}>
            <Text style={styles.autorCitaRespuesta} numberOfLines={1}>{respuesta.autor}</Text>
            <Text style={styles.textoCitaRespuesta} numberOfLines={2}>{respuesta.contenido}</Text>
          </View>
          <Text style={[styles.mensajeTexto, propio && styles.mensajeTextoPropio]}>
            {respuesta.mensaje}
          </Text>
        </View>
      ) : (
        <Text style={[styles.mensajeTexto, propio && styles.mensajeTextoPropio]}>
          {mensaje.contenido}
        </Text>
      )}

      {(mensaje.tipo === 'image' || mensaje.tipo === 'file' || mensaje.tipo === 'audio')
        && !propio && mensaje.estado_envio !== 'sending' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Reportar adjunto"
          onPress={() => reportarAdjunto(mensaje)}
          style={styles.reportarAdjunto}
        >
          <Text style={styles.reportarAdjuntoTexto}>Reportar</Text>
        </Pressable>
      ) : null}

      <PieMensajeChat
        mensaje={mensaje}
        propio={propio}
        onReintentar={reintentarTexto}
      />
      {mensaje.reacciones?.length ? (
        <View style={styles.reaccionesMensaje}>
          {mensaje.reacciones.map(reaccion => (
            <Pressable
              key={reaccion.emoji}
              accessibilityRole="button"
              accessibilityLabel={`Reacción ${reaccion.emoji}, ${reaccion.cantidad} en total${reaccion.mia ? ', tuya' : ''}`}
              onPress={() => reaccionarMensaje(mensaje, reaccion.emoji)}
              style={[
                styles.reaccionMensaje,
                reaccion.mia && styles.reaccionMensajeMia,
              ]}
            >
              <Text style={styles.reaccionMensajeEmoji}>{reaccion.emoji}</Text>
              <Text style={styles.reaccionMensajeCantidad}>{reaccion.cantidad}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </BurbujaAnimada>
    </Pressable>
    {selectorReaccionesVisible ? (
      <SelectorReaccionChat
        visible
        onSeleccionar={elegirReaccion}
        onCerrar={() => setSelectorReaccionesVisible(false)}
      />
    ) : null}
    </>
  );
}

