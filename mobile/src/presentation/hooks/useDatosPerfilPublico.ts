// Archivo: mobile/src/presentation/hooks/useDatosPerfilPublico.ts
// ¿Para qué sirve? Carga el perfil público y determina si ya existe un chat con esa persona.
// ¿Qué hace? Separa las consultas remotas de la pantalla y descarta respuestas obsoletas.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { PerfilPublicoDto } from '../../data/datasources/ViajesApi';
import type { useServiciosPerfilPublico } from './useServiciosPerfilPublico';

export type TipoChatPublico = 'viaje' | 'amigo';
type Servicios = ReturnType<typeof useServiciosPerfilPublico>;
type ConversacionViaje = Awaited<ReturnType<Servicios['obtenerConversaciones']>>[number];
type ConversacionAmigo = Awaited<ReturnType<Servicios['obtenerConversacionesAmigos']>>[number];

interface Opciones {
  usuarioId: string;
  usuarioActualId?: string;
  servicios: Servicios;
}

interface EstadoPerfil {
  usuarioId: string;
  perfil: PerfilPublicoDto | null;
  error: string | null;
}

interface EstadoConversacion {
  clave: string;
  conversacion: { id: string; tipo: TipoChatPublico } | null;
}

/** Busca primero una conversación de viaje y luego una conversación privada con amigos. */
function encontrarConversacion(
  viajes: ConversacionViaje[],
  amigos: ConversacionAmigo[],
  usuarioActualId: string,
  usuarioId: string,
): EstadoConversacion['conversacion'] {
  const chatViaje = viajes.find(item => (
    (item.conductor_id === usuarioId && item.pasajero_id === usuarioActualId)
    || (item.pasajero_id === usuarioId && item.conductor_id === usuarioActualId)
  ));
  if (chatViaje) return { id: chatViaje.id, tipo: 'viaje' };

  const chatAmigo = amigos.find(item => item.otro_usuario_id === usuarioId);
  return chatAmigo ? { id: chatAmigo.id, tipo: 'amigo' } : null;
}

/** Mantiene independientes las consultas de perfil y de disponibilidad del chat. */
export function useDatosPerfilPublico({
  usuarioId,
  usuarioActualId,
  servicios,
}: Opciones) {
  const claveConversacion = `${usuarioActualId ?? ''}:${usuarioId}`;
  const [estadoPerfil, setEstadoPerfil] = useState<EstadoPerfil | null>(null);
  const [estadoConversacion, setEstadoConversacion] = useState<EstadoConversacion | null>(null);
  const montadaRef = useRef(true);
  const consultaPerfilRef = useRef(0);
  const consultaChatRef = useRef(0);

  const perfil = estadoPerfil?.usuarioId === usuarioId ? estadoPerfil.perfil : null;
  const error = estadoPerfil?.usuarioId === usuarioId ? estadoPerfil.error : null;
  const cargando = estadoPerfil?.usuarioId !== usuarioId;
  const conversacion = estadoConversacion?.clave === claveConversacion
    ? estadoConversacion.conversacion
    : null;
  const cargandoChat = Boolean(
    usuarioActualId
    && usuarioActualId !== usuarioId
    && estadoConversacion?.clave !== claveConversacion,
  );

  useEffect(() => {
    montadaRef.current = true;
    return () => {
      montadaRef.current = false;
      consultaPerfilRef.current += 1;
      consultaChatRef.current += 1;
    };
  }, []);

  /** Consulta el perfil público y no aplica respuestas de otra visita de pantalla. */
  const cargarPerfil = useCallback(async () => {
    const consulta = ++consultaPerfilRef.current;
    if (!montadaRef.current) return;

    try {
      const resultado = await servicios.obtenerPerfil(usuarioId);
      if (!montadaRef.current || consulta !== consultaPerfilRef.current) return;
      setEstadoPerfil({ usuarioId, perfil: resultado, error: null });
    } catch (cause) {
      if (montadaRef.current && consulta === consultaPerfilRef.current) {
        setEstadoPerfil({
          usuarioId,
          perfil: null,
          error: cause instanceof Error ? cause.message : 'No pudimos cargar este perfil.',
        });
      }
    }
  }, [servicios, usuarioId]);

  /** Resuelve el chat existente de forma independiente; un fallo no bloquea la carga del perfil. */
  const cargarConversacion = useCallback(async () => {
    const consulta = ++consultaChatRef.current;
    if (!montadaRef.current || !usuarioActualId || usuarioActualId === usuarioId) return;

    try {
      const [viajes, amigos] = await Promise.all([
        servicios.obtenerConversaciones(),
        servicios.obtenerConversacionesAmigos(),
      ]);
      if (!montadaRef.current || consulta !== consultaChatRef.current) return;
      setEstadoConversacion({
        clave: claveConversacion,
        conversacion: encontrarConversacion(viajes, amigos, usuarioActualId, usuarioId),
      });
    } catch {
      // El perfil sigue siendo accesible aunque la consulta secundaria del chat falle.
      if (montadaRef.current && consulta === consultaChatRef.current) {
        setEstadoConversacion({ clave: claveConversacion, conversacion: null });
      }
    }
  }, [claveConversacion, servicios, usuarioActualId, usuarioId]);

  useEffect(() => {
    let vigente = true;
    void Promise.resolve().then(() => {
      if (!vigente) return;
      void cargarPerfil();
      void cargarConversacion();
    });
    return () => {
      vigente = false;
      consultaPerfilRef.current += 1;
      consultaChatRef.current += 1;
    };
  }, [cargarPerfil, cargarConversacion]);

  return {
    perfil,
    error,
    cargando,
    conversacion,
    cargandoChat,
    cargarPerfil,
  };
}
