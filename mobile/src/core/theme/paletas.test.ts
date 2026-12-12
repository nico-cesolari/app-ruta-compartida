// Archivo: mobile/src/core/theme/paletas.test.ts
import { PALETA_CLARA, PALETA_OSCURO } from './paletas';

describe('paletas de Ruta Compartida', () => {
  it('mantiene una identidad naranja, clara y de alto contraste', () => {
    expect(PALETA_CLARA.primaryAction).toBe('#B45309');
    expect(PALETA_CLARA.ink).toBe('#0F1B3D');
    expect(PALETA_CLARA.primary).toBe('#C0520A');
    expect(PALETA_CLARA.background).toBe('#F5F7FB');
    expect(PALETA_CLARA.text).toBe('#243047');
    expect(PALETA_CLARA.border).toBe('#E2E8F0');
    expect(PALETA_CLARA.primarySoftSurface).toBe('#FFF7ED');
  });

  it('conserva una paleta oscura independiente para dispositivos que la tengan habilitada', () => {
    expect(PALETA_OSCURO.background).toBe('#0F1728');
    expect(PALETA_OSCURO.surface).toBe('#172238');
    expect(PALETA_OSCURO.primaryAction).toBe('#F28C28');
  });

  it('mantiene semántica de contraste entre acciones y su texto', () => {
    expect(PALETA_CLARA.onPrimary).toBe('#FFFFFF');
    expect(PALETA_OSCURO.onPrimary).toBe('#0F1B3D');
    expect(PALETA_CLARA.success).not.toBe(PALETA_CLARA.danger);
    expect(PALETA_CLARA.warning).not.toBe(PALETA_CLARA.danger);
  });
});
