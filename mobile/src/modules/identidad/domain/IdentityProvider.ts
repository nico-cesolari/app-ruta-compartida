// Archivo: mobile/src/modules/identidad/domain/IdentityProvider.ts
export interface IdentityProvider {
  configurar(): void;
  iniciarSesion(): Promise<string>;
  cerrarSesion(): Promise<void>;
}
