// Archivo: mobile/src/modules/identidad/domain/Session.ts
import type { User } from './User';

export interface Session {
  token: string;
  refreshToken?: string;
  usuario: User;
}
