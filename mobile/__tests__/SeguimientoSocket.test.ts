// Archivo: mobile/__tests__/SeguimientoSocket.test.ts
import {
  construirUrlSeguimientoWebSocket,
  ESPERA_MAXIMA_RECONEXION_MS,
  siguienteEsperaReconexion,
} from '../src/presentation/utils/SeguimientoSocket';

describe('construirUrlSeguimientoWebSocket', () => {
  it('convierte HTTP en WS y agrega el identificador codificado', () => {
    expect(construirUrlSeguimientoWebSocket('http://localhost:8102/mobile', 'viaje 1'))
      .toBe('ws://localhost:8102/mobile/ws/viajes/viaje%201/ubicacion');
  });

  it('convierte HTTPS en WSS', () => {
    expect(construirUrlSeguimientoWebSocket('https://api.ruta.com/', 'abc'))
      .toBe('wss://api.ruta.com/ws/viajes/abc/ubicacion');
  });

  it('elimina barras finales para evitar rutas con doble separador', () => {
    expect(construirUrlSeguimientoWebSocket('https://api.ruta.com///', 'abc'))
      .toBe('wss://api.ruta.com/ws/viajes/abc/ubicacion');
  });
});

it('codifica identificadores con caracteres reservados y conserva el prefijo base', () => {
  expect(construirUrlSeguimientoWebSocket('https://api.ruta.com/base/', 'viaje/a?b'))
    .toBe('wss://api.ruta.com/base/ws/viajes/viaje%2Fa%3Fb/ubicacion');
});

describe('siguienteEsperaReconexion', () => {
  it('duplica la espera entre intentos', () => {
    expect(siguienteEsperaReconexion(1000)).toBe(2000);
    expect(siguienteEsperaReconexion(2000)).toBe(4000);
    expect(siguienteEsperaReconexion(4000)).toBe(8000);
  });

  it('respeta el máximo de espera', () => {
    expect(siguienteEsperaReconexion(8000)).toBe(ESPERA_MAXIMA_RECONEXION_MS);
    expect(siguienteEsperaReconexion(15000)).toBe(ESPERA_MAXIMA_RECONEXION_MS);
  });

  it('recupera un intervalo seguro ante valores inválidos', () => {
    expect(siguienteEsperaReconexion(0)).toBe(1000);
    expect(siguienteEsperaReconexion(-1)).toBe(1000);
    expect(siguienteEsperaReconexion(Number.NaN)).toBe(1000);
  });

  it('permite configurar el máximo para pruebas y otros consumidores', () => {
    expect(siguienteEsperaReconexion(4000, 5000)).toBe(5000);
  });
});
