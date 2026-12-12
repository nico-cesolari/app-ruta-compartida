// Archivo: mobile/src/presentation/components/asientos/GeometriaPlanoVehiculo.ts
/**
 * Responsabilidad: calcula una geometría única y proporcional para cualquier vehículo.
 */
import {
  ALTO_PLANO_REFERENCIA,
  CABINA_INFERIOR_REFERENCIA,
  FACTOR_ALTURA_VISUAL_ASIENTO,
  LARGO_TRASERO_REFERENCIA,
  MARGEN_CABINA_ASIENTO,
} from './TiposAsientos';
import type { GeometriaPlanoVehiculo, LayoutAsiento, TipoVehiculoAsientos } from './TiposAsientos';

export function calcularGeometriaPlanoVehiculo(layout: LayoutAsiento[], _tipo: TipoVehiculoAsientos): GeometriaPlanoVehiculo {
  const aspectoAsiento = 0.56;
  const referencia = layout.find(asiento => asiento.rol === 'pasajero' && asiento.height > 0)
    ?? layout.find(asiento => asiento.height > 0);
  const alturaReferenciaPorcentaje = referencia ? referencia.width * 0.9 * aspectoAsiento : 16.065;
  const altoGeometriaOriginal = referencia && referencia.height > 0
    ? Math.max(ALTO_PLANO_REFERENCIA, Math.min(10000,
      ALTO_PLANO_REFERENCIA * alturaReferenciaPorcentaje / referencia.height))
    : ALTO_PLANO_REFERENCIA;
  const coordenadasBase = layout.map(asiento => ({
    asiento,
    y: asiento.y * altoGeometriaOriginal / 100,
    alto: asiento.height * altoGeometriaOriginal / 100,
  }));
  const limiteSuperior = Math.min(...coordenadasBase.map(item => item.y - item.alto * 0.175));
  const limiteInferior = Math.max(...coordenadasBase.map(item => item.y + item.alto * FACTOR_ALTURA_VISUAL_ASIENTO));
  const cabinaSuperior = Math.max(8, Math.min(134, limiteSuperior - MARGEN_CABINA_ASIENTO));
  const cabinaInferior = Math.max(CABINA_INFERIOR_REFERENCIA, limiteInferior + MARGEN_CABINA_ASIENTO);
  const limiteIzquierdo = Math.min(...layout.map(asiento => asiento.x * 206 / 100));
  const limiteDerecho = Math.max(...layout.map(asiento => (asiento.x + asiento.width) * 206 / 100));
  const cabinaIzquierda = Math.max(6, Math.min(20, limiteIzquierdo - 6));
  const cabinaDerecha = Math.min(200, Math.max(186, limiteDerecho + 6));
  const altoPlano = Math.max(ALTO_PLANO_REFERENCIA, altoGeometriaOriginal, cabinaInferior + LARGO_TRASERO_REFERENCIA);
  const escalaVertical = ALTO_PLANO_REFERENCIA / altoPlano;
  const asientos = coordenadasBase.map(({ asiento, y, alto }) => ({
    ...asiento,
    y: y / altoPlano * 100,
    height: alto / altoPlano * 100,
  }));
  return { altoPlano, cabinaSuperior, cabinaInferior, cabinaIzquierda, cabinaDerecha, escalaVertical, asientos };
}
