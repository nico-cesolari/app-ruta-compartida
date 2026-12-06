/**
 * Archivo: mobile/src/presentation/hooks/useAhora.ts
 * Responsabilidad: Comparte un único reloj entre consumidores activos de la capa de presentación.
 */
import { useCallback, useSyncExternalStore } from 'react';

interface SuscriptorAhora {
  intervaloMs: number;
  ultimaActualizacion: number;
  notificar: () => void;
}

const suscriptores = new Set<SuscriptorAhora>();
let temporizador: ReturnType<typeof setInterval> | null = null;
let intervaloActivo = 0;
let ahoraCompartido = Date.now();

function detenerTemporizador(): void {
  if (temporizador) clearInterval(temporizador);
  temporizador = null;
  intervaloActivo = 0;
}

function sincronizarTemporizador(): void {
  if (suscriptores.size === 0) {
    detenerTemporizador();
    return;
  }

  const siguienteIntervalo = Math.max(
    250,
    Math.min(...Array.from(suscriptores, suscriptor => suscriptor.intervaloMs)),
  );
  if (temporizador && intervaloActivo === siguienteIntervalo) return;

  detenerTemporizador();
  intervaloActivo = siguienteIntervalo;
  temporizador = setInterval(() => {
    const ahora = Date.now();
    ahoraCompartido = ahora;
    suscriptores.forEach(suscriptor => {
      if (ahora - suscriptor.ultimaActualizacion < suscriptor.intervaloMs) return;
      suscriptor.ultimaActualizacion = ahora;
      suscriptor.notificar();
    });
  }, siguienteIntervalo);
}

function suscribir(intervaloMs: number, notificar: () => void): () => void {
  const intervaloValido = Number.isFinite(intervaloMs) ? Math.max(250, intervaloMs) : 30000;
  const suscriptor: SuscriptorAhora = {
    intervaloMs: intervaloValido,
    ultimaActualizacion: Date.now(),
    notificar,
  };
  suscriptores.add(suscriptor);
  ahoraCompartido = Date.now();
  sincronizarTemporizador();

  return () => {
    suscriptores.delete(suscriptor);
    sincronizarTemporizador();
  };
}

const obtenerAhora = (): number => ahoraCompartido;
const obtenerAhoraServidor = (): number => ahoraCompartido;
const noSuscribir = (): (() => void) => () => undefined;

/**
 * Devuelve la hora compartida. El temporizador global existe solo mientras haya
 * al menos un consumidor activo y se adapta al menor intervalo solicitado.
 */
export function useAhora(intervaloMs = 30000, activo = true): number {
  const suscripcion = useCallback(
    (notificar: () => void) => (activo ? suscribir(intervaloMs, notificar) : noSuscribir()),
    [intervaloMs, activo],
  );
  return useSyncExternalStore(suscripcion, obtenerAhora, obtenerAhoraServidor);
}
