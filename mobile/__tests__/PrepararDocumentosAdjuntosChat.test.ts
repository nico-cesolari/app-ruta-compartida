// Archivo: mobile/__tests__/PrepararDocumentosAdjuntosChat.test.ts
import type * as DocumentPicker from 'expo-document-picker';
import { prepararDocumentosAdjuntosChat } from '../src/presentation/services/PrepararDocumentosAdjuntosChat';

const archivo = (
  name: string,
  mimeType: string,
  size = 1200,
): DocumentPicker.DocumentPickerAsset => ({
  name,
  mimeType,
  size,
  uri: `file:///tmp/${name}`,
  lastModified: Date.now(),
  file: null,
});

describe('prepararDocumentosAdjuntosChat', () => {
  it('mapea archivos permitidos al contrato de adjuntos del chat', () => {
    const alertar = jest.fn();
    const resultado = prepararDocumentosAdjuntosChat([
      archivo('contrato.pdf', 'application/pdf'),
      archivo('audio.m4a', 'audio/mp4'),
    ], alertar);

    expect(resultado).toHaveLength(2);
    expect(resultado[0]).toMatchObject({
      name: 'contrato.pdf',
      mimeType: 'application/pdf',
      tipo: 'file',
    });
    expect(resultado[1]).toMatchObject({
      name: 'audio.m4a',
      mimeType: 'audio/mp4',
      tipo: 'audio',
    });
    expect(alertar).toHaveBeenCalledWith(
      'Separá los adjuntos',
      'Enviá las fotos, los audios y los documentos en mensajes separados.',
    );
  });

  it('prepara ZIP como documento con MIME application/zip', () => {
    const alertar = jest.fn();
    const resultado = prepararDocumentosAdjuntosChat([
      archivo('respaldo.zip', 'application/zip'),
    ], alertar);

    expect(resultado).toHaveLength(1);
    expect(resultado[0]).toMatchObject({
      name: 'respaldo.zip',
      mimeType: 'application/zip',
      tipo: 'file',
    });
    expect(alertar).not.toHaveBeenCalled();
  });

  it('rechaza extensiones ejecutables y archivos mayores a 15 MB', () => {
    const alertar = jest.fn();
    const resultado = prepararDocumentosAdjuntosChat([
      archivo('programa.exe', 'application/octet-stream'),
      archivo('pesado.pdf', 'application/pdf', 16 * 1024 * 1024),
      archivo('guia.pdf', 'application/pdf'),
    ], alertar);

    expect(resultado).toHaveLength(1);
    expect(resultado[0].name).toBe('guia.pdf');
    expect(alertar).toHaveBeenCalledWith(
      'Tipo de archivo no permitido',
      'No podés enviar "programa.exe".',
    );
    expect(alertar).toHaveBeenCalledWith(
      'Archivo demasiado grande',
      'El archivo supera los 15 MB.',
    );
  });

  it('limita la selección a diez adjuntos y avisa al usuario', () => {
    const alertar = jest.fn();
    const seleccion = Array.from({ length: 12 }, (_valor, indice) =>
      archivo(`documento-${indice}.pdf`, 'application/pdf'),
    );

    const resultado = prepararDocumentosAdjuntosChat(seleccion, alertar);

    expect(resultado).toHaveLength(10);
    expect(alertar).toHaveBeenCalledWith(
      'Demasiados archivos',
      'Podés enviar hasta 10 adjuntos por vez. Se van a preparar los primeros 10.',
    );
  });
});
