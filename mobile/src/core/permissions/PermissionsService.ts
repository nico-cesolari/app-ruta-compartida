/**
 * Archivo: mobile/src/core/permissions/PermissionsService.ts
 * Responsabilidad: Abstrae capacidad transversal «permissions service».
 * Diseño de sistemas: Port and Adapter.
 * Principio SOLID: DIP: ocultar detalles de plataforma.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
// Contrato para consultar/pedir permisos del dispositivo.
// 'pendiente' = todavía no se le preguntó al usuario.
// 'noDisponible' = el sistema no expone ese permiso (no hay nada que pedir).
export type EstadoPermiso =
  | 'concedido'
  | 'pendiente'
  | 'bloqueado'
  | 'noDisponible';

export interface PermissionsService {
  ubicacion(): Promise<EstadoPermiso>;
  pedirUbicacion(): Promise<EstadoPermiso>;
  notificaciones(): Promise<EstadoPermiso>;
  pedirNotificaciones(): Promise<EstadoPermiso>;
  galeria(): Promise<EstadoPermiso>;
  pedirGaleria(): Promise<EstadoPermiso>;
}