// Archivo: mobile/src/presentation/services/PrepararImagenesAdjuntasChat.ts
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system/legacy';
import type { ArchivoAdjuntoLocal } from '../../data/datasources/ViajesApi';
import {
  MAX_ADJUNTOS_CHAT,
  mapearFotoChat,
  type AlertarAdjuntoChat,
} from '../utils/PoliticaAdjuntosChat';

/** Optimiza fotos, genera miniaturas y valida el peso real antes de mostrarlas. */
export async function prepararImagenesAdjuntasChat(
  assets: ImagePicker.ImagePickerAsset[] | undefined,
  alertar: AlertarAdjuntoChat,
): Promise<ArchivoAdjuntoLocal[]> {
  if (!assets?.length) return [];

  const imagenes = await Promise.all(assets.slice(0, MAX_ADJUNTOS_CHAT).map(async (asset, indice) => {
    const resize = asset.width > 1600 || asset.height > 1600
      ? [{ resize: asset.width >= asset.height ? { width: 1600 } : { height: 1600 } }]
      : [];
    const optimizada = await ImageManipulator.manipulateAsync(
      asset.uri,
      resize,
      { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG },
    );

    const datos = await FileSystem.getInfoAsync(optimizada.uri);
    const peso = datos.exists && 'size' in datos ? datos.size : undefined;
    const ladoMayor = Math.max(optimizada.width, optimizada.height);
    const miniatura = ladoMayor > 400
      ? await ImageManipulator.manipulateAsync(
          optimizada.uri,
          [{ resize: optimizada.width >= optimizada.height ? { width: 400 } : { height: 400 } }],
          { compress: 0.62, format: ImageManipulator.SaveFormat.JPEG },
        )
      : { uri: optimizada.uri };

    return mapearFotoChat({
      ...asset,
      uri: optimizada.uri,
      width: optimizada.width,
      height: optimizada.height,
      fileSize: peso,
      mimeType: 'image/jpeg',
    }, indice, miniatura.uri, alertar);
  }));

  return imagenes.filter(
    (archivo): archivo is ArchivoAdjuntoLocal => archivo !== null,
  );
}
