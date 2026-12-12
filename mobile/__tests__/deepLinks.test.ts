// Archivo: mobile/__tests__/deepLinks.test.ts
import { decodificarSegmentoDeepLink } from '../src/core/utils/deepLinks';
import { leerIdsDeepLinkViajesCompartidos } from '../src/core/utils/enlacesViajesCompartidos';

describe('decodificarSegmentoDeepLink', () => {
  it('decodifica segmentos válidos', () => {
    expect(decodificarSegmentoDeepLink('codigo%2Fde%20invitacion')).toBe('codigo/de invitacion');
  });

  it('ignora segmentos vacíos o con escapes inválidos', () => {
    expect(decodificarSegmentoDeepLink('')).toBeNull();
    expect(decodificarSegmentoDeepLink('%E0%A4%A')).toBeNull();
  });
});


describe('leerIdsDeepLinkViajesCompartidos', () => {
  it('acepta el esquema de la app y conserva varios viajes', () => {
    expect(leerIdsDeepLinkViajesCompartidos('rutacompartida://viajes-compartidos?ids=viaje-1%2Cviaje-2'))
      .toEqual(['viaje-1', 'viaje-2']);
  });

  it('abre enlaces HTTPS del dominio asociado como rutas nativas', () => {
    expect(leerIdsDeepLinkViajesCompartidos(
      'https://rutacompartida.com/viajes-compartidos?ids=viaje-1',
      'rutacompartida.com',
    )).toEqual(['viaje-1']);
  });

  it('rechaza enlaces HTTPS de dominios no asociados', () => {
    expect(leerIdsDeepLinkViajesCompartidos(
      'https://sitio-ajeno.com/viajes-compartidos?ids=viaje-1',
      'rutacompartida.com',
    )).toEqual([]);
  });

  it('limita IDs repetidos y rechaza parámetros ausentes', () => {
    expect(leerIdsDeepLinkViajesCompartidos(
      'https://rutacompartida.com/viajes-compartidos?ids=a%2Ca%2Cb',
      'rutacompartida.com',
    )).toEqual(['a', 'b']);
    expect(leerIdsDeepLinkViajesCompartidos(
      'https://rutacompartida.com/viajes-compartidos',
      'rutacompartida.com',
    )).toEqual([]);
  });
});
