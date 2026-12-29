// Archivo: mobile/src/presentation/utils/SugerirParadasRecorridoPublicacion.ts
import { CIUDADES_FRECUENTES, type LocalidadArgentina } from '../../modules/localidades';
import { decodificarPolyline, type CoordenadaMapa } from '../../modules/viajes';
import { normalizarLocalidad } from '../../core/utils/localidad';

function distanciaPuntoSegmentoKm(
  punto: CoordenadaMapa,
  inicio: CoordenadaMapa,
  fin: CoordenadaMapa,
): number {
  const latitudMedia = (inicio.latitude + fin.latitude + punto.latitude) / 3;
  const escalaX = 111.32 * Math.max(0.01, Math.cos(latitudMedia * Math.PI / 180));
  const escalaY = 110.57;
  const ax = (inicio.longitude - punto.longitude) * escalaX;
  const ay = (inicio.latitude - punto.latitude) * escalaY;
  const bx = (fin.longitude - punto.longitude) * escalaX;
  const by = (fin.latitude - punto.latitude) * escalaY;
  const dx = bx - ax;
  const dy = by - ay;
  const largo = dx * dx + dy * dy;
  const proporcion = largo > 0 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / largo)) : 0;
  return Math.hypot(ax + proporcion * dx, ay + proporcion * dy);
}

function distanciaMinimaRuta(localidad: LocalidadArgentina, puntos: CoordenadaMapa[]): number {
  if (typeof localidad.latitud !== 'number' || typeof localidad.longitud !== 'number' || puntos.length < 2) {
    return Number.POSITIVE_INFINITY;
  }
  const ubicacion = { latitude: localidad.latitud, longitude: localidad.longitud };
  let minima = Number.POSITIVE_INFINITY;
  for (let indice = 0; indice < puntos.length - 1; indice += 1) {
    minima = Math.min(minima, distanciaPuntoSegmentoKm(ubicacion, puntos[indice], puntos[indice + 1]));
  }
  return minima;
}

/** Sugiere solo localidades del catálogo que quedan cerca de la polilínea elegida. */
export function sugerirParadasSobreRecorrido(
  polyline: string,
  origen: string,
  destino: string,
  maximo = 8,
): LocalidadArgentina[] {
  let puntos: CoordenadaMapa[];
  try { puntos = decodificarPolyline(polyline); }
  catch { return []; }
  if (puntos.length < 2) return [];

  const extremos = new Set([normalizarLocalidad(origen), normalizarLocalidad(destino)]);
  return CIUDADES_FRECUENTES
    .filter(ciudad => !extremos.has(normalizarLocalidad(ciudad.etiqueta))
      && !extremos.has(normalizarLocalidad(ciudad.nombre)))
    .map(ciudad => ({ ciudad, distancia: distanciaMinimaRuta(ciudad, puntos) }))
    .filter(item => item.distancia <= 18)
    .sort((a, b) => a.distancia - b.distancia)
    .slice(0, maximo)
    .map(item => item.ciudad);
}
