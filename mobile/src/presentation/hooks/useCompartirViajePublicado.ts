// Archivo: mobile/src/presentation/hooks/useCompartirViajePublicado.ts
import { useCallback, useEffect, useRef, useState } from 'react';
import { Share } from 'react-native';
import type { ViewShotRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';

type MostrarError = (titulo: string, mensaje: string) => void;

/** Comparte el afiche PNG en alta resolución o el enlace clickeable de su colección. */
export function useCompartirViajePublicado(mostrarError: MostrarError) {
  const posterRef = useRef<ViewShotRef | null>(null);
  const [compartiendo, setCompartiendo] = useState(false);
  const compartirEnCurso = useRef(false);
  const montadaRef = useRef(true);

  useEffect(() => {
    montadaRef.current = true;
    return () => { montadaRef.current = false; };
  }, []);

  const ejecutar = useCallback(async (accion: () => Promise<void>, mensajeError: string) => {
    if (compartirEnCurso.current) return;
    compartirEnCurso.current = true;
    setCompartiendo(true);
    try {
      await accion();
    } catch (error) {
      if (montadaRef.current) mostrarError(
        'No se pudo compartir',
        error instanceof Error ? error.message : mensajeError,
      );
    } finally {
      compartirEnCurso.current = false;
      if (montadaRef.current) setCompartiendo(false);
    }
  }, [mostrarError]);

  const compartir = useCallback(async () => ejecutar(async () => {
    const uriCapturado = await posterRef.current?.capture();
    if (!uriCapturado) {
      throw new Error('No se pudo generar la imagen del viaje. Volvé a intentarlo.');
    }
    const uriImagen = uriCapturado.startsWith('file://')
      ? uriCapturado
      : `file://${uriCapturado}`;
    await Sharing.shareAsync(uriImagen, {
      dialogTitle: 'Viajes en Ruta Compartida',
      mimeType: 'image/png',
      UTI: 'public.png',
    });
  }, 'Intentá generar el afiche nuevamente.'), [ejecutar]);

  const compartirEnlace = useCallback(async (url: string, eventoNombre?: string | null) => ejecutar(async () => {
    if (!url.trim()) throw new Error('El enlace público no está configurado.');
    const mensaje = `Mirá ${url.includes('ids=') && url.split('%2C').length > 1 ? 'estos viajes' : 'este viaje'} en Ruta Compartida.`;
    const evento = eventoNombre?.trim().replace(/\s+/g, ' ') ?? '';
    // No pasar "url" aparte: en iOS puede compartirse únicamente ese campo,
    // ignorando el mensaje que contiene el texto previo.
    await Share.share({
      title: 'Viajes en Ruta Compartida',
      message: [mensaje, ...(evento ? [`🎟️ Evento: ${evento}`] : []), url].join('\n'),
    });
  }, 'No se pudo abrir el menú para compartir el enlace.'), [ejecutar]);

  return { posterRef, compartiendo, compartir, compartirEnlace };
}
