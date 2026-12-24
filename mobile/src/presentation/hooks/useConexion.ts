/**
 * Archivo: mobile/src/presentation/hooks/useConexion.ts
 * Responsabilidad: Encapsula estado o efectos de «use conexion».
 * Diseño de sistemas: Custom Hook.
 * Principio SOLID: SRP: estado y ciclo de vida por responsabilidad.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
import NetInfo from '@react-native-community/netinfo';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppConfig } from '../../core/config/AppConfig';
import { iniciarIntervaloEnPrimerPlano } from '../../core/lifecycle/iniciarIntervaloEnPrimerPlano';


const PAUSA_MINIMA_MS = 700;
const TIMEOUT_PRUEBA_MS = 5000;
const INTERVALO_RECONEXION_MS = 15000;
const URL_PRUEBA_API = `${AppConfig.apiBaseUrl}/health`;

const esperar = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

/** Comprueba la API real; no confunde Internet disponible con backend disponible. */
async function apiDisponible(): Promise<boolean> {
  const control = new AbortController();
  const corte = setTimeout(() => control.abort(), TIMEOUT_PRUEBA_MS);
  try {
    const respuesta = await fetch(URL_PRUEBA_API, {
      method: 'GET',
      signal: control.signal,
      headers: { 'Cache-Control': 'no-cache' },
    });
    return respuesta.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(corte);
  }
}

export function useConexion() {
  const [conectado, setConectado] = useState(true);
  const [verificando, setVerificando] = useState(false);
  const [falloReintento, setFalloReintento] = useState(false);
  const activo = useRef(true);
  const revisionConexion = useRef(0);

  useEffect(() => {
    activo.current = true;
    const desuscribir = NetInfo.addEventListener(estado => {
      const revision = ++revisionConexion.current;
      if (estado.isConnected === false) {
        setConectado(false);
        return;
      }

      // Una Wi-Fi puede llegar a la API local aunque el proveedor marque
      // Internet como no disponible. La API, no el estado WAN, es el contrato.
      void apiDisponible().then(disponible => {
        if (!activo.current || revision !== revisionConexion.current) return;
        setConectado(disponible);
        setFalloReintento(!disponible);
      });
    });
    return () => {
      activo.current = false;
      revisionConexion.current += 1;
      desuscribir();
    };
  }, []);

  // Sin conexión, vuelve a probar la API sola: al volver a primer plano y
  // cada pocos segundos. Cubre la caída del backend, que NetInfo no informa.
  useEffect(() => {
    if (conectado) return undefined;

    return iniciarIntervaloEnPrimerPlano(async () => {
      const revision = revisionConexion.current;
      const disponible = await apiDisponible();
      if (disponible && activo.current && revision === revisionConexion.current) {
        setConectado(true);
        setFalloReintento(false);
      }
    }, INTERVALO_RECONEXION_MS);
  }, [conectado]);

  const reintentar = useCallback(async () => {
    setVerificando(true);
    setFalloReintento(false);
    try {
      await Promise.all([NetInfo.refresh(), esperar(PAUSA_MINIMA_MS)]);
      // La comprobación apunta a /mobile/health: evita marcar como conectada
      // una red con Internet pero sin acceso al backend que necesita la app.
      const ok = await apiDisponible();
      if (activo.current) {
        setConectado(ok);
        setFalloReintento(!ok);
      }
    } catch {
      if (activo.current) {
        setFalloReintento(true);
      }
    } finally {
      if (activo.current) {
        setVerificando(false);
      }
    }
  }, []);

  return { conectado, verificando, falloReintento, reintentar };
}
