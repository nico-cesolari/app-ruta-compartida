// Archivo: mobile/src/modules/perfil/index.ts
export type { ProfileRepository } from './domain/ProfileRepository';
export { UpdateProfileUseCase } from './application/ActualizarPerfil';

/** Adaptador HTTP del módulo para la raíz de composición. */
export { ProfileRepositoryImpl } from './data/ProfileRepositoryImpl';
