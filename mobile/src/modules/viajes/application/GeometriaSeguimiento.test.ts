// Archivo: mobile/src/modules/viajes/application/GeometriaSeguimiento.test.ts
import {
  calcularRumbo,
  calcularRumboRuta,
  calcularRumboVehiculo,
  decodificarPolyline,
  rumboAngularCorto,
} from './GeometriaSeguimiento';

describe('geometría del seguimiento', () => {
  describe('calcularRumbo', () => {
    it('calcula el norte y el este sin depender del mapa nativo', () => {
      expect(calcularRumbo(
        { latitude: -32, longitude: -63 },
        { latitude: -31, longitude: -63 },
      )).toBeCloseTo(0, 0);
      expect(calcularRumbo(
        { latitude: 0, longitude: 0 },
        { latitude: 0, longitude: 1 },
      )).toBeCloseTo(90, 0);
    });

    it('devuelve un rumbo estable ante coordenadas no numéricas', () => {
      expect(calcularRumbo(
        { latitude: Number.NaN, longitude: 0 },
        { latitude: 1, longitude: 1 },
      )).toBe(0);
    });
  });

  describe('calcularRumboRuta', () => {
    it('orienta el vehículo hacia el siguiente tramo de la ruta', () => {
      const ruta = [
        { latitude: 0, longitude: 0 },
        { latitude: 0, longitude: 1 },
        { latitude: 1, longitude: 1 },
      ];

      expect(calcularRumboRuta(ruta, { latitude: 0.01, longitude: 0.8 })).toBeCloseTo(90, 0);
      expect(calcularRumboRuta(ruta, { latitude: 0.8, longitude: 1.01 })).toBeCloseTo(0, 0);
    });

    it('elige el tramo más cercano a la posición actual, no el rumbo de la brújula', () => {
      const ruta = [
        { latitude: -32, longitude: -63 },
        { latitude: -32, longitude: -62.9 },
        { latitude: -31.9, longitude: -62.9 },
      ];

      expect(calcularRumboRuta(ruta, { latitude: -32.002, longitude: -62.95 })).toBeCloseTo(90, 0);
    });

    it('devuelve null cuando no hay una ruta válida para orientar el marcador', () => {
      expect(calcularRumboRuta([], { latitude: 0, longitude: 0 })).toBeNull();
      expect(calcularRumboRuta([{ latitude: 0, longitude: 0 }], { latitude: 0, longitude: 0 })).toBeNull();
      expect(calcularRumboRuta(
        [{ latitude: 0, longitude: 0 }, { latitude: 1, longitude: 1 }],
        { latitude: Number.NaN, longitude: 0 },
      )).toBeNull();
    });
  });

  describe('calcularRumboVehiculo', () => {
    const posicion = { latitude: 0.01, longitude: 0.8 };
    const ruta = [
      { latitude: 0, longitude: 0 },
      { latitude: 0, longitude: 1 },
      { latitude: 1, longitude: 1 },
    ];

    it('prioriza el tramo vial real sobre el rumbo GPS', () => {
      expect(calcularRumboVehiculo(ruta, posicion, 0)).toBeCloseTo(90, 0);
    });

    it('usa el curso GPS cuando no hay polyline vial real', () => {
      expect(calcularRumboVehiculo([], posicion, 180)).toBe(180);
      expect(calcularRumboVehiculo([], posicion, 360)).toBe(0);
    });

    it('usa el desplazamiento reciente cuando no hay ruta ni rumbo GPS', () => {
      expect(calcularRumboVehiculo(
        [],
        { latitude: 0, longitude: 1 },
        null,
        { latitude: 0, longitude: 0 },
      )).toBeCloseTo(90, 0);
    });

    it('conserva el último rumbo si el GPS está detenido o no informa dirección', () => {
      expect(calcularRumboVehiculo(
        [],
        posicion,
        null,
        posicion,
        270,
      )).toBe(270);
    });

    it('usa la dirección de respaldo solo en el primer posicionamiento', () => {
      expect(calcularRumboVehiculo([], posicion, -1, null, 0, 135)).toBe(135);
    });
  });

  describe('rumboAngularCorto', () => {
    it('suaviza el cruce de 360 grados por el camino más corto', () => {
      expect(rumboAngularCorto(350, 10)).toBeCloseTo(5, 8);
      expect(rumboAngularCorto(10, 350)).toBeCloseTo(355, 8);
    });

    it('normaliza rumbos negativos y superiores a una vuelta', () => {
      expect(rumboAngularCorto(-10, 370)).toBeCloseTo(5, 8);
    });
  });

  describe('decodificarPolyline', () => {
    it('decodifica el ejemplo canónico de tres coordenadas', () => {
      const puntos = decodificarPolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@');

      expect(puntos).toHaveLength(3);
      expect(puntos[0].latitude).toBeCloseTo(38.5, 5);
      expect(puntos[0].longitude).toBeCloseTo(-120.2, 5);
      expect(puntos[1].latitude).toBeCloseTo(40.7, 5);
      expect(puntos[1].longitude).toBeCloseTo(-120.95, 5);
      expect(puntos[2].latitude).toBeCloseTo(43.252, 5);
      expect(puntos[2].longitude).toBeCloseTo(-126.453, 5);
    });

    it('devuelve una lista vacía para una ruta vacía', () => {
      expect(decodificarPolyline('')).toEqual([]);
    });

    it('rechaza datos truncados o caracteres inválidos en lugar de inventar puntos', () => {
      expect(() => decodificarPolyline('_')).toThrow('incompleta');
      expect(() => decodificarPolyline('é')).toThrow('inválido');
      expect(() => decodificarPolyline('_p~iF')).toThrow('longitud');
    });

    it('rechaza coordenadas fuera de los rangos geográficos', () => {
      // Codificación compacta de latitud 91° y longitud 0°.
      expect(() => decodificarPolyline('_mljP?')).toThrow('fuera del planeta');
    });
  });
});
