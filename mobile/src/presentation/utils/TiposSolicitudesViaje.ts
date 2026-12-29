// Archivo: mobile/src/presentation/utils/TiposSolicitudesViaje.ts
import type { AlertaAgrupable } from './SolicitudesViaje.utils';
export type EstadoAlerta = 'activa' | 'cancelada' | 'vencida' | 'cerrada';
export type AlertaRuta = Omit<
  AlertaAgrupable,
  'origen' | 'destino' | 'fecha_salida' | 'hora_salida'
> & {
  origen: string;
  destino: string;
  fecha_salida: string;
  hora_salida?: string | null;
  estado: EstadoAlerta | string;
  codigo_compartir?: string | null;
};
