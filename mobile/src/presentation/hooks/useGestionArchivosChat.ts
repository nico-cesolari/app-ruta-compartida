// Archivo: mobile/src/presentation/hooks/useGestionArchivosChat.ts
import { useCallback, useState } from 'react';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import type { AdjuntoMensajeDto } from '../../data/datasources/ViajesApi';

export interface EstadoDescargaChat {
  descargando: boolean;
  progreso: number;
  error: boolean;
}

/** Acceso local a archivos recibidos: descarga, galería y compartir. */
export function useGestionArchivosChat(
  alertar: (titulo: string, mensaje: string) => void,
) {
  const [descargas, setDescargas] = useState<Record<string, EstadoDescargaChat>>({});

  const descargarArchivo = useCallback(async (adjunto: AdjuntoMensajeDto) => {
    if (!adjunto.url) return;
    setDescargas(actuales => ({
      ...actuales,
      [adjunto.url]: { descargando: true, progreso: 0, error: false },
    }));
    const nombreSeguro = (adjunto.fileName || 'archivo').replace(/[^a-zA-Z0-9._-]/g, '_');
    const directorio = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
    if (!directorio) {
      setDescargas(actuales => ({
        ...actuales,
        [adjunto.url]: { descargando: false, progreso: 0, error: true },
      }));
      alertar('No se pudo abrir el archivo', 'El dispositivo no dispone de una carpeta temporal.');
      return;
    }
    const destino = `${directorio}chat-${Date.now()}-${nombreSeguro}`;
    try {
      const descarga = FileSystem.createDownloadResumable(
        adjunto.url,
        destino,
        {},
        evento => {
          const progreso = evento.totalBytesExpectedToWrite > 0
            ? Math.min(1, evento.totalBytesWritten / evento.totalBytesExpectedToWrite)
            : 0;
          setDescargas(actuales => ({
            ...actuales,
            [adjunto.url]: { descargando: true, progreso, error: false },
          }));
        },
      );
      const resultado = await descarga.downloadAsync();
      if (!resultado || resultado.status < 200 || resultado.status >= 300) {
        throw new Error('El servidor no pudo entregar el archivo.');
      }
      await Sharing.shareAsync(resultado.uri, {
        dialogTitle: `Abrir ${nombreSeguro}`,
        mimeType: adjunto.mimeType || 'application/octet-stream',
      });
      setDescargas(actuales => ({
        ...actuales,
        [adjunto.url]: { descargando: false, progreso: 1, error: false },
      }));
    } catch (error) {
      setDescargas(actuales => ({
        ...actuales,
        [adjunto.url]: { descargando: false, progreso: 0, error: true },
      }));
      alertar(
        'No se pudo abrir el archivo',
        error instanceof Error ? error.message : 'Comprobá tu conexión y volvé a intentar.',
      );
    }
  }, [alertar]);

  const descargarFoto = useCallback(async (
    url: string,
    marcaTemporal: number,
    mime = 'image/jpeg',
  ): Promise<string> => {
    if (url.startsWith('file://') || url.startsWith('content://')) return url.replace(/^file:\/\//, '');
    const extension = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg';
    const directorio = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
    if (!directorio) throw new Error('El dispositivo no dispone de una carpeta temporal.');
    const destino = `${directorio}chat-foto-${marcaTemporal}.${extension}`;
    const resultado = await FileSystem.downloadAsync(url, destino);
    if (resultado.status < 200 || resultado.status >= 300) {
      throw new Error('No se pudo descargar la foto.');
    }
    return resultado.uri;
  }, []);

  const guardarFoto = useCallback(async (adjunto: AdjuntoMensajeDto, marcaTemporal: number) => {
    try {
      const rutaLocal = await descargarFoto(adjunto.url, marcaTemporal, adjunto.mimeType);
      const permiso = await requestPermissionsAsync();
      if (!permiso.granted) throw new Error('Permití el acceso a Fotos para guardar esta imagen.');
      await Asset.create(rutaLocal);
      alertar('Foto guardada', 'La foto se guardó en tu galería.');
    } catch (error) {
      alertar(
        'No se pudo guardar',
        error instanceof Error ? error.message : 'Revisá los permisos para guardar en la galería.',
      );
    }
  }, [alertar, descargarFoto]);

  const compartirFoto = useCallback(async (adjunto: AdjuntoMensajeDto, marcaTemporal: number) => {
    try {
      const rutaLocal = await descargarFoto(adjunto.url, marcaTemporal, adjunto.mimeType);
      await Sharing.shareAsync(rutaLocal, {
        mimeType: adjunto.mimeType || 'image/jpeg',
        dialogTitle: adjunto.fileName || 'Compartir foto',
      });
    } catch (error) {
      alertar(
        'No se pudo compartir',
        error instanceof Error ? error.message : 'Intentá de nuevo.',
      );
    }
  }, [alertar, descargarFoto]);

  return { descargas, descargarArchivo, guardarFoto, compartirFoto };
}
