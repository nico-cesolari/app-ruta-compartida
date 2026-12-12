// Archivo: mobile/__tests__/ProfileUseCase.test.ts
import type { ProfileRepository } from '../src/modules/perfil';
import type { CambiosPerfil, User } from '../src/modules/identidad';
import { UpdateProfileUseCase } from '../src/modules/perfil';

describe('módulo Perfil: actualizar datos', () => {
  it('envía solo los cambios al repositorio y devuelve el perfil actualizado', async () => {
    const actualizado: User = {
      googleId: 'usuario-1',
      email: 'persona@correo.com',
      nombre: 'María López',
      ciudad: 'Villa María',
    };
    const actualizarPerfil = jest.fn().mockResolvedValue(actualizado);
    const repo = { actualizarPerfil } as unknown as ProfileRepository;
    const caso = new UpdateProfileUseCase(repo);
    const cambios: CambiosPerfil = { nombre: 'María López', ciudad: 'Villa María' };

    await expect(caso.ejecutar(cambios)).resolves.toEqual(actualizado);
    expect(actualizarPerfil).toHaveBeenCalledWith(cambios);
  });
});
