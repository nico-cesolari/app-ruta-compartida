// Archivo: mobile/__tests__/enlacesViajesCompartidos.test.ts
import {
  crearDeepLinkViajesCompartidos,
  crearEnlaceCompartirViajes,
  crearUrlWebViajesCompartidos,
  crearUrlCortaViajeCompartido,
  leerIdsDeepLinkViajesCompartidos,
  normalizarIdsViajesCompartidos,
} from '../src/core/utils/enlacesViajesCompartidos';

describe('enlaces de viajes compartidos', () => {
  it('crea una URL web con IDs únicos y codificados', () => {
    expect(crearUrlWebViajesCompartidos('https://viajes.example.com/', ['viaje 1', 'viaje-2', 'viaje 1']))
      .toBe('https://viajes.example.com/viajes-compartidos?ids=viaje%201%2Cviaje-2');
  });

  it('crea el enlace corto de WhatsApp con dominio y código válidos', () => {
    expect(crearUrlCortaViajeCompartido('https://viajes.example.com/', 'ab12cd34'))
      .toBe('https://viajes.example.com/v/AB12CD34?ref=wa');
  });

  it('rechaza códigos cortos inválidos y dominios no válidos', () => {
    expect(crearUrlCortaViajeCompartido('', 'AB12CD34')).toBeNull();
    expect(crearUrlCortaViajeCompartido('dominio inválido', 'AB12CD34')).toBeNull();
    expect(crearUrlCortaViajeCompartido('viajes.example.com', 'corto')).toBeNull();
    expect(crearUrlCortaViajeCompartido('viajes.example.com', 'AB12-CD4')).toBeNull();
  });

  it('rechaza dominios o selecciones vacías', () => {
    expect(crearUrlWebViajesCompartidos('', ['viaje-1'])).toBeNull();
    expect(crearUrlWebViajesCompartidos('dominio no válido', ['viaje-1'])).toBeNull();
    expect(crearDeepLinkViajesCompartidos([])).toBeNull();
  });

  it('usa URL web si hay dominio y deep link si todavía no está configurado', () => {
    expect(crearEnlaceCompartirViajes('viajes.example.com', ['viaje-1']))
      .toBe('https://viajes.example.com/viajes-compartidos?ids=viaje-1');
    expect(crearEnlaceCompartirViajes('', ['viaje-1']))
      .toBe('rutacompartida://viajes-compartidos?ids=viaje-1');
    expect(crearEnlaceCompartirViajes('', [])).toBeNull();
  });

  it('crea y recupera el enlace de la app', () => {
    const enlace = crearDeepLinkViajesCompartidos(['viaje-1', 'viaje-2']);
    expect(enlace).toBe('rutacompartida://viajes-compartidos?ids=viaje-1%2Cviaje-2');
    expect(leerIdsDeepLinkViajesCompartidos(enlace!)).toEqual(['viaje-1', 'viaje-2']);
  });

  it('recorta espacios, elimina duplicados y descarta IDs vacíos o demasiado largos', () => {
    expect(normalizarIdsViajesCompartidos([
      ' viaje-1 ',
      '',
      'viaje-1',
      'viaje-2',
      'x'.repeat(129),
      '   viaje-3   ',
    ])).toEqual(['viaje-1', 'viaje-2', 'viaje-3']);
  });

  it('limita la selección a ocho viajes y descarta entradas inválidas', () => {
    const ids = Array.from({ length: 10 }, (_, indice) => `viaje-${indice + 1}`);
    expect(leerIdsDeepLinkViajesCompartidos(
      `rutacompartida://viajes-compartidos?ids=${encodeURIComponent(ids.join(','))}`,
    )).toHaveLength(8);
    expect(leerIdsDeepLinkViajesCompartidos('rutacompartida://amigos/invitacion/codigo')).toEqual([]);
  });
});
