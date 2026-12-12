// Archivo: mobile/__tests__/DuracionGrabacionAudio.test.ts
import {
  DURACION_MINIMA_GRABACION_MS,
  obtenerDuracionRealGrabacion,
} from '../src/presentation/utils/DuracionGrabacionAudio';

describe('duración de grabaciones de voz', () => {
  it('usa el tiempo transcurrido aunque el estado nativo vuelva a cero al detener', () => {
    const duracion = obtenerDuracionRealGrabacion({
      iniciadaEn: 10_000,
      duracionNativaMs: 0,
      duracionVisibleMs: 0,
      instanteActualMs: 10_480,
    });

    expect(duracion).toBe(480);
    expect(duracion).toBeGreaterThan(DURACION_MINIMA_GRABACION_MS);
  });

  it('conserva la medición más precisa entre el estado nativo y el reloj', () => {
    expect(obtenerDuracionRealGrabacion({
      iniciadaEn: 10_000,
      duracionNativaMs: 1_120,
      duracionVisibleMs: 800,
      instanteActualMs: 10_900,
    })).toBe(1_120);
  });

  it('acepta notas breves que superan el umbral de archivo vacío', () => {
    const duracion = obtenerDuracionRealGrabacion({
      iniciadaEn: 10_000,
      duracionNativaMs: 0,
      duracionVisibleMs: 0,
      instanteActualMs: 10_230,
    });

    expect(duracion).toBeGreaterThanOrEqual(DURACION_MINIMA_GRABACION_MS);
  });

  it('no devuelve una duración negativa si el reloj retrocede', () => {
    expect(obtenerDuracionRealGrabacion({
      iniciadaEn: 10_000,
      duracionNativaMs: 0,
      duracionVisibleMs: 0,
      instanteActualMs: 9_900,
    })).toBe(0);
  });
});
