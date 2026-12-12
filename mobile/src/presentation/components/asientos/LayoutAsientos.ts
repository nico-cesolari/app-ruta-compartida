// Archivo: mobile/src/presentation/components/asientos/LayoutAsientos.ts
/**
 * Responsabilidad: genera distribuciones uniformes de plazas según la capacidad.
 * El camión contempla una cabina de hasta tres asientos delanteros contando al conductor.
 */
import {
  ANCHO_BARRA_DIVISORIA,
  ANCHO_PLANO_REFERENCIA_X,
  CENTRO_BARRA_DIVISORIA_X,
  CENTRO_VOLANTE_X,
  ALTO_PLANO_REFERENCIA,
  CABINA_INFERIOR_REFERENCIA,
  FACTOR_ALTURA_VISUAL_ASIENTO,
  LARGO_TRASERO_REFERENCIA,
  MARGEN_CABINA_ASIENTO,
} from './TiposAsientos';
import type { LayoutAsiento, TipoVehiculoAsientos } from './TiposAsientos';

function normalizarLayoutParaPlanoDinamico(layout: LayoutAsiento[]): LayoutAsiento[] {
  if (!layout.length) return layout;
  const maximoVisualInferior = Math.max(...layout.map(asiento =>
    (asiento.y + asiento.height * FACTOR_ALTURA_VISUAL_ASIENTO) * ALTO_PLANO_REFERENCIA / 100,
  ));
  const cabinaInferior = Math.max(CABINA_INFERIOR_REFERENCIA, maximoVisualInferior + MARGEN_CABINA_ASIENTO);
  const altoPlano = Math.max(ALTO_PLANO_REFERENCIA, cabinaInferior + LARGO_TRASERO_REFERENCIA);
  const escalaVertical = ALTO_PLANO_REFERENCIA / altoPlano;
  return layout.map(asiento => ({
    ...asiento,
    y: asiento.y * escalaVertical,
    height: asiento.height * escalaVertical,
  }));
}

/** Infere la categoría únicamente para etiquetas y reglas de capacidad. */
export function detectarTipoVehiculo(modelo?: string | null): TipoVehiculoAsientos {
  const normalizado = (modelo ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('es-AR');
  if (['colectivo', 'microbus', 'minibus', 'omnibus', 'bus', 'transporte', 'escolar']
    .some(termino => normalizado.includes(termino))) return 'transporte';
  if (/(^|[^a-z0-9])(camion|truck|lorry|tractocamion)(?=$|[^a-z0-9])/.test(normalizado)) return 'camion';
  if (['trafic', 'traffic', 'sprinter', 'master', 'ducato', 'combi', 'furgon',
    'utilitario', 'van', 'transit', 'transporter', 'jumper', 'boxer', 'kangoo',
    'partner', 'berlingo', 'fiorino', 'doblo', 'daily', 'jumpy', 'expert', 'scudo',
    'camioneta', 'pickup', 'pick-up', 'pick up', 'suv', 'hilux', 'ranger', 'amarok',
    'frontier', 's10', 'oroch', 'ecosport', 'duster', 'spin', 'zafira',
    'suran', 'monovolumen', 'minivan', 'mpv']
    .some(termino => normalizado.includes(termino))) return 'utilitario';
  return 'auto';
}

/**
 * Reparte los asientos traseros de forma equilibrada.
 * Evita dejar una fila final con una sola butaca cuando puede dividirse en pares.
 */
function calcularDistribucionFilasTraseras(cantidad: number): number[] {
  if (cantidad <= 0) return [];
  const filas = Math.ceil(cantidad / 3);
  const base = Math.floor(cantidad / filas);
  const sobrantes = cantidad % filas;
  const distribucion = Array.from({ length: filas }, () => base);

  if (sobrantes === 1) {
    distribucion[Math.floor(filas / 2)] += 1;
  } else if (sobrantes === 2 && filas >= 3) {
    distribucion[0] += 1;
    distribucion[filas - 1] += 1;
  } else {
    for (let indice = 0; indice < sobrantes; indice += 1) {
      distribucion[indice] += 1;
    }
  }

  return distribucion;
}

/**
 * Ubica un único acompañante con el mismo espacio libre respecto de la barra
 * que el que tiene el conductor. La cabina de tres plazas usa posiciones propias
 * y compactas, sin aplicar este desplazamiento.
 */
function calcularXUnicoAcompanante(anchoAsiento: number): number {
  const bordeBarraIzquierdo = CENTRO_BARRA_DIVISORIA_X - ANCHO_BARRA_DIVISORIA / 2;
  const bordeBarraDerecho = CENTRO_BARRA_DIVISORIA_X + ANCHO_BARRA_DIVISORIA / 2;
  const bordeDerechoConductor = (CENTRO_VOLANTE_X + anchoAsiento / 2)
    * ANCHO_PLANO_REFERENCIA_X / 100;
  const separacionConductorBarra = bordeBarraIzquierdo - bordeDerechoConductor;
  return (bordeBarraDerecho + separacionConductorBarra)
    * 100 / ANCHO_PLANO_REFERENCIA_X;
}

/** Una única proporción: más filas alargan el plano, nunca comprimen las butacas. */
export function calcularAspectoVehiculo(
  _tipo: TipoVehiculoAsientos,
  cantidadFilasTraseras: number,
  altoPlanoDinamico?: number,
): number {
  const altoEstimado = altoPlanoDinamico && Number.isFinite(altoPlanoDinamico)
    ? Math.max(ALTO_PLANO_REFERENCIA, altoPlanoDinamico)
    : cantidadFilasTraseras <= 0
      ? ALTO_PLANO_REFERENCIA
      : ALTO_PLANO_REFERENCIA + 28 + Math.max(0, Math.floor(cantidadFilasTraseras) - 1) * 82;
  return 0.84 * ALTO_PLANO_REFERENCIA / altoEstimado;
}

/** Mantiene una geometría común; el camión agrega la segunda plaza de acompañante en la fila delantera. */
export function crearLayoutAsientosPorVehiculo(cantidadAsientos = 4, modelo?: string | null): LayoutAsiento[] {
  const solicitada = Number.isFinite(Number(cantidadAsientos))
    ? Math.max(1, Math.min(60, Math.floor(Number(cantidadAsientos))))
    : 4;
  const tipo = detectarTipoVehiculo(modelo);
  const ancho = 26;
  const alto = ancho * 0.9 * 0.56;
  const yDelantero = 46.5;
  // La función devuelve el borde izquierdo: no se resta otra vez la mitad del asiento.
  const xAcompananteUnico = calcularXUnicoAcompanante(ancho);

  // El conductor ocupa siempre el eje del volante (26,5 % del ancho del plano).
  // En camiones con dos plazas para pasajeros, la cabina admite tres asientos delanteros.
  if (tipo === 'camion') {
    const layoutCamion: LayoutAsiento[] = [{
      id: 'driver',
      etiqueta: 'Conductor',
      rol: 'conductor',
      x: CENTRO_VOLANTE_X - ancho / 2,
      y: yDelantero,
      width: ancho,
      height: alto,
    }];
    const pasajerosDelanteros = Math.min(2, solicitada);
    if (pasajerosDelanteros === 1) {
      layoutCamion.push({
        id: 'front_right',
        etiqueta: 'Acompañante',
        rol: 'pasajero',
        x: xAcompananteUnico,
        y: yDelantero,
        width: ancho,
        height: alto,
      });
    } else if (pasajerosDelanteros === 2) {
      layoutCamion.push(
        {
          id: 'front_middle',
          etiqueta: 'Acompañante central',
          rol: 'pasajero',
          x: 51.5 - ancho / 2,
          y: yDelantero,
          width: ancho,
          height: alto,
        },
        {
          id: 'front_right',
          etiqueta: 'Acompañante derecho',
          rol: 'pasajero',
          x: 76.5 - ancho / 2,
          y: yDelantero,
          width: ancho,
          height: alto,
        },
      );
    }

    const restantesTraseros = solicitada - pasajerosDelanteros;
    const filasTraseras = Math.ceil(restantesTraseros / 3);
    const distribucionTrasera = calcularDistribucionFilasTraseras(restantesTraseros);
    const inicioTrasero = 63 + (20 - alto) / 2;
    const separacionFilas = alto + 4.5;
    for (let fila = 0; fila < filasTraseras; fila += 1) {
      const enFila = distribucionTrasera[fila];
      const posiciones = enFila === 1
        ? [{ sufijo: 'middle', etiqueta: 'central', centro: 50 }]
        : enFila === 2
          ? [{ sufijo: 'left', etiqueta: 'izquierdo', centro: 36 }, { sufijo: 'right', etiqueta: 'derecho', centro: 64 }]
          : [{ sufijo: 'left', etiqueta: 'izquierdo', centro: 24 }, { sufijo: 'middle', etiqueta: 'central', centro: 50 }, { sufijo: 'right', etiqueta: 'derecho', centro: 76 }];
      const y = inicioTrasero + fila * separacionFilas;
      const prefijo = fila === 0 ? 'rear' : `rear_${fila + 1}`;
      const etiquetaFila = fila === 0 ? 'Trasero' : `Fila ${fila + 2}`;
      posiciones.forEach(posicion => layoutCamion.push({
        id: `${prefijo}_${posicion.sufijo}`,
        etiqueta: `${etiquetaFila} ${posicion.etiqueta}`,
        rol: 'pasajero',
        x: posicion.centro - ancho / 2,
        y,
        width: ancho,
        height: alto,
      }));
    }
    return normalizarLayoutParaPlanoDinamico(layoutCamion);
  }

  const columnas = 3;
  const restantes = solicitada - 1;
  const filas = Math.ceil(Math.max(0, restantes) / columnas);
  const distribucionFilas = calcularDistribucionFilasTraseras(restantes);
  const layout: LayoutAsiento[] = [
    { id: 'driver', etiqueta: 'Conductor', rol: 'conductor', x: CENTRO_VOLANTE_X - ancho / 2, y: yDelantero, width: ancho, height: alto },
    { id: 'front_right', etiqueta: 'Acompañante', rol: 'pasajero', x: xAcompananteUnico, y: yDelantero, width: ancho, height: alto },
  ];
  if (restantes <= 0) return normalizarLayoutParaPlanoDinamico(layout);
  const inicioTrasero = 63 + (20 - alto) / 2;
  const separacionFilas = alto + 4.5;
  for (let fila = 0; fila < filas; fila += 1) {
    const enFila = distribucionFilas[fila];
    const posiciones = enFila === 1
      ? [{ sufijo: 'middle', etiqueta: 'central', centro: 50 }]
      : enFila === 2
        ? [{ sufijo: 'left', etiqueta: 'izquierdo', centro: 36 }, { sufijo: 'right', etiqueta: 'derecho', centro: 64 }]
        : [{ sufijo: 'left', etiqueta: 'izquierdo', centro: 24 }, { sufijo: 'middle', etiqueta: 'central', centro: 50 }, { sufijo: 'right', etiqueta: 'derecho', centro: 76 }];
    const y = inicioTrasero + fila * separacionFilas;
    const prefijo = fila === 0 ? 'rear' : `rear_${fila + 1}`;
    const etiquetaFila = fila === 0 ? 'Trasero' : `Fila ${fila + 2}`;
    posiciones.forEach(posicion => layout.push({
      id: `${prefijo}_${posicion.sufijo}`,
      etiqueta: `${etiquetaFila} ${posicion.etiqueta}`,
      rol: 'pasajero',
      x: posicion.centro - ancho / 2,
      y,
      width: ancho,
      height: alto,
    }));
  }
  return normalizarLayoutParaPlanoDinamico(layout);
}

export const LAYOUT_ASIENTOS_POR_DEFECTO: LayoutAsiento[] = crearLayoutAsientosPorVehiculo(4);

/** Reubica layouts guardados sin cambiar IDs ni etiquetas vinculadas a reservas. */
export function normalizarLayoutVisualVehiculo(layout?: LayoutAsiento[] | null, modelo?: string | null): LayoutAsiento[] {
  if (!esLayoutAsientosValido(layout)) return layout ?? [];
  const conductor = layout.find(asiento => asiento.rol === 'conductor');
  const pasajeros = layout.filter(asiento => asiento.rol === 'pasajero').sort((a, b) => a.y - b.y || a.x - b.x);
  const plantilla = crearLayoutAsientosPorVehiculo(pasajeros.length, modelo);
  let indice = 0;
  return plantilla.map(asientoPlantilla => {
    const original = asientoPlantilla.rol === 'conductor' ? conductor : pasajeros[indice++];
    return original
      ? { ...asientoPlantilla, id: original.id, etiqueta: original.etiqueta, rol: original.rol }
      : asientoPlantilla;
  });
}

/** Rechaza geometrías incompletas o asientos superpuestos antes de mostrarlos. */
export function esLayoutAsientosValido(layout?: LayoutAsiento[] | null): layout is LayoutAsiento[] {
  if (!Array.isArray(layout) || layout.length < 2) return false;
  const ids = new Set<string>();
  let conductores = 0;
  let pasajeros = 0;
  for (const asiento of layout) {
    if (!asiento || typeof asiento.id !== 'string' || !asiento.id.trim() || ids.has(asiento.id)) return false;
    if (asiento.rol !== 'conductor' && asiento.rol !== 'pasajero') return false;
    if (![asiento.x, asiento.y, asiento.width, asiento.height].every(Number.isFinite)) return false;
    if (asiento.x < 0 || asiento.y < 0 || asiento.width <= 0 || asiento.height <= 0
      || asiento.x + asiento.width > 100 || asiento.y + asiento.height > 100) return false;
    ids.add(asiento.id);
    if (asiento.rol === 'conductor') conductores += 1;
    else pasajeros += 1;
  }
  if (conductores !== 1 || pasajeros < 1) return false;
  for (let i = 0; i < layout.length; i += 1) {
    for (let j = i + 1; j < layout.length; j += 1) {
      const a = layout[i], b = layout[j];
      const interseccionX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
      const interseccionY = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
      if (interseccionX > 2 && interseccionY > 2) return false;
    }
  }
  return true;
}

/** Asigna números estables según las filas y la posición izquierda-derecha del plano. */
export function numerarAsientos(layout?: LayoutAsiento[] | null): Map<string, number> {
  const pasajeros = (layout?.length ? layout : LAYOUT_ASIENTOS_POR_DEFECTO)
    .filter(asiento => asiento.rol !== 'conductor').sort((a, b) => a.y - b.y || a.x - b.x);
  return new Map(pasajeros.map((asiento, indice): [string, number] => [asiento.id, indice + 1]));
}
