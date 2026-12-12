// Archivo: mobile/__tests__/PoliticaAdjuntosChat.test.ts
import type * as ImagePicker from 'expo-image-picker';
import {
  extensionArchivoChat,
  extensionAdjuntoPermitidaChat,
  formatoLegibleAdjunto,
  mapearFotoChat,
  MAX_BYTES_ADJUNTO_CHAT,
} from '../src/presentation/utils/PoliticaAdjuntosChat';

describe('PoliticaAdjuntosChat', () => {
  it('normaliza extensiones y bloquea formatos ejecutables', () => {
    expect(extensionArchivoChat('Informe.PDF')).toBe('.pdf');
    expect(extensionArchivoChat('sin-extension')).toBe('');
    expect(extensionAdjuntoPermitidaChat('informe.PDF')).toBe(true);
    expect(extensionAdjuntoPermitidaChat('script.js')).toBe(false);
    expect(extensionAdjuntoPermitidaChat('app.apk')).toBe(false);
    expect(extensionAdjuntoPermitidaChat('archivo.zip')).toBe(true);
    expect(extensionAdjuntoPermitidaChat('archivo.desconocido')).toBe(false);
  });

  it('formatea tamaños con unidades legibles', () => {
    expect(formatoLegibleAdjunto(600)).toBe('600 B');
    expect(formatoLegibleAdjunto(1536)).toBe('1,5 KB');
    expect(formatoLegibleAdjunto(2 * 1024 * 1024)).toBe('2 MB');
  });

  it('mapea una imagen normalizada al contrato del chat', () => {
    const alertar = jest.fn();
    const asset = {
      uri: 'file:///foto.jpg',
      fileName: 'foto.png',
      fileSize: 900,
      mimeType: 'image/jpeg',
      width: 1200,
      height: 800,
    } as ImagePicker.ImagePickerAsset;

    const resultado = mapearFotoChat(asset, 0, 'file:///miniatura.jpg', alertar);

    expect(resultado).toMatchObject({
      uri: 'file:///foto.jpg',
      name: 'foto.jpg',
      mimeType: 'image/jpeg',
      size: 900,
      width: 1200,
      height: 800,
      thumbnailUri: 'file:///miniatura.jpg',
      tipo: 'image',
    });
    expect(alertar).not.toHaveBeenCalled();
  });

  it('rechaza imágenes que superan el límite del adjunto', () => {
    const alertar = jest.fn();
    const asset = {
      uri: 'file:///foto.jpg',
      fileName: 'foto.jpg',
      fileSize: MAX_BYTES_ADJUNTO_CHAT + 1,
      mimeType: 'image/jpeg',
    } as ImagePicker.ImagePickerAsset;

    expect(mapearFotoChat(asset, 0, undefined, alertar)).toBeNull();
    expect(alertar).toHaveBeenCalledWith(
      'Archivo demasiado grande',
      'El archivo supera los 15 MB.',
    );
  });
});
