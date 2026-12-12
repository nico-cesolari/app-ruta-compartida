// Archivo: mobile/src/modules/perfil/data/ProfileRepositoryImpl.ts
import type { CambiosPerfil, User } from '../../identidad';
import type { ProfileRepository } from '../domain/ProfileRepository';
import type { AuthorizedApi } from '../../../data/datasources/AuthorizedApi';

interface PerfilDto {
  google_id: string;
  email: string;
  nombre: string;
  nombre_confirmado?: boolean | number;
  foto?: string | null;
  telefono?: string | null;
  ciudad?: string | null;
  bio?: string | null;
  fecha_nacimiento?: string | null;
}

/** El adaptador conoce el DTO de /me y lo traduce a la entidad pública de Identidad. */
function mapearPerfil(dto: PerfilDto): User {
  return {
    googleId: dto.google_id,
    email: dto.email,
    nombre: dto.nombre,
    nombreConfirmado: Boolean(dto.nombre_confirmado),
    foto: dto.foto ?? undefined,
    telefono: dto.telefono ?? undefined,
    ciudad: dto.ciudad ?? undefined,
    bio: dto.bio ?? undefined,
    fechaNacimiento: dto.fecha_nacimiento ?? undefined,
  };
}

export class ProfileRepositoryImpl implements ProfileRepository {
  constructor(private readonly api: AuthorizedApi) {}

  async actualizarPerfil(cambios: CambiosPerfil): Promise<User> {
    const { fechaNacimiento, ...campos } = cambios;
    const dto = {
      ...campos,
      ...(fechaNacimiento !== undefined ? { fecha_nacimiento: fechaNacimiento } : {}),
    };
    return mapearPerfil(await this.api.put<PerfilDto>('/me', dto));
  }
}
