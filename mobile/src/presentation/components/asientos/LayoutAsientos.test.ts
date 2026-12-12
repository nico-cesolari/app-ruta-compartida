// Archivo: mobile/src/presentation/components/asientos/LayoutAsientos.test.ts
import { crearLayoutAsientosPorVehiculo, detectarTipoVehiculo, esLayoutAsientosValido, normalizarLayoutVisualVehiculo, numerarAsientos } from './LayoutAsientos';
import {
  ANCHO_BARRA_DIVISORIA,
  ANCHO_PLANO_REFERENCIA_X,
  CENTRO_BARRA_DIVISORIA_X,
  CENTRO_VOLANTE_X,
} from './TiposAsientos';
import type { LayoutAsiento } from './TiposAsientos';

const crearAsiento = (
  id: string,
  rol: LayoutAsiento['rol'],
  x: number,
  y: number,
): LayoutAsiento => ({
  id,
  etiqueta: id,
  rol,
  x,
  y,
  width: 20,
  height: 15,
});

describe('numerarAsientos', () => {
  it('excluye al conductor y numera por fila de izquierda a derecha', () => {
    const layout: LayoutAsiento[] = [
      crearAsiento('pasajero-derecha', 'pasajero', 70, 20),
      crearAsiento('conductor', 'conductor', 10, 10),
      crearAsiento('pasajero-izquierda', 'pasajero', 10, 20),
      crearAsiento('pasajero-atras', 'pasajero', 10, 50),
    ];

    expect([...numerarAsientos(layout).entries()]).toEqual([
      ['pasajero-izquierda', 1],
      ['pasajero-derecha', 2],
      ['pasajero-atras', 3],
    ]);
  });

  it('usa la distribución predeterminada cuando el layout está vacío', () => {
    const numeracion = numerarAsientos([]);

    expect(numeracion.size).toBe(4);
    expect(numeracion.has('driver')).toBe(false);
    expect(numeracion.get('front_right')).toBe(1);
  });
});

describe('layout por tipo de vehículo', () => {
  it('distingue un camión de una camioneta', () => {
    expect(detectarTipoVehiculo('Camión Iveco')).toBe('camion');
    expect(detectarTipoVehiculo('Camioneta Toyota Hilux')).toBe('utilitario');
  });

  it('respeta una única plaza de acompañante cuando la cabina solo ofrece una', () => {
    const layout = crearLayoutAsientosPorVehiculo(1, 'Camión Iveco');
    expect(layout.filter(asiento => asiento.rol === 'conductor')).toHaveLength(1);
    expect(layout.filter(asiento => asiento.rol === 'pasajero')).toHaveLength(1);
    expect(layout.every(asiento => asiento.y === layout[0].y)).toBe(true);
  });

  it('adapta el camión a ocho plazas de pasajeros con filas dinámicas', () => {
    const layout = crearLayoutAsientosPorVehiculo(8, 'Camión Iveco');
    const pasajeros = layout.filter(asiento => asiento.rol === 'pasajero');
    const delanteros = pasajeros.filter(asiento => asiento.y === layout[0].y);
    const filas = new Set(pasajeros.filter(asiento => asiento.id.startsWith('rear')).map(asiento => asiento.y));
    expect(layout.filter(asiento => asiento.rol === 'conductor')).toHaveLength(1);
    expect(pasajeros).toHaveLength(8);
    expect(delanteros).toHaveLength(2);
    expect(filas.size).toBe(2);
    expect(esLayoutAsientosValido(layout)).toBe(true);
  });

  it('descarta layouts con butacas superpuestas o sin conductor', () => {
    const layout = [
      crearAsiento('driver', 'conductor', 10, 20),
      crearAsiento('pasajero', 'pasajero', 15, 20),
    ];
    expect(esLayoutAsientosValido(layout)).toBe(false);
    expect(esLayoutAsientosValido([
      crearAsiento('driver', 'conductor', 5, 20),
      crearAsiento('pasajero', 'pasajero', 60, 20),
    ])).toBe(true);
  });
  it('mantiene la cantidad indicada y el mismo tamaño de butaca para el camión', () => {
    const unaPlazaAcompanante = crearLayoutAsientosPorVehiculo(1, 'Camión Iveco');
    const dosPlazasAcompanante = crearLayoutAsientosPorVehiculo(2, 'Camión Iveco');
    const capacidadAmpliada = crearLayoutAsientosPorVehiculo(8, 'Camión Iveco');
    expect(unaPlazaAcompanante).toHaveLength(2);
    expect(dosPlazasAcompanante).toHaveLength(3);
    expect(capacidadAmpliada).toHaveLength(9);
    expect(capacidadAmpliada.filter(asiento => asiento.rol === 'pasajero')).toHaveLength(8);
    expect(capacidadAmpliada.every(asiento => asiento.width === 26)).toBe(true);
  });

  it('mantiene las plazas dentro de la carrocería en distintas capacidades', () => {
    for (const modelo of ['Toyota Corolla', 'Renault Kangoo', 'Mercedes Sprinter', 'Camión Iveco']) {
      for (let cantidad = 1; cantidad <= 8; cantidad += 1) {
        const layout = crearLayoutAsientosPorVehiculo(cantidad, modelo);
        expect(layout.every(asiento => (
          asiento.x >= 0 && asiento.y >= 0
          && asiento.x + asiento.width <= 100
          && asiento.y + asiento.height <= 100
        ))).toBe(true);
        expect(esLayoutAsientosValido(layout)).toBe(true);
      }
    }
  });


  it('mantiene la misma geometría para auto, Trafic y transporte', () => {
    const obtenerGeometria = (modelo: string) => crearLayoutAsientosPorVehiculo(5, modelo)
      .map(({ rol, x, y, width, height }) => ({ rol, x, y, width, height }));
    const auto = obtenerGeometria('Toyota Corolla');
    expect(obtenerGeometria('Renault Trafic')).toEqual(auto);
    expect(obtenerGeometria('Transporte escolar')).toEqual(auto);
  });

  it('deja un único acompañante a la misma distancia de la barra que el conductor', () => {
    const comprobarSeparacion = (modelo: string, capacidad: number) => {
      const layout = crearLayoutAsientosPorVehiculo(capacidad, modelo);
      const conductor = layout.find(asiento => asiento.rol === 'conductor');
      const acompanante = layout.find(asiento => asiento.id === 'front_right');
      expect(conductor).toBeDefined();
      expect(acompanante).toBeDefined();

      const bordeBarraIzquierdo = CENTRO_BARRA_DIVISORIA_X - ANCHO_BARRA_DIVISORIA / 2;
      const bordeBarraDerecho = CENTRO_BARRA_DIVISORIA_X + ANCHO_BARRA_DIVISORIA / 2;
      const bordeConductor = (conductor!.x + conductor!.width) * ANCHO_PLANO_REFERENCIA_X / 100;
      const margenConductor = bordeBarraIzquierdo - bordeConductor;
      const margenAcompanante = acompanante!.x * ANCHO_PLANO_REFERENCIA_X / 100 - bordeBarraDerecho;

      expect(margenAcompanante).toBeCloseTo(margenConductor, 5);
    };

    comprobarSeparacion('Toyota Corolla', 4);
    comprobarSeparacion('Camión Iveco', 1);
  });

  it('alinea el conductor con el volante y muestra tres asientos delanteros en un camión', () => {
    const layout = crearLayoutAsientosPorVehiculo(2, 'Camión Iveco');
    const conductor = layout.find(asiento => asiento.rol === 'conductor');
    const delanteros = layout.filter(asiento => asiento.rol === 'pasajero' && asiento.y === conductor?.y)
      .sort((a, b) => a.x - b.x);
    expect(conductor!.x + conductor!.width / 2).toBe(CENTRO_VOLANTE_X);
    expect(delanteros).toHaveLength(2);
    expect(delanteros.map(asiento => asiento.x + asiento.width / 2)).toEqual([51.5, 76.5]);
    expect(esLayoutAsientosValido(layout)).toBe(true);
  });

  it('mantiene al conductor alineado con el volante en todas las categorías', () => {
    for (const modelo of ['Toyota Corolla', 'Renault Trafic', 'Camión Iveco', 'Transporte escolar']) {
      const conductor = crearLayoutAsientosPorVehiculo(4, modelo).find(asiento => asiento.rol === 'conductor');
      expect(conductor!.x + conductor!.width / 2).toBe(CENTRO_VOLANTE_X);
    }
  });

  it('conserva los tres asientos delanteros del camión al normalizar un layout', () => {
    const original = crearLayoutAsientosPorVehiculo(2, 'Camión Iveco');
    const normalizado = normalizarLayoutVisualVehiculo(original, 'Camión Iveco');
    const conductor = normalizado.find(asiento => asiento.rol === 'conductor');
    const delanteros = normalizado.filter(asiento => asiento.rol === 'pasajero' && asiento.y === conductor?.y)
      .sort((a, b) => a.x - b.x);
    expect(conductor!.x + conductor!.width / 2).toBe(CENTRO_VOLANTE_X);
    expect(delanteros.map(asiento => asiento.x + asiento.width / 2)).toEqual([51.5, 76.5]);
    expect(esLayoutAsientosValido(normalizado)).toBe(true);
  });

  it('agranda las butacas, centra las tres plazas y acerca las filas', () => {
    const layout = crearLayoutAsientosPorVehiculo(5, 'Toyota Corolla');
    const conductor = layout.find(asiento => asiento.rol === 'conductor');
    const acompañante = layout.find(asiento => asiento.id === 'front_right');
    const filasTraseras = [...new Set(layout.filter(asiento => asiento.id.startsWith('rear')).map(asiento => asiento.y))]
      .sort((a, b) => a - b);
    const primeraFila = layout.filter(asiento => asiento.id.startsWith('rear') && asiento.y === filasTraseras[0])
      .sort((a, b) => a.x - b.x);
    expect(layout.every(asiento => asiento.width === 26)).toBe(true);
    expect([conductor!.x + conductor!.width / 2, acompañante!.x + acompañante!.width / 2]).toEqual([CENTRO_VOLANTE_X, 73.5]);
    expect(primeraFila.map(asiento => asiento.x + asiento.width / 2)).toEqual([36, 64]);
    expect(filasTraseras[1] - (filasTraseras[0] + primeraFila[0].height)).toBeLessThan(6);
  });

  it('estandariza layouts históricos conservando sus claves', () => {
    const legado: LayoutAsiento[] = [
      crearAsiento('driver-corolla', 'conductor', 7, 13),
      crearAsiento('seat-a', 'pasajero', 77, 13),
      crearAsiento('seat-b', 'pasajero', 7, 55),
    ];
    const estandar = normalizarLayoutVisualVehiculo(legado);
    expect(estandar.map(asiento => asiento.id)).toEqual(['driver-corolla', 'seat-a', 'seat-b']);
    expect(estandar.every(asiento => asiento.width === 26)).toBe(true);
    expect(esLayoutAsientosValido(estandar)).toBe(true);
  });
});
