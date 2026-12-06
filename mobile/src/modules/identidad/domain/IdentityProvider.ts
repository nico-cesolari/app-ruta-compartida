export interface IdentityProvider {
  configurar(): void;
  iniciarSesion(): Promise<string>;
  cerrarSesion(): Promise<void>;
}
