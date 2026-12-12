// Archivo: mobile/src/core/config/ResolverUrlBase.test.ts
import { resolverUrlBase } from './ResolverUrlBase';

describe('resolver de URL base del backend', () => {
  const base = {
    urlExplicita: '',
    hostUri: null as string | null,
    plataforma: 'android',
    desarrollo: false,
  };

  it('acepta HTTPS en builds publicados', () => {
    expect(resolverUrlBase({
      ...base,
      urlExplicita: 'https://api.rutacompartida.com/mobile/',
    })).toBe('https://api.rutacompartida.com/mobile');
  });

  it('rechaza HTTP en un build publicado, incluso con una IP privada', () => {
    expect(() => resolverUrlBase({
      ...base,
      urlExplicita: 'http://192.168.1.20:8102/mobile',
    })).toThrow(/HTTPS/);
  });

  it('rechaza el fallback a localhost cuando falta la URL en producción', () => {
    expect(() => resolverUrlBase(base)).toThrow(/Falta EXPO_PUBLIC_API_BASE_URL/);
  });

  it('permite HTTP en una IP privada durante desarrollo', () => {
    expect(resolverUrlBase({
      ...base,
      desarrollo: true,
      urlExplicita: 'http://192.168.1.20:8102/mobile/',
    })).toBe('http://192.168.1.20:8102/mobile');
  });

  it('permite loopback para desarrollo en simulador', () => {
    expect(resolverUrlBase({
      ...base,
      desarrollo: true,
      urlExplicita: 'http://localhost:8102/mobile',
    })).toBe('http://localhost:8102/mobile');
  });

  it('rechaza HTTP hacia hosts externos aun durante desarrollo', () => {
    expect(() => resolverUrlBase({
      ...base,
      desarrollo: true,
      urlExplicita: 'http://api.example.com/mobile',
    })).toThrow(/HTTP solo se permite en desarrollo/);
  });

  it('rechaza URLs con credenciales, parámetros o fragmentos', () => {
    for (const url of [
      'https://usuario:clave@api.example.com/mobile',
      'https://api.example.com/mobile?token=secreto',
      'https://api.example.com/mobile#fragmento',
    ]) {
      expect(() => resolverUrlBase({ ...base, urlExplicita: url })).toThrow();
    }
  });

  it('usa el host LAN de Metro solo si es local y está en desarrollo', () => {
    expect(resolverUrlBase({
      ...base,
      desarrollo: true,
      hostUri: '192.168.1.20:8081',
    })).toBe('http://192.168.1.20:8102/mobile');
  });

  it('usa localhost para el simulador iOS y 10.0.2.2 para Android', () => {
    expect(resolverUrlBase({
      ...base,
      desarrollo: true,
      plataforma: 'ios',
    })).toBe('http://localhost:8102/mobile');
    expect(resolverUrlBase({
      ...base,
      desarrollo: true,
      plataforma: 'android',
    })).toBe('http://10.0.2.2:8102/mobile');
  });
});
