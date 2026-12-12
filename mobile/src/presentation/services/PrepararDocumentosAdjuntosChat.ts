// Archivo: mobile/src/presentation/services/PrepararDocumentosAdjuntosChat.ts
import * as DocumentPicker from 'expo-document-picker';
import type { ArchivoAdjuntoLocal } from '../../data/datasources/ViajesApi';
import {
  extensionArchivoChat,
  extensionAdjuntoPermitidaChat,
  MAX_ADJUNTOS_CHAT,
  MAX_BYTES_ADJUNTO_CHAT,
  mimePorExtensionChat,
  type AlertarAdjuntoChat,
} from '../utils/PoliticaAdjuntosChat';

/** Valida documentos seleccionados y los convierte al contrato que usa el chat. */
export function prepararDocumentosAdjuntosChat(
  seleccion: DocumentPicker.DocumentPickerAsset[],
  alertar: AlertarAdjuntoChat,
): ArchivoAdjuntoLocal[] {
  if (seleccion.length > MAX_ADJUNTOS_CHAT) {
    alertar(
      'Demasiados archivos',
      'Podés enviar hasta 10 adjuntos por vez. Se van a preparar los primeros 10.',
    );
  }

  const validos = seleccion.slice(0, MAX_ADJUNTOS_CHAT).filter(archivo => {
    const nombre = archivo.name || 'archivo';
    if (!extensionAdjuntoPermitidaChat(nombre)) {
      alertar('Tipo de archivo no permitido', `No podés enviar "${nombre}".`);
      return false;
    }
    if ((archivo.size ?? 0) > MAX_BYTES_ADJUNTO_CHAT) {
      alertar('Archivo demasiado grande', 'El archivo supera los 15 MB.');
      return false;
    }
    return true;
  });

  const archivos: ArchivoAdjuntoLocal[] = validos.map((archivo, indice) => {
    const nombre = archivo.name || 'archivo';
    const extension = extensionArchivoChat(nombre);
    const mimeType = archivo.mimeType
      || mimePorExtensionChat(extension)
      || 'application/octet-stream';
    const imagen = mimeType.startsWith('image/')
      || ['.jpg', '.jpeg', '.png', '.webp'].includes(extension);
    const audio = mimeType.startsWith('audio/')
      || ['.m4a', '.mp3', '.wav', '.ogg', '.aac'].includes(extension);

    return {
      id: `archivo-${Date.now()}-${indice}-${Math.random().toString(36).slice(2, 7)}`,
      uri: archivo.uri,
      name: nombre,
      mimeType,
      size: archivo.size ?? 0,
      tipo: imagen ? 'image' : audio ? 'audio' : 'file',
    };
  });

  const tipos = new Set(archivos.map(archivo => archivo.tipo));
  if (tipos.size > 1) {
    alertar(
      'Separá los adjuntos',
      'Enviá las fotos, los audios y los documentos en mensajes separados.',
    );
    return [];
  }

  return archivos;
}
