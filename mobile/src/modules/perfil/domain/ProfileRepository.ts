// Archivo: mobile/src/modules/perfil/domain/ProfileRepository.ts
import type { CambiosPerfil, User } from '../../identidad';

export interface ProfileRepository {
  actualizarPerfil(cambios: CambiosPerfil): Promise<User>;
}
