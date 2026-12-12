// Archivo: mobile/src/presentation/components/asientos/TiposAsientos.ts
/**
 * Responsabilidad: contratos y constantes del dominio de asientos.
 */
export interface LayoutAsiento {
  id: string;
  etiqueta: string;
  rol: 'conductor' | 'pasajero';
  x: number;
  y: number;
  width: number;
  height: number;
}

export type TipoVehiculoAsientos = 'auto' | 'utilitario' | 'transporte' | 'camion';
export type ModoGestionAsientos = 'no-disponible' | 'ocupado';

export interface GeometriaPlanoVehiculo {
  altoPlano: number;
  cabinaSuperior: number;
  cabinaInferior: number;
  cabinaIzquierda: number;
  cabinaDerecha: number;
  escalaVertical: number;
  asientos: LayoutAsiento[];
}

export const ANCHO_PLANO_REFERENCIA_X = 206;
export const CENTRO_BARRA_DIVISORIA_X = 103;
export const ANCHO_BARRA_DIVISORIA = 16;

export const CENTRO_VOLANTE_X = 26.5;

export const ALTO_PLANO_REFERENCIA = 406;
export const CABINA_INFERIOR_REFERENCIA = 352;
export const MARGEN_CABINA_ASIENTO = 8;
export const LARGO_TRASERO_REFERENCIA = 54;
export const FACTOR_ALTURA_VISUAL_ASIENTO = 1.06;
