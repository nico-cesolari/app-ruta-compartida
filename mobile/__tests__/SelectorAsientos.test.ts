/**
 * Archivo: mobile/__tests__/SelectorAsientos.test.ts
 * Responsabilidad: Verifica el comportamiento de «selector asientos.test».
 * Diseño de sistemas: Test Pyramid / Arrange-Act-Assert.
 * Principio SOLID: SRP: un escenario observable por prueba.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
import {
  alternarAsientoSeleccionado,
  calcularAspectoVehiculo,
  calcularGeometriaPlanoVehiculo,
  calcularTotalAsientos,
  crearLayoutAsientosPorVehiculo,
  detectarTipoVehiculo,
  numerarAsientos,
  normalizarLayoutVisualVehiculo,
  validarSeleccionAsientos,
} from '../src/presentation/components/SelectorAsientos';

describe('Selector de asientos', () => {
  it('muestra números en orden de fila y posición, nunca letras', () => {
    const numeros = numerarAsientos();
    expect(numeros.get('front_right')).toBe(1);
    expect(numeros.get('rear_left')).toBe(2);
    expect(numeros.get('rear_middle')).toBe(3);
    expect(numeros.get('rear_right')).toBe(4);
    expect(numeros.has('driver')).toBe(false);
  });

  it('genera exactamente las plazas de pasajeros que publicó el conductor', () => {
    for (const cantidad of [1, 2, 3, 4, 5, 8, 12]) {
      const layout = crearLayoutAsientosPorVehiculo(cantidad, 'Toyota Corolla');
      expect(layout.filter(asiento => asiento.rol !== 'conductor')).toHaveLength(cantidad);
      expect(layout.filter(asiento => asiento.rol === 'conductor')).toHaveLength(1);
    }
  });

  it('mantiene la geometría común y respeta la cabina del camión', () => {
    const auto = crearLayoutAsientosPorVehiculo(8, 'Toyota Corolla');
    const trafic = crearLayoutAsientosPorVehiculo(8, 'Renault Trafic');
    const transporte = crearLayoutAsientosPorVehiculo(8, 'Transporte escolar');
    const camion = crearLayoutAsientosPorVehiculo(2, 'Camión Iveco');
    const coordenadas = (layout: ReturnType<typeof crearLayoutAsientosPorVehiculo>) =>
      layout.map(({ id, rol, x, y, width, height }) => ({ id, rol, x, y, width, height }));
    expect(detectarTipoVehiculo('Toyota Corolla')).toBe('auto');
    expect(detectarTipoVehiculo('Renault Trafic')).toBe('utilitario');
    expect(detectarTipoVehiculo('Chevrolet Spin')).toBe('utilitario');
    expect(detectarTipoVehiculo('Transporte escolar')).toBe('transporte');
    expect(coordenadas(trafic)).toEqual(coordenadas(auto));
    expect(coordenadas(transporte)).toEqual(coordenadas(auto));
    expect(camion.filter(asiento => asiento.rol !== 'conductor').map(asiento => asiento.id))
      .toEqual(['front_middle', 'front_right']);
    expect(camion.filter(asiento => asiento.rol !== 'conductor'))
      .toHaveLength(2);
    expect(trafic.filter(asiento => asiento.rol !== 'conductor')).toHaveLength(8);
    expect(transporte.filter(asiento => asiento.rol !== 'conductor')).toHaveLength(8);
  });

  it('distribuye cinco lugares para pasajeros en dos filas parejas y cercanas', () => {
    const layout = crearLayoutAsientosPorVehiculo(5, 'Toyota Corolla');
    const filas = [...new Set(layout.filter(asiento => asiento.id.startsWith('rear')).map(asiento => asiento.y))]
      .sort((a, b) => a - b);
    expect(filas).toHaveLength(2);

    const cantidades = filas.map(y => layout.filter(asiento => asiento.id.startsWith('rear') && asiento.y === y).length);
    expect(cantidades).toEqual([2, 2]);

    filas.forEach(y => {
      const asientos = layout.filter(asiento => asiento.id.startsWith('rear') && asiento.y === y)
        .sort((a, b) => a.x - b.x);
      expect(asientos.map(asiento => asiento.x + asiento.width / 2)).toEqual([36, 64]);
      expect(asientos[1].x - (asientos[0].x + asientos[0].width)).toBe(2);
    });
  });

  it('mantiene los asientos delanteros debajo del parabrisas y el volante fuera del cojín', () => {
    const layout = crearLayoutAsientosPorVehiculo(4, 'Toyota Corolla');
    const conductor = layout.find(asiento => asiento.id === 'driver');
    const acompañante = layout.find(asiento => asiento.id === 'front_right');

    expect(conductor).toBeDefined();
    expect(acompañante).toBeDefined();
    expect(conductor?.y).toBe(acompañante?.y);
    expect(conductor?.y).toBeGreaterThan(0);
    expect(conductor?.y).toBeLessThan(60);
    expect(conductor?.width).toBe(26);
    expect(acompañante?.width).toBe(26);
    expect((conductor?.y ?? 0) + (conductor?.height ?? 100)).toBeLessThan(60);
    expect((acompañante?.y ?? 0) + (acompañante?.height ?? 100)).toBeLessThan(60);
  });

  it('alinea las filas traseras en una grilla cuadrada dentro de la cabina', () => {
    for (const [cantidad, modelo] of [
      [4, 'Toyota Corolla'],
      [5, 'Toyota Corolla'],
      [8, 'Toyota Corolla'],
      [10, 'Transporte escolar'],
      [12, 'Renault Trafic'],
    ] as const) {
      const layout = crearLayoutAsientosPorVehiculo(cantidad, modelo);
      const columnas = 3;
      const filas = Math.ceil((cantidad - 1) / columnas);
      const delanteros = layout.filter(asiento => asiento.id === 'driver' || asiento.id === 'front_right');
      const limiteFilaDelantera = Math.max(...delanteros.map(asiento => asiento.y + asiento.height));
      const traseros = layout.filter(asiento => asiento.id.startsWith('rear'));

      expect(traseros).toHaveLength(cantidad - 1);
      const aspecto = traseros[0].height / (traseros[0].width * 0.9);
      expect(aspecto).toBeGreaterThan(0);
      traseros.forEach(asiento => {
        expect(asiento.width).toBeGreaterThan(0);
        expect(asiento.width).toBe(26);
        expect(asiento.x).toBeGreaterThanOrEqual(0);
        expect(asiento.x + asiento.width).toBeLessThanOrEqual(100);
        expect(asiento.y).toBeGreaterThanOrEqual(limiteFilaDelantera);
        // La cabina puede alargarse para capacidades altas; se valida el borde visual normalizado.
        expect(asiento.y + asiento.height * 1.175).toBeLessThan(100);
        expect(asiento.height).toBeCloseTo(asiento.width * 0.9 * aspecto, 3);
      });
      const filasUnicas = [...new Set(traseros.map(asiento => Number(asiento.y.toFixed(3))))].sort((a, b) => a - b);
      expect(filasUnicas).toHaveLength(filas);
      for (let indice = 1; indice < filasUnicas.length; indice += 1) {
        expect(filasUnicas[indice]).toBeGreaterThan(filasUnicas[indice - 1]);
      }
    }
  });

  it('selecciona y deselecciona un asiento al tocarlo dos veces', () => {
    const uno = alternarAsientoSeleccionado([], 'front_right', 3);
    expect(uno).toEqual(['front_right']);
    expect(alternarAsientoSeleccionado(uno, 'front_right', 3)).toEqual([]);
  });

  it('no permite seleccionar lugares ocupados ni superar el máximo', () => {
    const ocupados = new Set(['rear_right']);
    const seleccionados = ['front_right', 'rear_left'];
    expect(alternarAsientoSeleccionado(seleccionados, 'rear_middle', 2)).toEqual(seleccionados);
    expect(alternarAsientoSeleccionado(seleccionados, 'rear_right', 3, ocupados)).toEqual(seleccionados);
  });

  it('calcula el total con la cantidad de asientos y el precio unitario', () => {
    expect(calcularTotalAsientos(3, 3000)).toBe(9000);
    expect(calcularTotalAsientos(0, 3000)).toBe(0);
  });

  it('valida el envío vacío y acepta una selección válida', () => {
    expect(validarSeleccionAsientos([], 3)).toBe('Elegí al menos un asiento.');
    expect(validarSeleccionAsientos(['front_right'], 3)).toBeNull();
  });

  it('rechaza selecciones por encima del límite', () => {
    expect(validarSeleccionAsientos(['front_right', 'rear_left', 'rear_middle'], 2))
      .toBe('Podés elegir hasta 2 asientos.');
  });

  it('calcula geometría finita y conserva todas las plazas del layout', () => {
    const layout = crearLayoutAsientosPorVehiculo(12, 'Renault Trafic');
    const geometria = calcularGeometriaPlanoVehiculo(layout, 'utilitario');

    expect(geometria.asientos).toHaveLength(layout.length);
    expect(geometria.altoPlano).toBeGreaterThanOrEqual(406);
    expect(geometria.escalaVertical).toBeGreaterThan(0);
    expect(geometria.escalaVertical).toBeLessThanOrEqual(1);
    expect(geometria.cabinaIzquierda).toBeLessThan(geometria.cabinaDerecha);
    expect(geometria.cabinaSuperior).toBeLessThan(geometria.cabinaInferior);

    geometria.asientos.forEach(asiento => {
      expect(Number.isFinite(asiento.x)).toBe(true);
      expect(Number.isFinite(asiento.y)).toBe(true);
      expect(asiento.width).toBeGreaterThan(0);
      expect(asiento.height).toBeGreaterThan(0);
    });
  });

  it('adapta el aspecto del vehículo al tipo y la cantidad de filas', () => {
    const autoCompacto = calcularAspectoVehiculo('auto', 2);
    const autoLargo = calcularAspectoVehiculo('auto', 5);
    const transporte = calcularAspectoVehiculo('transporte', 5);

    expect(autoCompacto).toBeGreaterThan(autoLargo);
    expect(transporte).toBeGreaterThan(0);
    expect(calcularAspectoVehiculo('auto', 5, 600)).toBeCloseTo(0.84 * 406 / 600, 5);
    expect(calcularAspectoVehiculo('auto', 5, 600)).toBeCloseTo(calcularAspectoVehiculo('transporte', 5, 600), 8);
  });


  it('normaliza layouts guardados sin cambiar los IDs de las reservas', () => {
    const heredado = [
      { id: 'driver-old', etiqueta: 'Conductor', rol: 'conductor' as const, x: 6, y: 18, width: 16, height: 12 },
      { id: 'front-old', etiqueta: 'Delantero', rol: 'pasajero' as const, x: 76, y: 18, width: 16, height: 12 },
      { id: 'rear-old-left', etiqueta: 'Trasero izquierdo', rol: 'pasajero' as const, x: 6, y: 52, width: 16, height: 12 },
      { id: 'rear-old-right', etiqueta: 'Trasero derecho', rol: 'pasajero' as const, x: 76, y: 52, width: 16, height: 12 },
    ];
    const normalizado = normalizarLayoutVisualVehiculo(heredado);
    expect(normalizado.map(asiento => asiento.id)).toEqual(['driver-old', 'front-old', 'rear-old-left', 'rear-old-right']);
    expect(normalizado.every(asiento => asiento.width === 26)).toBe(true);
    expect(normalizado[0].x).not.toBe(heredado[0].x);
  });

  it('conserva el tamaño físico de las butacas y alarga el plano al sumar filas', () => {
    const corto = calcularGeometriaPlanoVehiculo(crearLayoutAsientosPorVehiculo(4, 'Toyota Corolla'), 'auto');
    const largo = calcularGeometriaPlanoVehiculo(crearLayoutAsientosPorVehiculo(12, 'Toyota Corolla'), 'auto');
    const altoCorto = corto.asientos.find(asiento => asiento.id === 'front_right')!.height * corto.altoPlano;
    const altoLargo = largo.asientos.find(asiento => asiento.id === 'front_right')!.height * largo.altoPlano;
    expect(largo.altoPlano).toBeGreaterThan(corto.altoPlano);
    expect(altoLargo).toBeCloseTo(altoCorto, 5);
  });
});
