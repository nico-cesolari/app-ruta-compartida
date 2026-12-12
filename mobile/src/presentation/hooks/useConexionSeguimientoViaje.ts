// Archivo: mobile/src/presentation/hooks/useConexionSeguimientoViaje.ts
/**
 * Responsabilidad: mantiene el canal WebSocket y el polling de respaldo del seguimiento.
 * No solicita permisos GPS ni presenta interfaz.
 */
import { useEffect, useRef, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { SeguimientoViajeDto } from '../../data/datasources/ViajesApi';
import { AppConfig } from '../../core/config/AppConfig';
import { construirUrlSeguimientoWebSocket, siguienteEsperaReconexion } from '../utils/SeguimientoSocket';

const INTERVALO_POLLING_MS = 10_000;

interface Props {
  activo: boolean;
  viajeId: string;
  obtenerToken: () => Promise<string | null>;
  cargar: (mostrarCarga?: boolean) => Promise<void>;
  setSeguimiento: Dispatch<SetStateAction<SeguimientoViajeDto | null>>;
  setError: Dispatch<SetStateAction<string | null>>;
}

interface MensajeSeguimiento {
  type?: string;
  data?: SeguimientoViajeDto;
  message?: string;
  estado_viaje?: string;
}

/** Abre, autentica, reconecta y libera un único socket por viaje activo. */
export function useConexionSeguimientoViaje({
  activo,
  viajeId,
  obtenerToken,
  cargar,
  setSeguimiento,
  setError,
}: Props) {
  const [conectado, setConectado] = useState(false);
  const socketRef = useRef<WebSocket | null>(null);
  const pollingEnCursoRef = useRef(false);
  const socketAutenticadoRef = useRef(false);

  useEffect(() => {
    if (!activo) {
      socketAutenticadoRef.current = false;
      const frameReset = requestAnimationFrame(() => setConectado(false));
      return () => cancelAnimationFrame(frameReset);
    }

    setConectado(false);
    let cancelado = false;
    let esperaReconexion = 1_000;
    let temporizadorReconexion: ReturnType<typeof setTimeout> | null = null;
    let socket: WebSocket | null = null;

    const programarReconexion = () => {
      if (cancelado || temporizadorReconexion) return;
      temporizadorReconexion = setTimeout(() => {
        temporizadorReconexion = null;
        esperaReconexion = siguienteEsperaReconexion(esperaReconexion);
        void conectar();
      }, esperaReconexion);
    };

    const procesarMensaje = (evento: MessageEvent) => {
      if (cancelado || !socket || socketRef.current !== socket) return;
      let mensaje: MensajeSeguimiento;
      try {
        mensaje = JSON.parse(String(evento.data)) as MensajeSeguimiento;
      } catch {
        return;
      }

      if (mensaje.type === 'auth') {
        socketAutenticadoRef.current = true;
        esperaReconexion = 1_000;
        setConectado(true);
        setError(null);
        return;
      }
      if (mensaje.type === 'ubicacion' && mensaje.data) {
        setSeguimiento(actual => ({ ...(actual ?? mensaje.data!), ...mensaje.data! }));
        setError(null);
        return;
      }
      if (mensaje.type === 'finalizado') {
        setSeguimiento(actual => actual
          ? { ...actual, activo: false, estado_viaje: mensaje.estado_viaje ?? 'finalizado' }
          : actual);
        void cargar(false);
        socket?.close(1000, 'Viaje finalizado');
        return;
      }
      if (mensaje.type === 'error' && mensaje.message) setError(mensaje.message);
    };

    const conectar = async () => {
      try {
        const token = await obtenerToken();
        if (cancelado) return;
        if (!token) {
          setConectado(false);
          setError('Tu sesión venció. Iniciá sesión de nuevo para ver el seguimiento.');
          return;
        }

        const nuevoSocket = new WebSocket(
          construirUrlSeguimientoWebSocket(AppConfig.apiBaseUrl, viajeId),
        );
        socket = nuevoSocket;
        socketRef.current = nuevoSocket;
        nuevoSocket.onopen = () => {
          if (!cancelado && socketRef.current === nuevoSocket) nuevoSocket.send(JSON.stringify({ type: 'auth', token }));
        };
        nuevoSocket.onmessage = evento => {
          if (socketRef.current === nuevoSocket) procesarMensaje(evento);
        };
        nuevoSocket.onerror = () => nuevoSocket.close();
        nuevoSocket.onclose = eventoCierre => {
          if (cancelado || socketRef.current !== nuevoSocket) return;
          socketAutenticadoRef.current = false;
          socketRef.current = null;
          setConectado(false);
          if (eventoCierre.code === 1000) return;
          if (eventoCierre.code >= 4400 && eventoCierre.code <= 4499) {
            setError('No tenés permiso para acceder al seguimiento de este viaje.');
            return;
          }
          programarReconexion();
        };
      } catch {
        if (cancelado) return;
        setConectado(false);
        programarReconexion();
      }
    };

    void conectar();
    return () => {
      cancelado = true;
      socketAutenticadoRef.current = false;
      if (temporizadorReconexion) clearTimeout(temporizadorReconexion);
      const actual = socketRef.current;
      socketRef.current = null;
      if (actual) {
        actual.onopen = null;
        actual.onmessage = null;
        actual.onerror = null;
        actual.onclose = null;
        actual.close(1000, 'Pantalla de seguimiento cerrada');
      }
    };
  }, [activo, viajeId, obtenerToken, cargar, setSeguimiento, setError]);

  useEffect(() => {
    if (!activo || conectado) return;
    const consultarRespaldo = async () => {
      if (pollingEnCursoRef.current) return;
      pollingEnCursoRef.current = true;
      try {
        await cargar(false);
      } finally {
        pollingEnCursoRef.current = false;
      }
    };
    const intervalo = setInterval(() => { void consultarRespaldo(); }, INTERVALO_POLLING_MS);
    return () => clearInterval(intervalo);
  }, [activo, conectado, cargar]);

  return { conectado, socketRef, socketAutenticadoRef };
}
