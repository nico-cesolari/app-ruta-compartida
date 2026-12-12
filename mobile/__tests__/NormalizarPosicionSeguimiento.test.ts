// Archivo: mobile/__tests__/NormalizarPosicionSeguimiento.test.ts
import { normalizarPosicionSeguimiento } from '../src/presentation/utils/NormalizarPosicionSeguimiento';

describe('normalizarPosicionSeguimiento', () => {
  it('normaliza una lectura GPS válida y conserva su timestamp', () => {
    expect(normalizarPosicionSeguimiento({
      latitude: -32.4075,
      longitude: -63.2402,
      heading: 180,
      speed: 12.5,
      accuracy: 8,
    }, '2026-10-31T12:00:00.000Z')).toEqual({
      latitud: -32.4075,
      longitud: -63.2402,
      rumbo: 180,
      velocidad: 12.5,
      precision: 8,
      timestamp: '2026-10-31T12:00:00.000Z',
    });
  });

  it.each([
    [Number.NaN, 0],
    [0, Number.POSITIVE_INFINITY],
    [-90.01, 0],
    [90.01, 0],
    [0, -180.01],
    [0, 180.01],
  ])('rechaza coordenadas fuera de rango (%s, %s)', (latitude, longitude) => {
    expect(normalizarPosicionSeguimiento({ latitude, longitude })).toBeNull();
  });

  it('convierte rumbo, velocidad y precisión inválidos en null', () => {
    expect(normalizarPosicionSeguimiento({
      latitude: 0,
      longitude: 0,
      heading: -1,
      speed: Number.NaN,
      accuracy: Number.POSITIVE_INFINITY,
    })).toMatchObject({
      rumbo: null,
      velocidad: null,
      precision: null,
    });
  });

  it('acepta coordenadas en los límites geográficos', () => {
    expect(normalizarPosicionSeguimiento({ latitude: 90, longitude: 180 })).not.toBeNull();
    expect(normalizarPosicionSeguimiento({ latitude: -90, longitude: -180 })).not.toBeNull();
  });
});
