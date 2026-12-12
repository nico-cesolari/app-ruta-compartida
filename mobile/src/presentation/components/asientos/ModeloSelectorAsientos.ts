// Archivo: mobile/src/presentation/components/asientos/ModeloSelectorAsientos.ts
/**
 * API pública compatible para el modelo de asientos.
 * Cada regla vive en su archivo de dominio específico.
 */
export {
  detectarTipoVehiculo,
  normalizarLayoutVisualVehiculo,
  calcularAspectoVehiculo,
  crearLayoutAsientosPorVehiculo,
  LAYOUT_ASIENTOS_POR_DEFECTO,
  numerarAsientos,
  esLayoutAsientosValido,
} from './LayoutAsientos';
export { calcularGeometriaPlanoVehiculo } from './GeometriaPlanoVehiculo';
export {
  alternarAsientoSeleccionado,
  calcularTotalAsientos,
  validarSeleccionAsientos,
} from './SeleccionAsientos';
export type {
  LayoutAsiento,
  TipoVehiculoAsientos,
  ModoGestionAsientos,
  GeometriaPlanoVehiculo,
} from './TiposAsientos';
export {
  ALTO_PLANO_REFERENCIA,
  CABINA_INFERIOR_REFERENCIA,
  FACTOR_ALTURA_VISUAL_ASIENTO,
  LARGO_TRASERO_REFERENCIA,
  MARGEN_CABINA_ASIENTO,
} from './TiposAsientos';
