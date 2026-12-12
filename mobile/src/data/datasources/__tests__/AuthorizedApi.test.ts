// Archivo: mobile/src/data/datasources/__tests__/AuthorizedApi.test.ts
import { AppError } from '../../../core/errors/AppError';
import type { KeyValueStorage } from '../../../core/storage/KeyValueStorage';
import type { HttpClient, HttpRequestOptions } from '../../../core/http/HttpClient';
import { AuthorizedApi } from '../AuthorizedApi';

class StorageFalso implements KeyValueStorage {
  private readonly valores = new Map<string, string>();

  async get(clave: string): Promise<string | null> {
    return this.valores.get(clave) ?? null;
  }

  async set(clave: string, valor: string): Promise<void> {
    this.valores.set(clave, valor);
  }

  async remove(clave: string): Promise<void> {
    this.valores.delete(clave);
  }
}

describe('AuthorizedApi', () => {
  it('envía PATCH con autorización y delega la invalidación de caché al transporte', async () => {
    const storage = new StorageFalso();
    await storage.set('access', 'access-vigente');
    const patch = jest.fn().mockResolvedValue({ id: 'mensaje-1', contenido: 'Corregido' });
    const invalidarCache = jest.fn();
    const http = {
      patch,
      get: jest.fn(),
      post: jest.fn(),
      put: jest.fn(),
      delete: jest.fn(),
      invalidarCache,
    } as unknown as HttpClient;
    const api = new AuthorizedApi(http, storage, 'access', 'refresh');

    await expect(api.patch('/conversaciones/chat/mensajes/m1', {
      contenido: 'Corregido',
    })).resolves.toEqual({ id: 'mensaje-1', contenido: 'Corregido' });

    expect(patch).toHaveBeenCalledWith(
      '/conversaciones/chat/mensajes/m1',
      { contenido: 'Corregido' },
      { headers: { Authorization: 'Bearer access-vigente' } },
    );
  });


  it('comparte una sola renovación entre solicitudes concurrentes', async () => {
    const storage = new StorageFalso();
    await storage.set('access', 'access-vencido');
    await storage.set('refresh', 'refresh-vigente');
    const post = jest.fn(async (url: string) => {
      if (url === '/auth/refresh') {
        await Promise.resolve();
        return { token: 'access-nuevo', refresh_token: 'refresh-nuevo' };
      }
      return {};
    });
    const get = jest.fn(async (_url: string, options?: HttpRequestOptions) => {
      if (options?.headers?.Authorization === 'Bearer access-vencido') {
        throw new AppError('Venció', 'NO_AUTORIZADO');
      }
      return { correcto: true };
    });
    const http = {
      get,
      post,
      put: jest.fn(),
      delete: jest.fn(),
      invalidarCache: jest.fn(),
    } as unknown as HttpClient;
    const api = new AuthorizedApi(http, storage, 'access', 'refresh');

    const resultados = await Promise.all([
      api.get<{ correcto: boolean }>('/perfil'),
      api.get<{ correcto: boolean }>('/viajes'),
    ]);

    expect(resultados).toEqual([{ correcto: true }, { correcto: true }]);
    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith(
      '/auth/refresh',
      { refresh_token: 'refresh-vigente' },
    );
    expect(get).toHaveBeenCalledTimes(4);
    await expect(storage.get('access')).resolves.toBe('access-nuevo');
    await expect(storage.get('refresh')).resolves.toBe('refresh-nuevo');
  });

  it('limpia ambas credenciales cuando el refresh fue revocado', async () => {
    const storage = new StorageFalso();
    await storage.set('access', 'access-vencido');
    await storage.set('refresh', 'refresh-revocado');
    const http = {
      get: jest.fn().mockRejectedValue(
        new AppError('Venció', 'NO_AUTORIZADO'),
      ),
      post: jest.fn().mockRejectedValue(
        new AppError('Refresh inválido', 'NO_AUTORIZADO'),
      ),
      put: jest.fn(),
      delete: jest.fn(),
    } as unknown as HttpClient;
    const api = new AuthorizedApi(http, storage, 'access', 'refresh');

    await expect(api.get('/perfil')).rejects.toMatchObject({
      code: 'NO_AUTORIZADO',
    });
    await expect(storage.get('access')).resolves.toBeNull();
    await expect(storage.get('refresh')).resolves.toBeNull();
  });
});
