// Archivo: mobile/src/presentation/utils/PoliticaAdjuntosChat.ts
import type * as ImagePicker from 'expo-image-picker';
import type { ArchivoAdjuntoLocal } from '../../data/datasources/ViajesApi';

export const MAX_BYTES_ADJUNTO_CHAT = 15 * 1024 * 1024;
export const MAX_ADJUNTOS_CHAT = 10;

const EXTENSIONES_PERMITIDAS = new Set([
  '.pdf', '.png', '.jpg', '.jpeg', '.webp', '.doc', '.docx', '.xls', '.xlsx',
  '.ppt', '.pptx', '.txt', '.csv', '.zip', '.m4a', '.mp3', '.wav', '.ogg', '.aac',
]);

const EXTENSIONES_PROHIBIDAS = new Set([
  '.exe', '.apk', '.aab', '.bat', '.cmd', '.com', '.msi', '.sh', '.bash',
  '.zsh', '.js', '.jsx', '.ts', '.tsx', '.py', '.pyc', '.jar', '.dll', '.so',
  '.dylib', '.app', '.dmg', '.pkg', '.ps1', '.vbs', '.scr', '.hta', '.wasm',
]);

const MIME_POR_EXTENSION: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xls': 'application/vnd.ms-excel',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.ppt': 'application/vnd.ms-powerpoint',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  '.txt': 'text/plain',
  '.zip': 'application/zip',
  '.csv': 'text/csv',
  '.m4a': 'audio/mp4',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.aac': 'audio/aac',
};

export interface AccionDialogoAdjunto {
  text?: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
}

export type AlertarAdjuntoChat = (
  titulo: string,
  mensaje?: string,
  acciones?: AccionDialogoAdjunto[],
) => void;

export function extensionArchivoChat(nombre: string): string {
  const punto = nombre.lastIndexOf('.');
  return punto >= 0 ? nombre.slice(punto).toLowerCase() : '';
}

export function formatoLegibleAdjunto(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toLocaleString('es-AR', { maximumFractionDigits: 1 })} KB`;
  }
  return `${(bytes / (1024 * 1024)).toLocaleString('es-AR', { maximumFractionDigits: 1 })} MB`;
}

export function extensionAdjuntoPermitidaChat(nombre: string): boolean {
  const extension = extensionArchivoChat(nombre);
  return !EXTENSIONES_PROHIBIDAS.has(extension)
    && EXTENSIONES_PERMITIDAS.has(extension);
}

export function mimePorExtensionChat(extension: string): string | undefined {
  return MIME_POR_EXTENSION[extension];
}

export function mapearFotoChat(
  asset: ImagePicker.ImagePickerAsset,
  indice: number,
  thumbnailUri: string | undefined,
  alertar: AlertarAdjuntoChat,
): ArchivoAdjuntoLocal | null {
  if (!asset.uri) return null;
  const nombreOriginal = asset.fileName || `foto-${Date.now()}-${indice + 1}.jpg`;
  const nombre = `${nombreOriginal.replace(/\.[^.]*$/, '') || 'foto-' + (indice + 1)}.jpg`;
  const size = asset.fileSize ?? 0;

  if (size > MAX_BYTES_ADJUNTO_CHAT) {
    alertar('Archivo demasiado grande', 'El archivo supera los 15 MB.');
    return null;
  }

  return {
    id: `foto-${Date.now()}-${indice}-${Math.random().toString(36).slice(2, 7)}`,
    uri: asset.uri,
    name: nombre,
    mimeType: asset.mimeType || mimePorExtensionChat(extensionArchivoChat(nombre)) || 'image/jpeg',
    size,
    width: asset.width ?? undefined,
    height: asset.height ?? undefined,
    thumbnailUri: thumbnailUri || asset.uri,
    tipo: 'image',
  };
}
