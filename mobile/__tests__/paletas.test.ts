// Archivo: mobile/__tests__/paletas.test.ts
import { PALETA_CLARA, PALETA_OSCURO } from '../src/core/theme/paletas';

function luminancia(hex: string): number {
  const canales = [1, 3, 5].map(indice => parseInt(hex.slice(indice, indice + 2), 16) / 255);
  const lineales = canales.map(valor => (
    valor <= 0.04045 ? valor / 12.92 : ((valor + 0.055) / 1.055) ** 2.4
  ));
  return 0.2126 * lineales[0] + 0.7152 * lineales[1] + 0.0722 * lineales[2];
}

function contraste(colorA: string, colorB: string): number {
  const [claro, oscuro] = [luminancia(colorA), luminancia(colorB)].sort((a, b) => b - a);
  return (claro + 0.05) / (oscuro + 0.05);
}

describe('paletas de Ruta Compartida', () => {
  it('mantiene la identidad naranja y azul marino en el tema claro', () => {
    expect(PALETA_CLARA.primaryContrast).toBe('#0F1B3D');
    expect(PALETA_CLARA.ink).toBe('#0F1B3D');
    expect(PALETA_CLARA.primaryTint).toContain('242, 140, 40');
    expect(PALETA_CLARA.background).toBe('#F5F7FB');
  });

  it('mantiene texto legible sobre superficies claras', () => {
    expect(contraste(PALETA_CLARA.onPrimary, PALETA_CLARA.primaryAction)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(PALETA_CLARA.ink, PALETA_CLARA.background)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(PALETA_CLARA.text, PALETA_CLARA.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(PALETA_CLARA.textMuted, PALETA_CLARA.background)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(PALETA_CLARA.primaryDark, PALETA_CLARA.primarySoft)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(PALETA_CLARA.disabledText, PALETA_CLARA.disabledBg)).toBeGreaterThanOrEqual(4.5);
  });

  it('mantiene acciones, estados y texto legibles en el tema oscuro', () => {
    expect(contraste(PALETA_OSCURO.onPrimary, PALETA_OSCURO.primaryAction)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(PALETA_OSCURO.ink, PALETA_OSCURO.background)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(PALETA_OSCURO.textMuted, PALETA_OSCURO.background)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(PALETA_OSCURO.primaryDark, PALETA_OSCURO.primarySoft)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(PALETA_OSCURO.disabledText, PALETA_OSCURO.disabledBg)).toBeGreaterThanOrEqual(4.5);
  });

  it('diferencia errores, confirmaciones y advertencias en ambos temas', () => {
    for (const paleta of [PALETA_CLARA, PALETA_OSCURO]) {
      expect(contraste(paleta.danger, paleta.dangerBg)).toBeGreaterThanOrEqual(4.5);
      expect(contraste(paleta.success, paleta.successBg)).toBeGreaterThanOrEqual(4.5);
      expect(contraste(paleta.warning, paleta.warningBg)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
