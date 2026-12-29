// Archivo: mobile/src/core/lifecycle/iniciarIntervaloEnPrimerPlano.ts
import { AppState, AppStateStatus } from 'react-native';

interface FuenteAppState {
  currentState: AppStateStatus | null;
  addEventListener(
    tipo: 'change',
    listener: (estado: AppStateStatus) => void,
  ): { remove(): void };
}

/**
 * Ejecuta una actualización inmediata y periódica solo mientras la app está activa.
 * Evita consultas solapadas y libera el intervalo al pasar a segundo plano.
 */
export function iniciarIntervaloEnPrimerPlano(
  actualizar: () => void | Promise<void>,
  intervaloMs: number,
  fuente: FuenteAppState = AppState as unknown as FuenteAppState,
): () => void {
  if (!Number.isFinite(intervaloMs) || intervaloMs <= 0) {
    throw new Error('El intervalo debe ser un número positivo.');
  }

  let temporizador: ReturnType<typeof setInterval> | null = null;
  let vigente = true;
  let actualizacionEnCurso = false;

  const ejecutar = (): void => {
    if (!vigente || actualizacionEnCurso) return;
    actualizacionEnCurso = true;
    void Promise.resolve()
      .then(actualizar)
      .catch(() => undefined)
      .finally(() => {
        actualizacionEnCurso = false;
      });
  };

  const sincronizarEstado = (estado: AppStateStatus | null): void => {
    if (!vigente) return;

    if (estado !== 'background' && estado !== 'inactive') {
      ejecutar();
      if (temporizador === null) {
        temporizador = setInterval(ejecutar, intervaloMs);
      }
      return;
    }

    if (temporizador !== null) {
      clearInterval(temporizador);
      temporizador = null;
    }
  };

  // currentState puede ser null durante la inicialización de React Native.
  sincronizarEstado(fuente.currentState);
  const suscripcion = fuente.addEventListener('change', sincronizarEstado);

  return () => {
    vigente = false;
    if (temporizador !== null) clearInterval(temporizador);
    temporizador = null;
    suscripcion.remove();
  };
}
