// Archivo: mobile/src/modules/identidad/data/__tests__/AuthRepositoryImpl.test.ts
import { AppError } from '../../../../core/errors/AppError';
import { AuthRepositoryImpl } from '../AuthRepositoryImpl';
import type { AuthRemoteDataSource } from '../AuthRemoteDataSource';
import type { KeyValueStorage } from '../../../../core/storage/KeyValueStorage';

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

const usuario = {
  googleId: 'usuario-1',
  email: 'ana@example.com',
  nombre: 'Ana',
};

describe('AuthRepositoryImpl', () => {
  const claveAccess = 'token_sesion';
  const claveRefresh = 'refresh_token_sesion';

  it('restaura una sesión renovando el refresh cuando venció el access', async () => {
    const storage = new StorageFalso();
    await storage.set(claveAccess, 'access-vencido');
    await storage.set(claveRefresh, 'refresh-vigente');
    const remoto = {
      obtenerUsuarioActual: jest.fn().mockRejectedValue(
        new AppError('Venció', 'NO_AUTORIZADO'),
      ),
      refrescarSesion: jest.fn().mockResolvedValue({
        token: 'access-nuevo',
        refreshToken: 'refresh-nuevo',
        usuario,
      }),
    } as unknown as AuthRemoteDataSource;
    const repositorio = new AuthRepositoryImpl(
      remoto, storage, claveAccess, claveRefresh,
    );

    const sesion = await repositorio.restaurarSesion();

    expect(sesion).toEqual({
      token: 'access-nuevo',
      refreshToken: 'refresh-nuevo',
      usuario,
    });
    expect(remoto.refrescarSesion).toHaveBeenCalledWith('refresh-vigente');
    await expect(storage.get(claveAccess)).resolves.toBe('access-nuevo');
    await expect(storage.get(claveRefresh)).resolves.toBe('refresh-nuevo');
  });

  it('no borra una sesión cuando la restauración falla por red', async () => {
    const storage = new StorageFalso();
    await storage.set(claveAccess, 'access-vigente');
    await storage.set(claveRefresh, 'refresh-vigente');
    const remoto = {
      obtenerUsuarioActual: jest.fn().mockRejectedValue(
        new AppError('Sin conexión', 'RED'),
      ),
    } as unknown as AuthRemoteDataSource;
    const repositorio = new AuthRepositoryImpl(
      remoto, storage, claveAccess, claveRefresh,
    );

    await expect(repositorio.restaurarSesion()).rejects.toMatchObject({ code: 'RED' });
    await expect(storage.get(claveAccess)).resolves.toBe('access-vigente');
    await expect(storage.get(claveRefresh)).resolves.toBe('refresh-vigente');
  });

  it('intenta limpiar ambos secretos aunque la lectura de Keychain falle', async () => {
    const storage = {
      get: jest.fn().mockRejectedValue(new Error('Keychain no disponible')),
      set: jest.fn(),
      remove: jest.fn().mockResolvedValue(undefined),
    } as unknown as KeyValueStorage;
    const remoto = {
      cerrarSesion: jest.fn(),
    } as unknown as AuthRemoteDataSource;
    const repositorio = new AuthRepositoryImpl(
      remoto, storage, claveAccess, claveRefresh,
    );

    await expect(repositorio.cerrarSesion()).resolves.toBeUndefined();

    expect(storage.remove).toHaveBeenCalledTimes(2);
    expect(storage.remove).toHaveBeenCalledWith(claveAccess);
    expect(storage.remove).toHaveBeenCalledWith(claveRefresh);
    expect(remoto.cerrarSesion).not.toHaveBeenCalled();
  });

  it('cierra sesión limpiando ambos secretos aunque el servidor no responda', async () => {
    const storage = new StorageFalso();
    await storage.set(claveAccess, 'access');
    await storage.set(claveRefresh, 'refresh');
    const remoto = {
      cerrarSesion: jest.fn().mockRejectedValue(new Error('Sin conexión')),
    } as unknown as AuthRemoteDataSource;
    const repositorio = new AuthRepositoryImpl(
      remoto, storage, claveAccess, claveRefresh,
    );

    await repositorio.cerrarSesion();

    expect(remoto.cerrarSesion).toHaveBeenCalledWith('access', 'refresh');
    await expect(storage.get(claveAccess)).resolves.toBeNull();
    await expect(storage.get(claveRefresh)).resolves.toBeNull();
  });
});
