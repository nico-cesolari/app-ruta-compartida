// Archivo: mobile/src/presentation/hooks/useEnvioAdjuntosChat.ts
import { useCallback, useLayoutEffect, useRef, type Dispatch, type SetStateAction } from 'react';
import type { ArchivoAdjuntoLocal } from '../../data/datasources/ViajesApi';
import type { TipoConversacionChat } from '../../modules/mensajeria';
import type { MensajeChatDto } from './useColaMensajesOffline';

interface OpcionesEnvioAdjuntosChat {
  conversacionId: string | null;
  tipoConversacion: TipoConversacionChat;
  usuarioId?: string;
  usuarioNombre?: string;
  mensajes: MensajeChatDto[];
  setMensajes: Dispatch<SetStateAction<MensajeChatDto[]>>;
  enviarAdjuntosApi: (
    conversacionId: string,
    archivos: ArchivoAdjuntoLocal[],
    pie: string,
    tipo: TipoConversacionChat,
    progreso: (cargados: number, total?: number) => void,
    signal: AbortSignal,
  ) => Promise<MensajeChatDto[]>;
  cargarConversaciones: () => Promise<void>;
  fijarUltimoMensaje: () => void;
  alertar: (titulo: string, mensaje: string) => void;
}

/** Gestiona envíos agrupados de adjuntos, progreso, cancelación y reintentos locales. */
export function useEnvioAdjuntosChat({
  conversacionId,
  tipoConversacion,
  usuarioId,
  usuarioNombre,
  mensajes,
  setMensajes,
  enviarAdjuntosApi,
  cargarConversaciones,
  fijarUltimoMensaje,
  alertar,
}: OpcionesEnvioAdjuntosChat) {
  const abortadoresRef = useRef(new Map<string, AbortController>());
  const montadoRef = useRef(true);

  useLayoutEffect(() => {
    montadoRef.current = true;
    const abortadores = abortadoresRef.current;
    return () => {
      // Invalida los envíos antes de que una respuesta tardía pueda tocar el nuevo contexto.
      montadoRef.current = false;
      abortadores.forEach(abortador => abortador.abort());
      abortadores.clear();
    };
  }, [conversacionId, usuarioId]);

  const enviarAdjuntos = useCallback(async (
    archivos: ArchivoAdjuntoLocal[],
    pie: string,
    reintentarId?: string,
  ) => {
    if (!conversacionId || !archivos.length) {
      alertar('No se pudo enviar', 'Abrí una conversación antes de adjuntar archivos.');
      return;
    }

    if (reintentarId && abortadoresRef.current.has(reintentarId)) return;

    const idLocal = reintentarId ?? `local-adjunto-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const ahora = new Date().toISOString();
    const esImagen = archivos[0].tipo === 'image';
    const esAudio = archivos[0].tipo === 'audio';
    const idsTemporales = esImagen || reintentarId
      ? [idLocal]
      : archivos.map((_archivo, indice) => `${idLocal}-archivo-${indice}`);
    const mensajesLocales: MensajeChatDto[] = (esImagen ? [archivos] : archivos.map(archivo => [archivo])).map((lote, indice) => {
      const archivo = lote[0];
      return {
        id: idsTemporales[indice],
        grupoAdjuntosId: idLocal,
        conversacion_id: conversacionId,
        autor_id: usuarioId ?? '',
        autor_nombre: usuarioNombre ?? 'Vos',
        autor_foto: null,
        creado: new Date(Date.parse(ahora) + indice).toISOString(),
        leido: 0,
        contenido: esImagen
          ? (pie.trim() || (archivos.length === 1 ? 'Foto' : `${archivos.length} fotos`))
          : esAudio
            ? 'Mensaje de voz'
            : `Archivo: ${archivo.name}`,
        tipo: esImagen ? 'image' : esAudio ? 'audio' : 'file',
        adjuntos: (esImagen ? archivos : lote).map(adjunto => ({
          url: adjunto.uri,
          fileName: adjunto.name,
          fileSize: adjunto.size,
          mimeType: adjunto.mimeType,
          width: adjunto.width ?? null,
          height: adjunto.height ?? null,
          thumbnailUrl: adjunto.thumbnailUri,
        })),
        pie_foto: pie,
        estado_envio: 'sending',
        progreso: 0,
        adjuntosLocales: esImagen ? archivos : lote,
      };
    });

    setMensajes(actuales => {
      const idsPrevios = new Set([idLocal, ...idsTemporales]);
      const sinAnterior = actuales.filter(m =>
        m.id !== idLocal && !idsPrevios.has(m.id) && m.grupoAdjuntosId !== idLocal,
      );
      return [...mensajesLocales, ...sinAnterior].sort((a, b) => b.creado.localeCompare(a.creado));
    });
    fijarUltimoMensaje();

    const abortador = new AbortController();
    abortadoresRef.current.set(idLocal, abortador);
    idsTemporales.forEach(id => abortadoresRef.current.set(id, abortador));
    try {
      const enviados = await enviarAdjuntosApi(
        conversacionId,
        archivos,
        pie,
        tipoConversacion,
        (cargados, total) => {
          if (
            !montadoRef.current
            || abortador.signal.aborted
            || abortadoresRef.current.get(idLocal) !== abortador
          ) return;
          const progreso = total && total > 0 ? Math.min(1, cargados / total) : 0;
          setMensajes(actuales => actuales.map(m =>
            m.grupoAdjuntosId === idLocal || m.id === idLocal ? { ...m, progreso } : m,
          ));
        },
        abortador.signal,
      );
      if (
        !montadoRef.current
        || abortador.signal.aborted
        || abortadoresRef.current.get(idLocal) !== abortador
      ) return;
      setMensajes(actuales => [
        ...actuales.filter(m => m.id !== idLocal && m.grupoAdjuntosId !== idLocal),
        ...enviados,
      ].sort((a, b) => b.creado.localeCompare(a.creado)));
      void cargarConversaciones().catch(() => undefined);
    } catch (error) {
      if (!montadoRef.current) return;
      if (abortador.signal.aborted) {
        // cancelarAdjunto ya quitó el grupo. La respuesta tardía no debe borrar
        // una burbuja nueva si el usuario reintentó el mismo grupo enseguida.
        return;
      }
      setMensajes(actuales => actuales.map(m =>
        m.grupoAdjuntosId === idLocal || m.id === idLocal
          ? { ...m, estado_envio: 'failed', progreso: 0 }
          : m,
      ));
      alertar(
        'No se pudieron enviar los adjuntos',
        error instanceof Error ? error.message : 'Revisá la conexión e intentá nuevamente.',
      );
    } finally {
      if (abortadoresRef.current.get(idLocal) === abortador) {
        abortadoresRef.current.delete(idLocal);
        idsTemporales.forEach(id => abortadoresRef.current.delete(id));
      }
    }
  }, [
    alertar, cargarConversaciones, conversacionId, enviarAdjuntosApi,
    fijarUltimoMensaje, setMensajes, tipoConversacion, usuarioId, usuarioNombre,
  ]);

  const cancelarAdjunto = useCallback((id: string) => {
    const mensaje = mensajes.find(item => item.id === id);
    const grupo = mensaje?.grupoAdjuntosId ?? id;
    const abortador = abortadoresRef.current.get(id) ?? abortadoresRef.current.get(grupo);
    abortador?.abort();
    abortadoresRef.current.forEach((valor, clave) => {
      if (valor === abortador || clave === id || clave === grupo) abortadoresRef.current.delete(clave);
    });
    setMensajes(actuales => actuales.filter(item =>
      item.id !== id && item.grupoAdjuntosId !== grupo && item.id !== grupo,
    ));
  }, [mensajes, setMensajes]);

  const reintentarAdjunto = useCallback((mensaje: MensajeChatDto) => {
    if (mensaje.adjuntosLocales?.length) {
      void enviarAdjuntos(mensaje.adjuntosLocales, mensaje.pie_foto ?? '', mensaje.id);
    } else {
      alertar('Archivo no disponible', 'Volvé a elegir el archivo para enviarlo.');
    }
  }, [alertar, enviarAdjuntos]);

  return { enviarAdjuntos, cancelarAdjunto, reintentarAdjunto };
}
