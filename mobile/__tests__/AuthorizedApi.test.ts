// Archivo: mobile/__tests__/AuthorizedApi.test.ts
import { AuthorizedApi } from '../src/data/datasources/AuthorizedApi';
import type { HttpClient } from '../src/core/http/HttpClient';
import type { KeyValueStorage } from '../src/core/storage/KeyValueStorage';
import { AppError } from '../src/core/errors/AppError';

function crearDependencias() {
  const http = {
    get: jest.fn().mockResolvedValue({ viajes: [] }),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
    invalidarCache: jest.fn(),
  } as unknown as HttpClient;
  const storage: KeyValueStorage = {
    get: jest.fn().mockResolvedValue('token-prueba'),
    set: jest.fn().mockResolvedValue(undefined),
    remove: jest.fn().mockResolvedValue(undefined),
  };
  return { http, storage, api: new AuthorizedApi(http, storage, 'access_token') };
}

describe('AuthorizedApi: recursos públicos', () => {
  it('consulta un recurso público sin leer ni exigir el token local', async () => {
    const { http, storage, api } = crearDependencias();

    await expect(api.getPublic('/viajes/compartidos?ids=viaje-1'))
      .resolves.toEqual({ viajes: [] });

    expect(http.get).toHaveBeenCalledWith('/viajes/compartidos?ids=viaje-1', {
      headers: { Accept: 'application/json' },
    });
    expect(storage.get).not.toHaveBeenCalled();
  });
});

describe('AuthorizedApi: token ausente', () => {
  it('solicita iniciar sesión sin afirmar que la sesión venció', async () => {
    const { http, storage, api } = crearDependencias();
    (storage.get as jest.Mock).mockResolvedValueOnce(null);

    await expect(api.get('/viajes')).rejects.toMatchObject({
      code: 'NO_AUTORIZADO',
      message: 'Iniciá sesión para continuar.',
    });

    expect(http.get).not.toHaveBeenCalled();
  });
});

describe('AuthorizedApi: consultas cancelables', () => {
  it('propaga señal y credenciales al cliente HTTP', async () => {
    const { http, api } = crearDependencias();
    const controlador = new AbortController();

    await expect(api.get('/viajes', { signal: controlador.signal })).resolves.toEqual({ viajes: [] });

    expect(http.get).toHaveBeenCalledWith('/viajes', {
      signal: controlador.signal,
      headers: { Authorization: 'Bearer token-prueba' },
    });
  });

  it('no inicia la petición HTTP si la pantalla se cierra mientras se recupera el token', async () => {
    const { http, storage, api } = crearDependencias();
    let resolverToken!: (token: string | null) => void;
    (storage.get as jest.Mock).mockImplementationOnce(
      () => new Promise<string | null>(resolve => { resolverToken = resolve; }),
    );
    const controlador = new AbortController();

    const consulta = api.get('/viajes', { signal: controlador.signal });
    controlador.abort();
    resolverToken('token-prueba');

    await expect(consulta).rejects.toMatchObject({
      code: 'CANCELADO',
    });
    expect(http.get).not.toHaveBeenCalled();
  });

  it('rechaza con un error tipado cuando la señal ya está cancelada', async () => {
    const { http, api } = crearDependencias();
    const controlador = new AbortController();
    controlador.abort();

    await expect(api.get('/viajes', { signal: controlador.signal }))
      .rejects.toBeInstanceOf(AppError);
    await expect(api.get('/viajes', { signal: controlador.signal }))
      .rejects.toMatchObject({ code: 'CANCELADO' });
    expect(http.get).not.toHaveBeenCalled();
  });
});
