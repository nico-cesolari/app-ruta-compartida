/**
 * Archivo: mobile/src/presentation/hooks/useColaMensajesOffline.ts
 * Responsabilidad: Persiste, restaura y reenvía mensajes de texto cuando vuelve la conectividad.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import NetInfo from '@react-native-community/netinfo';
import type { ArchivoAdjuntoLocal, MensajeDto } from '../../data/datasources/ViajesApi';
import { mensajeLocalDesdeCola } from '../utils/MensajeLocalDesdeCola';
import type { TipoConversacionChat } from './useChatEnTiempoReal';

const CLAVE_COLA_CHAT_OFFLINE = 'ruta_compartida_chat_offline_v1';

export type MensajeChatDto = MensajeDto & {
  adjuntosLocales?: ArchivoAdjuntoLocal[];
  grupoAdjuntosId?: string;
};

export interface MensajeTextoPendiente {
  idLocal: string;
  conversacionId: string;
  tipo: TipoConversacionChat;
  contenido: string;
  clientId: string;
  creado: string;
  autorId: string;
  autorNombre: string;
}

interface UseColaMensajesOfflineProps {
  usuarioId?: string | null;
  conversacionActivaId: string | null;
  setMensajes: Dispatch<SetStateAction<MensajeChatDto[]>>;
  cargarConversaciones: (forzar?: boolean) => Promise<void>;
  leerDatoLocal: (clave: string) => Promise<string | null>;
  guardarDatoLocal: (clave: string, valor: string) => Promise<void>;
  enviarMensaje: (
    conversacionId: string,
    tipo: TipoConversacionChat,
    contenido: string,
    clientId: string,
  ) => Promise<MensajeChatDto>;
}

function esMensajeTextoPendiente(item: unknown): item is MensajeTextoPendiente {
  if (!item || typeof item !== 'object') return false;
  const mensaje = item as Partial<MensajeTextoPendiente>;
  return typeof mensaje.idLocal === 'string'
    && typeof mensaje.conversacionId === 'string'
    && (mensaje.tipo === 'viaje' || mensaje.tipo === 'amigo')
    && typeof mensaje.contenido === 'string'
    && typeof mensaje.clientId === 'string'
    && typeof mensaje.creado === 'string'
    && typeof mensaje.autorId === 'string'
    && typeof mensaje.autorNombre === 'string';
}

/** La cola se conserva por usuario y se procesa en orden, sin duplicar client_id. */
export function useColaMensajesOffline({
  usuarioId,
  conversacionActivaId,
  setMensajes,
  cargarConversaciones,
  leerDatoLocal,
  guardarDatoLocal,
  enviarMensaje,
}: UseColaMensajesOfflineProps) {
  const colaMensajesOfflineRef = useRef<MensajeTextoPendiente[]>([]);
  const colaOfflineCargadaRef = useRef(false);
  const usuarioCargadoRef = useRef<string | null>(null);
  const procesandoColaOfflineRef = useRef(false);
  const procesamientoPendienteRef = useRef(false);
  const procesarActualRef = useRef<(() => Promise<void>) | null>(null);
  const usuarioIdActualRef = useRef(usuarioId);
  const conversacionActivaIdRef = useRef(conversacionActivaId);
  const escriturasColaRef = useRef<Promise<void>>(Promise.resolve());
  const [revisionCola, setRevisionCola] = useState(0);

  useLayoutEffect(() => {
    usuarioIdActualRef.current = usuarioId;
    conversacionActivaIdRef.current = conversacionActivaId;
  }, [usuarioId, conversacionActivaId]);

  const persistirColaMensajesOffline = useCallback(async () => {
    if (
      !usuarioId
      || usuarioIdActualRef.current !== usuarioId
      || !colaOfflineCargadaRef.current
    ) return;

    const clave = `${CLAVE_COLA_CHAT_OFFLINE}_${usuarioId}`;
    // Leemos la cola al ejecutar la escritura, no al encolarla: si una operación
    // anterior falla y restaura un pendiente, la siguiente persiste el estado real.
    const escritura = escriturasColaRef.current
      .catch(() => undefined)
      .then(() => {
        // Una escritura encolada por la cuenta anterior no puede leer la cola
        // que la hidratación ya reemplazó por los datos de otra cuenta.
        if (
          usuarioIdActualRef.current !== usuarioId
          || !colaOfflineCargadaRef.current
        ) return;
        return guardarDatoLocal(
          clave,
          JSON.stringify(colaMensajesOfflineRef.current),
        );
      });
    escriturasColaRef.current = escritura;
    await escritura;
  }, [guardarDatoLocal, usuarioId]);

  const procesarColaMensajesOffline = useCallback(async () => {
    if (
      !usuarioId
      || usuarioIdActualRef.current !== usuarioId
      || !colaOfflineCargadaRef.current
    ) return;

    if (procesandoColaOfflineRef.current) {
      procesamientoPendienteRef.current = true;
      return;
    }

    procesandoColaOfflineRef.current = true;
    try {
      let red;
      try {
        red = await NetInfo.fetch();
      } catch {
        return;
      }

      if (
        usuarioIdActualRef.current !== usuarioId
        || red.isConnected !== true
        || red.isInternetReachable === false
      ) return;

      for (const pendiente of [...colaMensajesOfflineRef.current]) {
        if (usuarioIdActualRef.current !== usuarioId) break;

        setMensajes(actuales => {
          if (usuarioIdActualRef.current !== usuarioId) return actuales;
          return actuales.map(m => (
            m.id === pendiente.idLocal ? { ...m, estado_envio: 'sending' } : m
          ));
        });

        try {
          const enviado = await enviarMensaje(
            pendiente.conversacionId,
            pendiente.tipo,
            pendiente.contenido,
            pendiente.clientId,
          );
          // Una sesión nueva nunca debe modificar la cola ni la pantalla de la anterior.
          if (usuarioIdActualRef.current !== usuarioId) break;

          const colaAnterior = colaMensajesOfflineRef.current;
          const colaSinPendiente = colaAnterior.filter(
            item => item.clientId !== pendiente.clientId,
          );
          colaMensajesOfflineRef.current = colaSinPendiente;
          try {
            await persistirColaMensajesOffline();
          } catch (error) {
            // Una respuesta de otra sesión nunca puede restaurar su cola sobre la actual.
            if (usuarioIdActualRef.current === usuarioId) {
              const colaActual = colaMensajesOfflineRef.current;
              if (colaActual === colaSinPendiente) {
                colaMensajesOfflineRef.current = colaAnterior;
              } else if (!colaActual.some(item => item.clientId === pendiente.clientId)) {
                colaMensajesOfflineRef.current = [...colaActual, pendiente]
                  .sort((a, b) => a.creado.localeCompare(b.creado));
              }
            }
            throw error;
          }

          setMensajes(actuales => {
            if (usuarioIdActualRef.current !== usuarioId) return actuales;
            const restantes = actuales.filter(
              m => m.id !== pendiente.idLocal
                && m.client_id !== pendiente.clientId
                && m.id !== enviado.id,
            );
            const sigueEnContexto = conversacionActivaIdRef.current === pendiente.conversacionId;
            return sigueEnContexto
              ? [enviado, ...restantes].sort((a, b) => b.creado.localeCompare(a.creado))
              : restantes;
          });
          void cargarConversaciones(true).catch(() => undefined);
        } catch {
          if (usuarioIdActualRef.current !== usuarioId) break;
          setMensajes(actuales => {
            if (usuarioIdActualRef.current !== usuarioId) return actuales;
            return actuales.map(m => (
              m.id === pendiente.idLocal ? { ...m, estado_envio: 'failed' } : m
            ));
          });
          break;
        }
      }
    } finally {
      procesandoColaOfflineRef.current = false;
      if (procesamientoPendienteRef.current) {
        procesamientoPendienteRef.current = false;
        const procesarActual = procesarActualRef.current;
        if (procesarActual) void procesarActual();
      }
    }
  }, [usuarioId, persistirColaMensajesOffline, cargarConversaciones, enviarMensaje, setMensajes]);

  useEffect(() => {
    procesarActualRef.current = procesarColaMensajesOffline;
  }, [procesarColaMensajesOffline]);

  // La cola se hidrata una sola vez por usuario. Cambiar de conversación usa
  // la copia en memoria y evita lecturas tardías que puedan restaurar mensajes enviados.
  useEffect(() => {
    if (!usuarioId) {
      usuarioCargadoRef.current = null;
      colaMensajesOfflineRef.current = [];
      colaOfflineCargadaRef.current = false;
      return;
    }

    if (usuarioCargadoRef.current === usuarioId && colaOfflineCargadaRef.current) return;
    if (usuarioCargadoRef.current !== usuarioId) {
      usuarioCargadoRef.current = usuarioId;
      colaMensajesOfflineRef.current = [];
    }
    colaOfflineCargadaRef.current = false;

    let vigente = true;
    void (async () => {
      let guardada: string | null = null;
      try {
        guardada = await leerDatoLocal(`${CLAVE_COLA_CHAT_OFFLINE}_${usuarioId}`);
      } catch {
        // La cola en memoria todavía puede recuperarse aunque falle la lectura local.
      }
      if (!vigente || usuarioIdActualRef.current !== usuarioId) return;

      let parseada: MensajeTextoPendiente[] = [];
      try {
        const contenido: unknown = guardada ? JSON.parse(guardada) : [];
        parseada = Array.isArray(contenido) ? contenido.filter(esMensajeTextoPendiente) : [];
      } catch {
        parseada = [];
      }

      // Conserva cualquier mensaje nuevo agregado mientras terminaba la hidratación.
      const agregadosDuranteCarga = colaMensajesOfflineRef.current;
      const unicos = new Map<string, MensajeTextoPendiente>();
      for (const pendiente of parseada) unicos.set(pendiente.clientId, pendiente);
      for (const pendiente of agregadosDuranteCarga) unicos.set(pendiente.clientId, pendiente);
      colaMensajesOfflineRef.current = [...unicos.values()]
        .sort((a, b) => a.creado.localeCompare(b.creado));

      colaOfflineCargadaRef.current = true;
      if (agregadosDuranteCarga.length > 0) {
        void persistirColaMensajesOffline().catch(() => undefined);
      }
      setRevisionCola(revision => revision + 1);
    })();

    return () => { vigente = false; };
  }, [usuarioId, leerDatoLocal, persistirColaMensajesOffline]);

  // La lista visible se reconstruye desde memoria al cambiar de conversación,
  // sin volver a consultar almacenamiento ni reinsertar una respuesta ya enviada.
  useEffect(() => {
    if (!usuarioId || !conversacionActivaId || !colaOfflineCargadaRef.current) return;
    const conversacionId = conversacionActivaId;

    setMensajes(actuales => {
      if (
        usuarioIdActualRef.current !== usuarioId
        || conversacionActivaIdRef.current !== conversacionId
      ) return actuales;

      const locales = colaMensajesOfflineRef.current
        .filter(item => item.conversacionId === conversacionId)
        .map(mensajeLocalDesdeCola);
      const existentes = new Set<string>();
      for (const mensaje of actuales) {
        existentes.add(mensaje.id);
        if (mensaje.client_id) existentes.add(mensaje.client_id);
      }
      const nuevos = locales.filter(mensaje => {
        const duplicado = existentes.has(mensaje.id)
          || Boolean(mensaje.client_id && existentes.has(mensaje.client_id));
        existentes.add(mensaje.id);
        if (mensaje.client_id) existentes.add(mensaje.client_id);
        return !duplicado;
      });
      return [...actuales, ...nuevos].sort((a, b) => b.creado.localeCompare(a.creado));
    });
  }, [usuarioId, conversacionActivaId, revisionCola, setMensajes]);

  useEffect(() => {
    if (usuarioId && colaOfflineCargadaRef.current) {
      void procesarColaMensajesOffline();
    }
  }, [usuarioId, revisionCola, procesarColaMensajesOffline]);

  return {
    colaMensajesOfflineRef,
    persistirColaMensajesOffline,
    procesarColaMensajesOffline,
  };
}
