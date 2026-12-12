// Archivo: mobile/src/modules/perfil/data/__tests__/ProfileRepositoryImpl.test.ts
import type { AuthorizedApi } from '../../../../data/datasources/AuthorizedApi';
import { ProfileRepositoryImpl } from '../ProfileRepositoryImpl';

describe('ProfileRepositoryImpl', () => {
  it('envía null cuando se elimina la fecha de nacimiento', async () => {
    const respuesta = {
      google_id: 'usuario-1',
      email: 'persona@example.com',
      nombre: 'Persona',
      fecha_nacimiento: null,
    };
    const api = {
      put: jest.fn().mockResolvedValue(respuesta),
    } as unknown as AuthorizedApi;
    const repositorio = new ProfileRepositoryImpl(api);

    const perfil = await repositorio.actualizarPerfil({ fechaNacimiento: null });

    expect(api.put).toHaveBeenCalledWith('/me', { fecha_nacimiento: null });
    expect(perfil.fechaNacimiento).toBeUndefined();
  });

  it('no envía la fecha cuando el cambio no incluye ese campo', async () => {
    const respuesta = {
      google_id: 'usuario-1',
      email: 'persona@example.com',
      nombre: 'Persona',
    };
    const api = {
      put: jest.fn().mockResolvedValue(respuesta),
    } as unknown as AuthorizedApi;
    const repositorio = new ProfileRepositoryImpl(api);

    await repositorio.actualizarPerfil({ telefono: '353 555 1234' });

    expect(api.put).toHaveBeenCalledWith('/me', { telefono: '353 555 1234' });
  });
});
