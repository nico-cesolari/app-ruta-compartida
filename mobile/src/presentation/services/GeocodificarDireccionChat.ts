// Archivo: mobile/src/presentation/services/GeocodificarDireccionChat.ts
interface RespuestaGeocodificacion {
  display_name?: string;
  address?: Record<string, string>;
}

/** Convierte coordenadas en una dirección breve; usa coordenadas como fallback. */
export async function geocodificarDireccionChat(lat: number, lng: number): Promise<string> {
  const coordenadas = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  try {
    const respuesta = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&accept-language=es-AR`,
      { headers: { 'Accept-Language': 'es-AR', 'User-Agent': 'RutaCompartida/1.0' } },
    );
    if (!respuesta.ok) return coordenadas;

    const datos = await respuesta.json() as RespuestaGeocodificacion;
    const direccion = [
      datos.address?.road,
      datos.address?.house_number,
      datos.address?.suburb || datos.address?.neighbourhood,
      datos.address?.city || datos.address?.town || datos.address?.village,
    ].filter(Boolean).join(', ');

    return direccion || datos.display_name || coordenadas;
  } catch {
    return coordenadas;
  }
}
