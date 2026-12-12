// Archivo: mobile/__tests__/TextoUnicode.test.ts
import {
  contarCaracteresAlfanumericosUnicode,
  contarCaracteresUnicode,
  limitarCaracteresUnicode,
} from '../src/presentation/utils/TextoUnicode';

describe('utilidades de texto Unicode', () => {
  it('cuenta un emoji como un punto de código y no como dos unidades UTF-16', () => {
    expect(contarCaracteresUnicode('🚗')).toBe(1);
    expect(contarCaracteresUnicode('🚗 Córdoba')).toBe(9);
  });

  it('conserva emojis y acentos cuando limita el texto', () => {
    expect(limitarCaracteresUnicode('🚗 Córdoba 😊', 9)).toBe('🚗 Córdoba');
  });

  it('limita cadenas extensas de emojis sin cortar pares sustitutos', () => {
    const limitado = limitarCaracteresUnicode('😀'.repeat(501), 500);
    expect(contarCaracteresUnicode(limitado)).toBe(500);
    expect(limitado).toBe('😀'.repeat(500));
  });

  it('no acepta emojis como único contenido significativo', () => {
    expect(contarCaracteresAlfanumericosUnicode('🐶 😺 🚗')).toBe(0);
    expect(contarCaracteresAlfanumericosUnicode('🐶 perro')).toBe(5);
    expect(contarCaracteresAlfanumericosUnicode('Córdoba 123')).toBe(10);
  });
});
