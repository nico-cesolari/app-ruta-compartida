// Archivo: mobile/src/modules/viajes/application/GeometriaSeguimiento.ts
/**
 * Geometría pura utilizada por el seguimiento del viaje.
 * No depende de React Native ni de la implementación del mapa.
 */
export interface CoordenadaMapa {
  latitude: number;
  longitude: number;
}

function normalizarGrados(grados: number): number {
  return ((grados % 360) + 360) % 360;
}

/** Calcula el rumbo inicial entre dos coordenadas, expresado en grados (0–360). */
export function calcularRumbo(origen: CoordenadaMapa, destino: CoordenadaMapa): number {
  const coordenadas = [
    origen.latitude, origen.longitude,
    destino.latitude, destino.longitude,
  ];
  if (!coordenadas.every(Number.isFinite)) return 0;

  const radianes = (valor: number) => valor * Math.PI / 180;
  const deltaLongitud = radianes(destino.longitude - origen.longitude);
  const latitudOrigen = radianes(origen.latitude);
  const latitudDestino = radianes(destino.latitude);
  const y = Math.sin(deltaLongitud) * Math.cos(latitudDestino);
  const x = Math.cos(latitudOrigen) * Math.sin(latitudDestino)
    - Math.sin(latitudOrigen) * Math.cos(latitudDestino) * Math.cos(deltaLongitud);

  return normalizarGrados(Math.atan2(y, x) * 180 / Math.PI);
}

/**
 * Obtiene el rumbo de avance de la ruta en el tramo más cercano al vehículo.
 * La orientación depende de la geometría del recorrido, no del giro de la cámara
 * ni del rumbo de la brújula del dispositivo.
 */
export function calcularRumboRuta(
  puntosRuta: readonly CoordenadaMapa[],
  posicion: CoordenadaMapa,
): number | null {
  if (
    !Number.isFinite(posicion.latitude)
    || !Number.isFinite(posicion.longitude)
    || Math.abs(posicion.latitude) > 90
    || Math.abs(posicion.longitude) > 180
    || puntosRuta.length < 2
  ) return null;

  const latitudReferencia = posicion.latitude * Math.PI / 180;
  const escalaLongitud = Math.max(0.000001, Math.cos(latitudReferencia));
  let distanciaMinima = Number.POSITIVE_INFINITY;
  let rumboMasCercano: number | null = null;

  for (let indice = 0; indice < puntosRuta.length - 1; indice += 1) {
    const inicio = puntosRuta[indice];
    const fin = puntosRuta[indice + 1];
    if (
      !Number.isFinite(inicio.latitude)
      || !Number.isFinite(inicio.longitude)
      || !Number.isFinite(fin.latitude)
      || !Number.isFinite(fin.longitude)
      || Math.abs(inicio.latitude) > 90
      || Math.abs(fin.latitude) > 90
      || Math.abs(inicio.longitude) > 180
      || Math.abs(fin.longitude) > 180
    ) continue;

    // Proyección local en grados para comparar la distancia a cada tramo.
    const ax = (inicio.longitude - posicion.longitude) * escalaLongitud;
    const ay = inicio.latitude - posicion.latitude;
    const bx = (fin.longitude - posicion.longitude) * escalaLongitud;
    const by = fin.latitude - posicion.latitude;
    const dx = bx - ax;
    const dy = by - ay;
    const longitudCuadrada = dx * dx + dy * dy;
    if (longitudCuadrada < 1e-14) continue;

    const avance = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / longitudCuadrada));
    const distanciaX = ax + avance * dx;
    const distanciaY = ay + avance * dy;
    const distanciaCuadrada = distanciaX * distanciaX + distanciaY * distanciaY;

    if (distanciaCuadrada < distanciaMinima) {
      distanciaMinima = distanciaCuadrada;
      rumboMasCercano = calcularRumbo(inicio, fin);
    }
  }

  return rumboMasCercano;
}

/**
 * Elige la orientación del vehículo sin consultar la cámara del mapa.
 * Prioriza la geometría vial real; sin polyline utiliza el rumbo GPS y,
 * como respaldo, el desplazamiento reciente o el rumbo anterior.
 */
export function calcularRumboVehiculo(
  puntosRutaReal: readonly CoordenadaMapa[],
  posicion: CoordenadaMapa,
  rumboGps?: number | null,
  posicionAnterior?: CoordenadaMapa | null,
  rumboAnterior = 0,
  rumboInicial?: number | null,
): number {
  const rumboVial = puntosRutaReal.length >= 2
    ? calcularRumboRuta(puntosRutaReal, posicion)
    : null;
  if (rumboVial !== null) return rumboVial;

  if (
    typeof rumboGps === 'number'
    && Number.isFinite(rumboGps)
    && rumboGps >= 0
    && rumboGps <= 360
  ) return normalizarGrados(rumboGps);

  if (
    posicionAnterior
    && Number.isFinite(posicionAnterior.latitude)
    && Number.isFinite(posicionAnterior.longitude)
    && (
      Math.abs(posicion.latitude - posicionAnterior.latitude) > 1e-8
      || Math.abs(posicion.longitude - posicionAnterior.longitude) > 1e-8
    )
  ) return calcularRumbo(posicionAnterior, posicion);

  if (typeof rumboInicial === 'number' && Number.isFinite(rumboInicial)) {
    return normalizarGrados(rumboInicial);
  }
  return Number.isFinite(rumboAnterior) ? normalizarGrados(rumboAnterior) : 0;
}

/**
 * Suaviza un giro avanzando el 75% del camino angular más corto.
 * Evita que el marcador dé una vuelta completa al cruzar 0°/360°.
 */
export function rumboAngularCorto(actual: number, destino: number): number {
  if (!Number.isFinite(actual) || !Number.isFinite(destino)) return 0;
  const origenNormalizado = normalizarGrados(actual);
  const destinoNormalizado = normalizarGrados(destino);
  const diferencia = ((destinoNormalizado - origenNormalizado + 540) % 360) - 180;
  return normalizarGrados(origenNormalizado + diferencia * 0.75);
}

function leerComponente(cadena: string, estado: { indice: number }): number {
  let resultado = 0;
  let desplazamiento = 0;

  while (estado.indice < cadena.length) {
    const byte = cadena.charCodeAt(estado.indice) - 63;
    estado.indice += 1;
    if (byte < 0 || byte > 63) {
      throw new Error('La ruta codificada contiene un carácter inválido.');
    }

    resultado += (byte & 0x1f) * (2 ** desplazamiento);
    if (byte < 0x20) {
      return resultado % 2 === 1
        ? -(Math.floor(resultado / 2) + 1)
        : resultado / 2;
    }

    desplazamiento += 5;
    if (desplazamiento > 30) {
      throw new Error('La ruta codificada supera el tamaño permitido.');
    }
  }

  throw new Error('La ruta codificada está incompleta.');
}

/** Decodifica una polyline de Google y rechaza pares truncados o coordenadas inválidas. */
export function decodificarPolyline(cadena: string): CoordenadaMapa[] {
  if (!cadena) return [];
  const puntos: CoordenadaMapa[] = [];
  const estado = { indice: 0 };
  let latitud = 0;
  let longitud = 0;

  while (estado.indice < cadena.length) {
    latitud += leerComponente(cadena, estado);
    if (estado.indice >= cadena.length) {
      throw new Error('La ruta codificada no contiene una longitud para el último punto.');
    }
    longitud += leerComponente(cadena, estado);

    const punto = {
      latitude: latitud / 1e5,
      longitude: longitud / 1e5,
    };
    if (
      !Number.isFinite(punto.latitude)
      || !Number.isFinite(punto.longitude)
      || Math.abs(punto.latitude) > 90
      || Math.abs(punto.longitude) > 180
    ) {
      throw new Error('La ruta codificada contiene coordenadas fuera del planeta.');
    }

    puntos.push(punto);
    if (puntos.length > 10000) {
      throw new Error('La ruta codificada contiene demasiados puntos.');
    }
  }

  return puntos;
}
