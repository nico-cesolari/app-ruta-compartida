// Archivo: mobile/src/modules/perfil/application/ActualizarPerfil.ts
import type { CambiosPerfil, User } from '../../identidad';
import type { ProfileRepository } from '../domain/ProfileRepository';

export class UpdateProfileUseCase {
  constructor(private readonly repo: ProfileRepository) {}

  ejecutar(cambios: CambiosPerfil): Promise<User> {
    return this.repo.actualizarPerfil(cambios);
  }
}
