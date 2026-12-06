/**
 * Archivo: mobile/__tests__/versiones.test.ts
 * Responsabilidad: Verifica comportamiento «versiones.test».
 * Diseño de sistemas: Test Pyramid / Arrange-Act-Assert.
 * Principio SOLID: SRP: un escenario observable por prueba.
 * @ruta-compartida-doc:v1:start
 * @ruta-compartida-doc:v1:end
 */
import { compararVersiones } from '../src/core/utils/versiones';

describe('compararVersiones', () => {
  it('compara segmentos numéricos y no lexicográficos', () => {
    expect(compararVersiones('1.10.0', '1.9.9')).toBe(1);
    expect(compararVersiones('2.0.0', '10.0.0')).toBe(-1);
  });

  it('completa con ceros las versiones cortas', () => {
    expect(compararVersiones('1.2', '1.2.0')).toBe(0);
  });

  it('ignora sufijos de prerelease y build según la política vigente', () => {
    expect(compararVersiones('1.2.3-beta.1', '1.2.3')).toBe(0);
    expect(compararVersiones('1.2.3+build.8', '1.2.3')).toBe(0);
  });
});
