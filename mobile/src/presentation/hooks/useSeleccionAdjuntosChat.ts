// Archivo: mobile/src/presentation/hooks/useSeleccionAdjuntosChat.ts
import { useCallback, useRef, useState } from 'react';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import type { ArchivoAdjuntoLocal } from '../../data/datasources/ViajesApi';
import { hapticoSeleccion } from '../utils/hapticos';
import type { AlertarAdjuntoChat } from '../utils/PoliticaAdjuntosChat';
import type { FotoCapturadaChat } from '../components/adjuntos/CamaraAdjuntoChat';
import { prepararImagenesAdjuntasChat } from '../services/PrepararImagenesAdjuntasChat';
import { prepararDocumentosAdjuntosChat } from '../services/PrepararDocumentosAdjuntosChat';

type OrigenPrevisualizacion = 'camara' | 'galeria' | 'documentos';

interface Props {
  deshabilitado: boolean;
  onEnviar: (archivos: ArchivoAdjuntoLocal[], pie: string) => Promise<void> | void;
  alertar: AlertarAdjuntoChat;
  cerrarMenu: () => Promise<void> | void;
}

/** Orquesta selección, preparación, validación y envío de archivos del chat. */
export function useSeleccionAdjuntosChat({
  deshabilitado,
  onEnviar,
  alertar,
  cerrarMenu,
}: Props) {
  const [previsualizacionAbierta, setPrevisualizacionAbierta] = useState(false);
  const [camaraAbierta, setCamaraAbierta] = useState(false);
  const [pieInicialCamara, setPieInicialCamara] = useState('');
  const archivosAnterioresCamaraRef = useRef<ArchivoAdjuntoLocal[]>([]);
  const [seleccionados, setSeleccionados] = useState<ArchivoAdjuntoLocal[]>([]);
  const [origenPrevisualizacion, setOrigenPrevisualizacion] = useState<OrigenPrevisualizacion | null>(null);
  const [pie, setPie] = useState('');
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mostrarPrevisualizacion = useCallback((
    archivos: ArchivoAdjuntoLocal[],
    origen: OrigenPrevisualizacion,
    pieInicial = '',
  ) => {
    if (!archivos.length) return;
    setSeleccionados(archivos);
    setOrigenPrevisualizacion(origen);
    setPie(pieInicial);
    setError(null);
    setPrevisualizacionAbierta(true);
  }, []);

  const cerrarPreview = useCallback(() => {
    setPrevisualizacionAbierta(false);
    setSeleccionados([]);
    setOrigenPrevisualizacion(null);
    setPie('');
    setError(null);
  }, []);

  const prepararImagenes = useCallback(async (
    assets: ImagePicker.ImagePickerAsset[] | undefined,
    origen: 'camara' | 'galeria',
    pieInicial = '',
    archivosAnteriores: ArchivoAdjuntoLocal[] = [],
  ) => {
    setProcesando(true);
    try {
      const archivos = await prepararImagenesAdjuntasChat(assets, alertar);
      mostrarPrevisualizacion(archivos, origen, pieInicial);
    } catch (e) {
      if (archivosAnteriores.length) {
        mostrarPrevisualizacion(archivosAnteriores, 'camara', pieInicial);
      }
      alertar(
        'No se pudieron preparar las fotos',
        e instanceof Error ? e.message : 'Intentá nuevamente.',
      );
    } finally {
      setProcesando(false);
    }
  }, [alertar, mostrarPrevisualizacion]);

  const abrirCamara = useCallback(async (
    pieInicial = '',
    archivosAnteriores: ArchivoAdjuntoLocal[] = [],
  ) => {
    if (deshabilitado) return;
    hapticoSeleccion();
    try {
      await cerrarMenu();
      archivosAnterioresCamaraRef.current = archivosAnteriores;
      setPieInicialCamara(pieInicial);
      setCamaraAbierta(true);
    } catch (e) {
      if (archivosAnteriores.length) {
        mostrarPrevisualizacion(archivosAnteriores, 'camara', pieInicial);
      }
      alertar(
        'No se pudo abrir la cámara',
        e instanceof Error ? e.message : 'Revisá los permisos del dispositivo.',
      );
    }
  }, [alertar, cerrarMenu, deshabilitado, mostrarPrevisualizacion]);

  const cancelarCamara = useCallback(() => {
    setCamaraAbierta(false);
    if (archivosAnterioresCamaraRef.current.length) {
      mostrarPrevisualizacion(
        archivosAnterioresCamaraRef.current,
        'camara',
        pieInicialCamara,
      );
    }
    archivosAnterioresCamaraRef.current = [];
  }, [mostrarPrevisualizacion, pieInicialCamara]);

  const confirmarFotoCamara = useCallback(async (foto: FotoCapturadaChat) => {
    setCamaraAbierta(false);
    const asset = {
      uri: foto.uri,
      width: foto.width,
      height: foto.height,
      type: 'image' as const,
      mimeType: 'image/jpeg',
      fileName: 'foto-chat.jpg',
    } as ImagePicker.ImagePickerAsset;
    const anteriores = archivosAnterioresCamaraRef.current;
    archivosAnterioresCamaraRef.current = [];
    await prepararImagenes([asset], 'camara', pieInicialCamara, anteriores);
  }, [pieInicialCamara, prepararImagenes]);

  const abrirGaleria = useCallback(async () => {
    hapticoSeleccion();
    try {
      await cerrarMenu();
      const resultado = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        allowsMultipleSelection: true,
        selectionLimit: 10,
        quality: 0.7,
      });
      if (!resultado.canceled) await prepararImagenes(resultado.assets, 'galeria');
    } catch (e) {
      alertar(
        'No se pudieron abrir las fotos',
        e instanceof Error ? e.message : 'Revisá los permisos del dispositivo.',
      );
    }
  }, [alertar, cerrarMenu, prepararImagenes]);

  const repetirCamara = useCallback(async () => {
    const archivosAnteriores = seleccionados;
    const pieAnterior = pie;
    setPrevisualizacionAbierta(false);
    await new Promise<void>(resolver => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolver()));
    });
    await abrirCamara(pieAnterior, archivosAnteriores);
  }, [abrirCamara, pie, seleccionados]);

  const abrirDocumentos = useCallback(async () => {
    hapticoSeleccion();
    setProcesando(true);
    try {
      await cerrarMenu();
      const resultado = await DocumentPicker.getDocumentAsync({
        copyToCacheDirectory: true,
        multiple: true,
        type: [
          'application/pdf', 'image/jpeg', 'image/png', 'image/webp',
          'application/msword',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'application/vnd.ms-excel',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'application/vnd.ms-powerpoint',
          'application/vnd.openxmlformats-officedocument.presentationml.presentation',
          'text/plain', 'text/csv', 'application/zip',
          'audio/mp4', 'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/aac',
        ],
      });
      if (resultado.canceled || !resultado.assets?.length) return;
      const archivos = prepararDocumentosAdjuntosChat(resultado.assets, alertar);
      mostrarPrevisualizacion(archivos, 'documentos');
    } catch (e) {
      const codigo = (e as { code?: string })?.code;
      if (codigo !== 'OPERATION_CANCELED') {
        alertar(
          'No se pudieron elegir los archivos',
          e instanceof Error ? e.message : 'Intentá de nuevo.',
        );
      }
    } finally {
      setProcesando(false);
    }
  }, [alertar, cerrarMenu, mostrarPrevisualizacion]);

  const quitarAdjunto = useCallback((id: string) => {
    setSeleccionados(actuales => actuales.filter(archivo => archivo.id !== id));
  }, []);

  const enviarSeleccion = useCallback(async () => {
    if (!seleccionados.length || procesando || deshabilitado) return;
    setProcesando(true);
    setError(null);
    try {
      await onEnviar(seleccionados, pie.trim());
      cerrarPreview();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudieron enviar los adjuntos.');
    } finally {
      setProcesando(false);
    }
  }, [cerrarPreview, deshabilitado, onEnviar, pie, procesando, seleccionados]);

  return {
    previsualizacionAbierta,
    setPrevisualizacionAbierta,
    camaraAbierta,
    cancelarCamara,
    confirmarFotoCamara,
    seleccionados,
    puedeRepetirCamara: origenPrevisualizacion === 'camara',
    pie,
    setPie,
    procesando,
    error,
    cerrarPreview,
    abrirCamara,
    abrirGaleria,
    abrirDocumentos,
    repetirCamara,
    quitarAdjunto,
    enviarSeleccion,
  };
}
