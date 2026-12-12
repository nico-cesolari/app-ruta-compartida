// Archivo: mobile/__tests__/GeocodificarDireccionChat.test.ts
import { geocodificarDireccionChat } from '../src/presentation/services/GeocodificarDireccionChat';

describe('geocodificarDireccionChat', () => {
  const fetchOriginal = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = fetchOriginal;
  });

  it('prioriza calle, número, barrio y ciudad', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        display_name: 'Avenida Siempre Viva, Rosario, Santa Fe',
        address: {
          road: 'Avenida Siempre Viva',
          house_number: '742',
          suburb: 'Centro',
          city: 'Rosario',
        },
      }),
    }) as unknown as typeof fetch;

    await expect(geocodificarDireccionChat(-32.95, -60.65))
      .resolves.toBe('Avenida Siempre Viva, 742, Centro, Rosario');
  });

  it('usa el nombre completo cuando faltan los campos de dirección', async () => {
    globalThis.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ display_name: 'Villa María, Córdoba, Argentina' }),
    }) as unknown as typeof fetch;

    await expect(geocodificarDireccionChat(-32.4, -63.2))
      .resolves.toBe('Villa María, Córdoba, Argentina');
  });

  it('devuelve coordenadas si Nominatim falla o no responde correctamente', async () => {
    globalThis.fetch = jest.fn().mockRejectedValue(new Error('Sin conexión')) as unknown as typeof fetch;

    await expect(geocodificarDireccionChat(-32.4, -63.2))
      .resolves.toBe('-32.40000, -63.20000');

    globalThis.fetch = jest.fn().mockResolvedValue({ ok: false }) as unknown as typeof fetch;
    await expect(geocodificarDireccionChat(-32.4, -63.2))
      .resolves.toBe('-32.40000, -63.20000');
  });
});
