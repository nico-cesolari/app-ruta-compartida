// Archivo: mobile/__tests__/AxiosHttpClient.test.ts
/**
 * Comprueba caché de lecturas, cancelación y traducción segura de errores HTTP.
 */
jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  digestStringAsync: jest.fn(async (_algoritmo: string, contenido: string) => `sha256:${contenido}`),
}));

jest.mock('axios', () => ({
  __esModule: true,
  default: {
    create: jest.fn(() => ({
      get: jest.fn(),
      post: jest.fn(),
      put: jest.fn(),
      patch: jest.fn(),
      delete: jest.fn(),
    })),
    isAxiosError: jest.fn(() => false),
  },
}));

import axios from 'axios';
import * as Crypto from 'expo-crypto';
import { AxiosHttpClient } from '../src/core/http/AxiosHttpClient';
import { AppError } from '../src/core/errors/AppError';

type InstanciaAxiosPrueba = {
  get: jest.Mock;
  post: jest.Mock;
  put: jest.Mock;
  patch: jest.Mock;
  delete: jest.Mock;
};

function crearCliente() {
  const cliente = new AxiosHttpClient('https://api.test', 5000);
  const resultados = (axios.create as jest.Mock).mock.results;
  const instancia = resultados[resultados.length - 1]?.value as InstanciaAxiosPrueba;
  return { cliente, instancia };
}

describe('AxiosHttpClient (caché de lecturas)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('reutiliza una respuesta GET para la misma sesión y URL', async () => {
    const { cliente, instancia } = crearCliente();
    const datos = [{ id: 'viaje-1' }];
    instancia.get.mockResolvedValue({ data: datos });
    const opciones = { headers: { Authorization: 'Bearer usuario-a' } };

    await expect(cliente.get('/viajes', opciones)).resolves.toEqual(datos);
    await expect(cliente.get('/viajes', opciones)).resolves.toEqual(datos);
    expect(instancia.get).toHaveBeenCalledTimes(1);
  });

  it('separa las respuestas en caché entre sesiones distintas', async () => {
    const { cliente, instancia } = crearCliente();
    instancia.get
      .mockResolvedValueOnce({ data: { nombre: 'Persona A' } })
      .mockResolvedValueOnce({ data: { nombre: 'Persona B' } });

    await expect(cliente.get('/me', { headers: { Authorization: 'Bearer token-a' } }))
      .resolves.toEqual({ nombre: 'Persona A' });
    await expect(cliente.get('/me', { headers: { Authorization: 'Bearer token-b' } }))
      .resolves.toEqual({ nombre: 'Persona B' });
    expect(instancia.get).toHaveBeenCalledTimes(2);
  });

  it('separa la caché cuando cambia una cabecera que modifica la respuesta', async () => {
    const { cliente, instancia } = crearCliente();
    instancia.get
      .mockResolvedValueOnce({ data: { idioma: 'es' } })
      .mockResolvedValueOnce({ data: { idioma: 'pt' } });

    await expect(cliente.get('/me', { headers: { Authorization: 'Bearer token', 'Accept-Language': 'es' } }))
      .resolves.toEqual({ idioma: 'es' });
    await expect(cliente.get('/me', { headers: { 'Accept-Language': 'pt', Authorization: 'Bearer token' } }))
      .resolves.toEqual({ idioma: 'pt' });
    expect(instancia.get).toHaveBeenCalledTimes(2);
  });

  it('mantiene una misma entrada si solo cambia el orden de las cabeceras', async () => {
    const { cliente, instancia } = crearCliente();
    instancia.get.mockResolvedValue({ data: { id: 'usuario' } });

    await cliente.get('/me', { headers: { Authorization: 'Bearer token', 'Accept-Language': 'es' } });
    await cliente.get('/me', { headers: { 'Accept-Language': 'es', Authorization: 'Bearer token' } });
    expect(instancia.get).toHaveBeenCalledTimes(1);
  });

  it('usa SHA-256 para aislar sesiones sin guardar tokens en la clave de caché', async () => {
    const { cliente, instancia } = crearCliente();
    instancia.get
      .mockResolvedValueOnce({ data: { nombre: 'Persona A' } })
      .mockResolvedValueOnce({ data: { nombre: 'Persona B' } });

    await cliente.get('/me', { headers: { Authorization: 'Bearer token-a' } });
    await cliente.get('/me', { headers: { Authorization: 'Bearer token-b' } });

    const digest = Crypto.digestStringAsync as jest.MockedFunction<typeof Crypto.digestStringAsync>;
    expect(digest).toHaveBeenCalledWith(
      Crypto.CryptoDigestAlgorithm.SHA256,
      'authorization:Bearer token-a',
    );
    expect(digest).toHaveBeenCalledWith(
      Crypto.CryptoDigestAlgorithm.SHA256,
      'authorization:Bearer token-b',
    );
    expect(instancia.get).toHaveBeenCalledTimes(2);
  });

  it('no reutiliza ubicaciones ni datos de seguimiento en tiempo real', async () => {
    const { cliente, instancia } = crearCliente();
    instancia.get
      .mockResolvedValueOnce({ data: { latitud: -32.4 } })
      .mockResolvedValueOnce({ data: { latitud: -32.5 } });

    await expect(cliente.get('/viajes/viaje-1/ubicacion')).resolves.toEqual({ latitud: -32.4 });
    await expect(cliente.get('/viajes/viaje-1/ubicacion')).resolves.toEqual({ latitud: -32.5 });
    expect(instancia.get).toHaveBeenCalledTimes(2);
  });

  it('omite caché y deduplicación en consultas con señal de cancelación', async () => {
    const { cliente, instancia } = crearCliente();
    const controlador = new AbortController();
    instancia.get.mockResolvedValue({ data: [{ id: 'viaje' }] });

    await expect(cliente.get('/viajes', { signal: controlador.signal }))
      .resolves.toEqual([{ id: 'viaje' }]);

    expect(instancia.get).toHaveBeenCalledWith('/viajes', expect.objectContaining({
      signal: controlador.signal,
    }));
  });

  it('permite usar una lectura vencida brevemente si falla la red', async () => {
    jest.useFakeTimers();
    try {
      const { cliente, instancia } = crearCliente();
      const datos = [{ id: 'viaje-guardado' }];
      (axios.isAxiosError as unknown as jest.Mock).mockReturnValue(true);
      const falloRed = { config: { url: '/viajes' }, message: 'Network Error' };
      instancia.get.mockResolvedValueOnce({ data: datos })
        .mockRejectedValueOnce(falloRed)
        .mockRejectedValueOnce(falloRed)
        .mockRejectedValueOnce(falloRed);

      await expect(cliente.get('/viajes')).resolves.toEqual(datos);
      jest.advanceTimersByTime(45_001);
      const revalidacion = cliente.get('/viajes');
      await jest.advanceTimersByTimeAsync(750);
      await expect(revalidacion).resolves.toEqual(datos);
      expect(instancia.get).toHaveBeenCalledTimes(4);
    } finally {
      jest.useRealTimers();
    }
  });

  it('deja de servir datos antiguos cuando superan el margen sin conexión', async () => {
    jest.useFakeTimers();
    try {
      const { cliente, instancia } = crearCliente();
      (axios.isAxiosError as unknown as jest.Mock).mockReturnValue(true);
      const falloRed = { config: { url: '/viajes' }, message: 'Network Error' };
      instancia.get.mockResolvedValueOnce({ data: [{ id: 'viaje-antiguo' }] })
        .mockRejectedValueOnce(falloRed)
        .mockRejectedValueOnce(falloRed);

      await cliente.get('/viajes');
      jest.advanceTimersByTime(45_001 + 120_001);
      const revalidacion = cliente.get('/viajes');
      await jest.advanceTimersByTimeAsync(750);
      await expect(revalidacion).rejects.toMatchObject({ code: 'RED' });
      expect(instancia.get).toHaveBeenCalledTimes(4);
    } finally {
      jest.useRealTimers();
    }
  });

  it('reintenta dos veces un GET ante fallos transitorios y luego devuelve la respuesta', async () => {
    jest.useFakeTimers();
    try {
      const { cliente, instancia } = crearCliente();
      (axios.isAxiosError as unknown as jest.Mock).mockReturnValue(true);
      const falloRed = { config: { url: '/viajes' }, message: 'Network Error' };
      const datos = [{ id: 'viaje-recuperado' }];
      instancia.get
        .mockRejectedValueOnce(falloRed)
        .mockRejectedValueOnce(falloRed)
        .mockResolvedValueOnce({ data: datos });

      const lectura = cliente.get('/viajes');
      await jest.advanceTimersByTimeAsync(750);

      await expect(lectura).resolves.toEqual(datos);
      expect(instancia.get).toHaveBeenCalledTimes(3);
    } finally {
      jest.useRealTimers();
    }
  });

  it('cancela el reintento pendiente cuando la pantalla aborta la lectura', async () => {
    jest.useFakeTimers();
    try {
      const { cliente, instancia } = crearCliente();
      const controlador = new AbortController();
      (axios.isAxiosError as unknown as jest.Mock).mockReturnValue(true);
      instancia.get.mockRejectedValueOnce({
        config: { url: '/viajes' },
        message: 'Network Error',
      });

      const lectura = cliente.get('/viajes', { signal: controlador.signal });
      await jest.advanceTimersByTimeAsync(0);
      expect(jest.getTimerCount()).toBe(1);

      controlador.abort();

      await expect(lectura).rejects.toMatchObject({ code: 'CANCELADO' });
      expect(instancia.get).toHaveBeenCalledTimes(1);
      expect(jest.getTimerCount()).toBe(0);
    } finally {
      jest.useRealTimers();
    }
  });

  it('no reintenta errores de autorización', async () => {
    const { cliente, instancia } = crearCliente();
    (axios.isAxiosError as unknown as jest.Mock).mockReturnValue(true);
    instancia.get.mockRejectedValueOnce({
      response: { status: 401 },
      config: { url: '/me' },
    });

    await expect(cliente.get('/me')).rejects.toMatchObject({ code: 'NO_AUTORIZADO' });
    expect(instancia.get).toHaveBeenCalledTimes(1);
  });

  it('vuelve a consultar después de invalidar la caché', async () => {
    const { cliente, instancia } = crearCliente();
    instancia.get
      .mockResolvedValueOnce({ data: [{ id: 'viaje-viejo' }] })
      .mockResolvedValueOnce({ data: [{ id: 'viaje-nuevo' }] });

    await expect(cliente.get('/viajes')).resolves.toEqual([{ id: 'viaje-viejo' }]);
    cliente.invalidarCache();
    await expect(cliente.get('/viajes')).resolves.toEqual([{ id: 'viaje-nuevo' }]);
    expect(instancia.get).toHaveBeenCalledTimes(2);
  });
});

describe('AxiosHttpClient (mutaciones PATCH)', () => {
  it('envía PATCH y descarta la lectura cacheada del mensaje', async () => {
    const { cliente, instancia } = crearCliente();
    instancia.get
      .mockResolvedValueOnce({ data: { contenido: 'Original' } })
      .mockResolvedValueOnce({ data: { contenido: 'Corregido' } });
    instancia.patch.mockResolvedValue({ data: { ok: true } });

    await expect(cliente.get('/conversaciones/chat/mensajes/m1'))
      .resolves.toEqual({ contenido: 'Original' });
    await expect(cliente.patch(
      '/conversaciones/chat/mensajes/m1',
      { contenido: 'Corregido' },
      { headers: { Authorization: 'Bearer token' } },
    )).resolves.toEqual({ ok: true });
    await expect(cliente.get('/conversaciones/chat/mensajes/m1'))
      .resolves.toEqual({ contenido: 'Corregido' });

    expect(instancia.patch).toHaveBeenCalledWith(
      '/conversaciones/chat/mensajes/m1',
      { contenido: 'Corregido' },
      { headers: { Authorization: 'Bearer token' }, signal: undefined },
    );
    expect(instancia.get).toHaveBeenCalledTimes(2);
  });
});

describe('AxiosHttpClient (traducción segura de errores)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (axios.isAxiosError as unknown as jest.Mock).mockReturnValue(true);
  });

  function traducir(estado: number, detail = 'detalle técnico interno', url = '/recurso'): AppError {
    const { cliente } = crearCliente();
    const accesoInterno = cliente as unknown as {
      traducirError: (error: unknown) => AppError;
    };
    return accesoInterno.traducirError({
      response: { status: estado, data: { detail } },
      config: { url },
    });
  }

  it.each([
    [401, 'NO_AUTORIZADO'],
    [403, 'PERMISO_DENEGADO'],
    [404, 'NO_ENCONTRADO'],
    [409, 'CONFLICTO'],
    [429, 'LIMITE'],
    [503, 'SERVIDOR'],
  ] as const)('traduce HTTP %s a un código de aplicación estable', (estado, codigo) => {
    const error = traducir(estado);
    expect(error.code).toBe(codigo);
    expect(error.message).not.toContain('detalle técnico interno');
  });

  it('muestra el motivo seguro de Google Routes cuando el servidor devuelve 503', () => {
    const detalle = 'Falta GOOGLE_ROUTES_API_KEY en la configuración del backend. Configurá una clave con Routes API habilitada.';
    const error = traducir(503, detalle, '/viajes/rutas/alternativas');

    expect(error.code).toBe('SERVIDOR');
    expect(error.message).toBe(detalle);
  });

  it('sigue ocultando detalles del servidor en otros endpoints', () => {
    const error = traducir(503, 'dato interno', '/recurso');

    expect(error.code).toBe('SERVIDOR');
    expect(error.message).not.toContain('dato interno');
  });

  it.each([
    ['/auth/login', 'El correo o la contraseña no son correctos.'],
    ['/auth/google', 'No pudimos validar tu identidad con Google.'],
    ['/auth/apple', 'No pudimos validar tu identidad con Apple.'],
    ['/auth/register/confirmar', 'El código de verificación no es válido o venció.'],
    ['/auth/password/reset', 'El enlace de recuperación venció o ya fue utilizado.'],
  ])('no muestra sesión vencida cuando el 401 viene de %s', (ruta, mensaje) => {
    const error = traducir(401, 'detalle privado', ruta);

    expect(error.code).toBe('VALIDACION');
    expect(error.message).toContain(mensaje);
    expect(error.message).not.toContain('sesión venció');
    expect(error.message).not.toContain('detalle privado');
  });

  it('mantiene sesión vencida para los endpoints que requieren una sesión', () => {
    const error = traducir(401, 'detalle privado', '/auth/refresh');

    expect(error.code).toBe('NO_AUTORIZADO');
    expect(error.message).toBe('Tu sesión venció. Iniciá sesión de nuevo.');
  });

  it('identifica una cancelación HTTP como cancelación y no como error de red', () => {
    const { cliente } = crearCliente();
    const accesoInterno = cliente as unknown as {
      traducirError: (error: unknown) => AppError;
    };

    const error = accesoInterno.traducirError({ code: 'ERR_CANCELED', message: 'canceled' });

    expect(error.code).toBe('CANCELADO');
    expect(error.code).not.toBe('RED');
  });

  it('explica el máximo diario al alcanzar el límite de alertas de viaje', () => {
    const error = traducir(429, 'detalle interno', '/solicitudes-viaje');
    expect(error.code).toBe('LIMITE');
    expect(error.message).toContain('máximo de 3 alertas por día');
    expect(error.message).toContain('mañana');
  });

  it('no expone mensajes internos del backend en errores de validación', () => {
    const error = traducir(422, 'SQL constraint failed');
    expect(error.code).toBe('VALIDACION');
    expect(error.message).not.toContain('SQL');
  });
});
