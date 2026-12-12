// Archivo: mobile/__tests__/useGestionArchivosChat.test.tsx
import { act, renderHook } from '@testing-library/react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as MediaLibrary from 'expo-media-library';
import { useGestionArchivosChat } from '../src/presentation/hooks/useGestionArchivosChat';
import type { AdjuntoMensajeDto } from '../src/data/datasources/ViajesApi';

jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  documentDirectory: null,
  downloadAsync: jest.fn(),
  createDownloadResumable: jest.fn(),
}));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
jest.mock('expo-media-library', () => ({
  Asset: { create: jest.fn() },
  requestPermissionsAsync: jest.fn(),
}));

const fs = FileSystem as jest.Mocked<typeof FileSystem>;
const sharing = Sharing as jest.Mocked<typeof Sharing>;
const media = MediaLibrary as jest.Mocked<typeof MediaLibrary>;

const adjunto: AdjuntoMensajeDto = {
  url: 'https://cdn.example/foto.jpg',
  fileName: 'foto.jpg',
  mimeType: 'image/jpeg',
  fileSize: 1200,
};

describe('useGestionArchivosChat', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (sharing.shareAsync as jest.Mock).mockResolvedValue(undefined);
    (fs.downloadAsync as jest.Mock).mockResolvedValue({ uri: 'file:///cache/foto.jpg', status: 200 });
    (media.Asset.create as jest.Mock).mockResolvedValue({});
    (media.requestPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true });
  });

  it('descarga un archivo, reporta progreso y abre el diálogo para compartir', async () => {
    (fs.createDownloadResumable as jest.Mock).mockImplementation((_url, _destino, _opciones, progreso) => ({
      downloadAsync: async () => {
        progreso({ totalBytesExpectedToWrite: 100, totalBytesWritten: 50 });
        return { uri: 'file:///cache/archivo.pdf', status: 200 };
      },
    }));
    const alertar = jest.fn();
    const { result } = renderHook(() => useGestionArchivosChat(alertar));

    await act(async () => result.current.descargarArchivo({ ...adjunto, mimeType: 'application/pdf' }));

    expect(sharing.shareAsync).toHaveBeenCalledWith('file:///cache/archivo.pdf', expect.objectContaining({
      mimeType: 'application/pdf',
    }));
    expect(result.current.descargas[adjunto.url]).toEqual({
      descargando: false, progreso: 1, error: false,
    });
    expect(alertar).not.toHaveBeenCalled();
  });

  it('guarda una foto en galería cuando el permiso está concedido', async () => {
    const { result } = renderHook(() => useGestionArchivosChat(jest.fn()));

    await act(async () => result.current.guardarFoto(adjunto, 123));

    expect(fs.downloadAsync).toHaveBeenCalled();
    expect(media.requestPermissionsAsync).toHaveBeenCalled();
    expect(media.Asset.create).toHaveBeenCalledWith('file:///cache/foto.jpg');
  });

  it('informa cuando el permiso de galería fue denegado', async () => {
    (media.requestPermissionsAsync as jest.Mock).mockResolvedValueOnce({ granted: false });
    const alertar = jest.fn();
    const { result } = renderHook(() => useGestionArchivosChat(alertar));

    await act(async () => result.current.guardarFoto(adjunto, 124));

    expect(media.Asset.create).not.toHaveBeenCalled();
    expect(alertar).toHaveBeenCalledWith(
      'No se pudo guardar',
      'Permití el acceso a Fotos para guardar esta imagen.',
    );
  });

  it('comparte una foto local sin descargarla de nuevo', async () => {
    const { result } = renderHook(() => useGestionArchivosChat(jest.fn()));

    await act(async () => result.current.compartirFoto({
      ...adjunto, url: 'file:///private/foto.jpg',
    }, 125));

    expect(sharing.shareAsync).toHaveBeenCalledWith('/private/foto.jpg', expect.any(Object));
    expect(fs.downloadAsync).not.toHaveBeenCalled();
  });
});
