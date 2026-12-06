/**
 * Archivo: mobile/src/presentation/hooks/useConexion.ts
 * Responsabilidad: Encapsula estado o efectos de «use conexion».
 * Diseño de sistemas: Custom Hook.
 * Principio SOLID: SRP: estado y ciclo de vida por responsabilidad.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
import NetInfo, { NetInfoState } from '@react-native-community/netinfo';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppConfig } from '../../core/config/AppConfig';

const hayRed = (e: NetInfoState) =>
  e.isConnected !== false && e.isInternetReachable !== false;

const PAUSA_MINIMA_MS = 700;
const TIMEOUT_PRUEBA_MS = 5000;
const URLS_PRUEBA = [
  `${AppConfig.apiBaseUrl}/`,
  'https://clients3.google.com/generate_204',
];

const esperar = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

/** true si alguna URL de prueba responde dentro del tiempo límite. */
async function responderAlguna(): Promise<boolean> {
  for (const url of URLS_PRUEBA) {
    const control = new AbortController();
    const corte = setTimeout(() => control.abort(), TIMEOUT_PRUEBA_MS);
    try {
      await fetch(url, { method: 'GET', signal: control.signal });
      return true;
    } catch {
      // prueba con la siguiente
    } finally {
      clearTimeout(corte);
    }
  }
  return false;
}

export function useConexion() {
  const [conectado, setConectado] = useState(true);
  const [verificando, setVerificando] = useState(false);
  const [falloReintento, setFalloReintento] = useState(false);
  const activo = useRef(true);

  useEffect(() => {
    activo.current = true;
    const desuscribir = NetInfo.addEventListener(e => {
      const ok = hayRed(e);
      setConectado(ok);
      if (ok) {
        setFalloReintento(false);
      }
    });
    return () => {
      activo.current = false;
      desuscribir();
    };
  }, []);

  const reintentar = useCallback(async () => {
    setVerificando(true);
    setFalloReintento(false);
    try {
      const [estado] = await Promise.all([
        NetInfo.refresh(),
        esperar(PAUSA_MINIMA_MS),
      ]);
      // NetInfo puede quedar con "sin internet" en caché: se confirma con una
      // petición real antes de darlo por perdido.
      const ok = hayRed(estado) || (await responderAlguna());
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
