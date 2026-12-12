// Archivo: mobile/src/presentation/utils/__tests__/PresentacionFechaPerfil.test.ts
import { presentarMesAnioPerfil } from '../PresentacionFechaPerfil';

describe('presentarMesAnioPerfil', () => {
  it('presenta fechas ISO como mes y año en español', () => {
    expect(presentarMesAnioPerfil('2024-01-01')).toBe('enero de 2024');
    expect(presentarMesAnioPerfil('2026-06-18T11:45:00+00:00')).toBe('junio de 2026');
  });

  it('conserva el día de calendario aunque la fecha incluya zona horaria', () => {
    expect(presentarMesAnioPerfil('2024-01-01T00:00:00+00:00')).toBe('enero de 2024');
  });

  it('rechaza fechas ausentes, inválidas o fuera del formato ISO esperado', () => {
    expect(presentarMesAnioPerfil(null)).toBeNull();
    expect(presentarMesAnioPerfil('')).toBeNull();
    expect(presentarMesAnioPerfil('2024-02-30')).toBeNull();
    expect(presentarMesAnioPerfil('01/02/2024')).toBeNull();
  });
});
