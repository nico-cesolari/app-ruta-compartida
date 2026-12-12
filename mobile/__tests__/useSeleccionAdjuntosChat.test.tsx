// Archivo: mobile/__tests__/useSeleccionAdjuntosChat.test.tsx
import { act, renderHook, waitFor } from '@testing-library/react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { useSeleccionAdjuntosChat } from '../src/presentation/hooks/useSeleccionAdjuntosChat';
import { prepararImagenesAdjuntasChat } from '../src/presentation/services/PrepararImagenesAdjuntasChat';

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));
jest.mock('expo-document-picker', () => ({
  getDocumentAsync: jest.fn(),
}));
jest.mock('../src/presentation/services/PrepararImagenesAdjuntasChat', () => ({
  prepararImagenesAdjuntasChat: jest.fn(),
}));
jest.mock('../src/presentation/utils/hapticos', () => ({
  hapticoSeleccion: jest.fn(),
}));

const imagenes = ImagePicker as jest.Mocked<typeof ImagePicker>;
const documentos = DocumentPicker as jest.Mocked<typeof DocumentPicker>;

function preparar(cerrarMenu: () => void | Promise<void>) {
  const alertar = jest.fn();
  const onEnviar = jest.fn().mockResolvedValue(undefined);
  const hook = renderHook(() => useSeleccionAdjuntosChat({
    deshabilitado: false,
    onEnviar,
    alertar,
    cerrarMenu,
  }));
  return { ...hook, alertar, onEnviar };
}

function cierreDiferido() {
  let resolver!: () => void;
  const promesa = new Promise<void>(resolve => { resolver = resolve; });
  return { promesa, resolver };
}

describe('useSeleccionAdjuntosChat: cierre del menú antes de abrir selectores', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    imagenes.requestCameraPermissionsAsync.mockResolvedValue({
      status: 'granted', granted: true, canAskAgain: true, expires: 'never',
    } as Awaited<ReturnType<typeof ImagePicker.requestCameraPermissionsAsync>>);
    imagenes.launchCameraAsync.mockResolvedValue({
      canceled: true, assets: null,
    } as Awaited<ReturnType<typeof ImagePicker.launchCameraAsync>>);
    imagenes.launchImageLibraryAsync.mockResolvedValue({
      canceled: true, assets: null,
    } as Awaited<ReturnType<typeof ImagePicker.launchImageLibraryAsync>>);
    documentos.getDocumentAsync.mockResolvedValue({
      canceled: true, assets: null,
    } as Awaited<ReturnType<typeof DocumentPicker.getDocumentAsync>>);
  });

  it('espera al cierre del menú y abre la cámara integrada sin invocar el selector nativo', async () => {
    const cierre = cierreDiferido();
    const orden: string[] = [];
    const cerrarMenu = jest.fn(() => {
      orden.push('cerrar');
      return cierre.promesa;
    });
    imagenes.launchCameraAsync.mockImplementation(async () => {
      orden.push('selector-nativo');
      return { canceled: true, assets: null } as ImagePicker.ImagePickerResult;
    });
    const { result } = preparar(cerrarMenu);

    act(() => { void result.current.abrirCamara(); });

    expect(cerrarMenu).toHaveBeenCalledTimes(1);
    expect(imagenes.launchCameraAsync).not.toHaveBeenCalled();

    await act(async () => {
      cierre.resolver();
      await Promise.resolve();
    });

    await waitFor(() => expect(result.current.camaraAbierta).toBe(true));
    expect(orden).toEqual(['cerrar']);
    expect(imagenes.requestCameraPermissionsAsync).not.toHaveBeenCalled();
    expect(imagenes.launchCameraAsync).not.toHaveBeenCalled();
  });

  it('delega los permisos y la captura a la cámara integrada, no al selector nativo', async () => {
    const { result } = preparar(jest.fn().mockResolvedValue(undefined));

    await act(async () => { await result.current.abrirCamara(); });

    expect(result.current.camaraAbierta).toBe(true);
    expect(imagenes.requestCameraPermissionsAsync).not.toHaveBeenCalled();
    expect(imagenes.launchCameraAsync).not.toHaveBeenCalled();
  });

  it('espera al cierre del menú antes de abrir la galería', async () => {
    const cierre = cierreDiferido();
    const cerrarMenu = jest.fn(() => cierre.promesa);
    const { result } = preparar(cerrarMenu);

    act(() => { void result.current.abrirGaleria(); });
    expect(imagenes.launchImageLibraryAsync).not.toHaveBeenCalled();

    await act(async () => {
      cierre.resolver();
      await Promise.resolve();
    });

    await waitFor(() => expect(imagenes.launchImageLibraryAsync).toHaveBeenCalledTimes(1));
    expect(imagenes.launchImageLibraryAsync).toHaveBeenCalledWith(expect.objectContaining({
      allowsMultipleSelection: true, selectionLimit: 10,
    }));
  });

  it('espera al cierre del menú antes de abrir el selector de documentos', async () => {
    const cierre = cierreDiferido();
    const cerrarMenu = jest.fn(() => cierre.promesa);
    const { result } = preparar(cerrarMenu);

    act(() => { void result.current.abrirDocumentos(); });
    expect(documentos.getDocumentAsync).not.toHaveBeenCalled();

    await act(async () => {
      cierre.resolver();
      await Promise.resolve();
    });

    await waitFor(() => expect(documentos.getDocumentAsync).toHaveBeenCalledTimes(1));
    expect(documentos.getDocumentAsync).toHaveBeenCalledWith(expect.objectContaining({
      multiple: true, copyToCacheDirectory: true,
    }));
  });
});
