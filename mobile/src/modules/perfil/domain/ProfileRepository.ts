import type { CambiosPerfil, User } from '../../identidad';

export interface ProfileRepository {
  actualizarPerfil(cambios: CambiosPerfil): Promise<User>;
}
