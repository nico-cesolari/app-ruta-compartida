// Archivo: mobile/src/presentation/components/adjuntos/TiposAdjuntosChat.ts
import type { ComponentProps } from 'react';
import type { Icono } from '../Icono';

export type AccionAdjuntoChat =
  | 'camara'
  | 'fotos'
  | 'archivo'
  | 'ubicacion'
  | 'ubicacionViva';

export interface OpcionAdjuntoChat {
  titulo: string;
  icono: ComponentProps<typeof Icono>['nombre'];
  accion: AccionAdjuntoChat;
}
