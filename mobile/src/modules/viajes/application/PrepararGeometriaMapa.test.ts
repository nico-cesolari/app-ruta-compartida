// Archivo: mobile/src/modules/viajes/application/PrepararGeometriaMapa.test.ts
import { calcularRegionMapa, prepararPuntosRuta } from './PrepararGeometriaMapa';

describe('geometría visible del mapa de seguimiento', () => {
  const auto = { latitude: -32.4, longitude: -63.2 };
  const destino = { latitude: -31.6, longitude: -62.8 };
  const origen = { latitude: -33, longitude: -64 };

  describe('prepararPuntosRuta', () => {
    it('usa la ruta codificada cuando el servidor devuelve una polyline válida', () => {
      const puntos = prepararPuntosRuta({ polyline: '_p~iF~ps|U_ulLnnqC_mqNvxq`@', puntoAuto: auto, puntoDestino: destino });
      expect(puntos).toHaveLength(3);
      expect(puntos[0].latitude).toBeCloseTo(38.5, 5);
    });

    it('usa el segmento directo si la polyline está dañada', () => {
      expect(prepararPuntosRuta({ polyline: '_', puntoAuto: auto, puntoDestino: destino }))
        .toEqual([auto, destino]);
    });

    it('muestra el trayecto desde el origen mientras todavía no hay GPS del auto', () => {
      expect(prepararPuntosRuta({ puntoOrigen: origen, puntoDestino: destino }))
        .toEqual([origen, destino]);
      expect(prepararPuntosRuta({ puntoAuto: null, puntoOrigen: origen, puntoDestino: destino }))
        .toEqual([origen, destino]);
    });

    it('prioriza la posición GPS del auto sobre el origen publicado', () => {
      expect(prepararPuntosRuta({ puntoAuto: auto, puntoOrigen: origen, puntoDestino: destino }))
        .toEqual([auto, destino]);
    });

    it('no inventa una ruta cuando falta alguno de los extremos', () => {
      expect(prepararPuntosRuta({ puntoAuto: auto })).toEqual([]);
      expect(prepararPuntosRuta({ puntoOrigen: origen })).toEqual([]);
      expect(prepararPuntosRuta({ puntoDestino: destino })).toEqual([]);
    });

    it('descarta coordenadas inválidas antes de crear el segmento de respaldo', () => {
      expect(prepararPuntosRuta({
        puntoAuto: { latitude: 91, longitude: -63 },
        puntoDestino: destino,
      })).toEqual([]);
      expect(prepararPuntosRuta({
        puntoAuto: auto,
        puntoDestino: { latitude: -31.6, longitude: 181 },
      })).toEqual([]);
    });
  });

  describe('calcularRegionMapa', () => {
    it('centra entre el vehículo y el destino y agrega margen', () => {
      expect(calcularRegionMapa({ puntoAuto: auto, puntoDestino: destino })).toEqual({
        latitude: -32,
        longitude: -63,
        latitudeDelta: 1.36,
        longitudeDelta: 0.68,
      });
    });

    it('prioriza destino y luego origen como fallback de centro', () => {
      expect(calcularRegionMapa({ puntoOrigen: origen })).toEqual({
        latitude: origen.latitude,
        longitude: origen.longitude,
        latitudeDelta: 0.08,
        longitudeDelta: 0.08,
      });
      expect(calcularRegionMapa({})).toEqual({
        latitude: -32.4075,
        longitude: -63.2402,
        latitudeDelta: 0.08,
        longitudeDelta: 0.08,
      });
    });

    it('mantiene un delta mínimo para viajes cortos', () => {
      const punto = { latitude: -32, longitude: -63 };
      expect(calcularRegionMapa({ puntoAuto: punto, puntoDestino: punto }).latitudeDelta).toBe(0.018);
      expect(calcularRegionMapa({ puntoAuto: punto, puntoDestino: punto }).longitudeDelta).toBe(0.018);
    });

    it('usa un centro válido si el vehículo o el destino llegan corruptos', () => {
      expect(calcularRegionMapa({
        puntoAuto: { latitude: Number.NaN, longitude: -63 },
        puntoDestino: { latitude: 100, longitude: 181 },
        puntoOrigen: origen,
      })).toEqual({
        latitude: origen.latitude,
        longitude: origen.longitude,
        latitudeDelta: 0.08,
        longitudeDelta: 0.08,
      });

      expect(calcularRegionMapa({
        puntoAuto: { latitude: Number.NaN, longitude: -63 },
        puntoDestino: destino,
      })).toEqual({
        latitude: destino.latitude,
        longitude: destino.longitude,
        latitudeDelta: 0.08,
        longitudeDelta: 0.08,
      });
    });
  });
});
