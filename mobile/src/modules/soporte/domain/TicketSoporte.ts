// Archivo: mobile/src/modules/soporte/domain/TicketSoporte.ts
/** Datos de negocio necesarios para registrar una solicitud de soporte. */
export type TipoTicketSoporte =
  | 'mejora'
  | 'reclamo'
  | 'problema'
  | 'pago'
  | 'cuenta'
  | 'seguridad'
  | 'viaje'
  | 'otro';

export interface NuevoTicketSoporte {
  nombre: string;
  email: string;
  tipo: TipoTicketSoporte;
  asunto: string;
  descripcion: string;
  origen: 'web' | 'mobile';
}

export interface TicketSoporteRegistrado {
  id?: string;
}

export interface TicketSoporteRepository {
  registrar(ticket: NuevoTicketSoporte): Promise<TicketSoporteRegistrado>;
}
