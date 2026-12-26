// Archivo: mobile/src/presentation/utils/FormularioVehiculo.ts
/** Detecta cambios reales en el borrador del formulario de vehículos. */

export interface BorradorVehiculo {
  marca: string;
  modelo: string;
  version: string;
  identificacionLegada: string | null;
  tipoVehiculo: string;
  asientosPasajeros?: string;
  anio: string;
  patente: string;
  color: string;
  fotoActual: string | null;
  fotoNueva: string | null;
}

export function hayCambiosFormularioVehiculo(
  inicial: BorradorVehiculo,
  actual: BorradorVehiculo,
): boolean {
  return (
    inicial.marca.trim() !== actual.marca.trim()
    || inicial.modelo.trim() !== actual.modelo.trim()
    || inicial.version.trim() !== actual.version.trim()
    || inicial.identificacionLegada !== actual.identificacionLegada
    || inicial.tipoVehiculo !== actual.tipoVehiculo
    || (inicial.asientosPasajeros ?? '') !== (actual.asientosPasajeros ?? '')
    || inicial.anio.trim() !== actual.anio.trim()
    || inicial.patente.replace(/[^A-Z0-9]/gi, '').toUpperCase()
      !== actual.patente.replace(/[^A-Z0-9]/gi, '').toUpperCase()
    || inicial.color.trim() !== actual.color.trim()
    || inicial.fotoActual !== actual.fotoActual
    || inicial.fotoNueva !== actual.fotoNueva
  );
}
