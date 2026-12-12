// Archivo: mobile/__tests__/PaletasTema.test.ts
import { PALETA_CLARA, PALETA_OSCURO } from '../src/core/theme/paletas';

function luminancia(hex: string): number {
  const valorHexadecimal = hex.replace('#', '');
  const canales = [0, 2, 4].map(indice => parseInt(valorHexadecimal.slice(indice, indice + 2), 16) / 255);
  const lineales = canales.map(valor => valor <= 0.04045 ? valor / 12.92 : ((valor + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lineales[0] + 0.7152 * lineales[1] + 0.0722 * lineales[2];
}

function contraste(primerColor: string, segundoColor: string): number {
  const [claro, oscuro] = [luminancia(primerColor), luminancia(segundoColor)].sort((a, b) => b - a);
  return (claro + 0.05) / (oscuro + 0.05);
}

describe('paletas semánticas de Ruta Compartida', () => {
  it('mantiene las mismas claves en claro y oscuro', () => {
    expect(Object.keys(PALETA_OSCURO).sort()).toEqual(Object.keys(PALETA_CLARA).sort());
  });

  it('usa naranjas de marca legibles y coherentes con la identidad visual', () => {
    expect(PALETA_CLARA.primary).toBe('#C0520A');
    expect(PALETA_CLARA.primaryAction).toBe('#B45309');
    expect(PALETA_CLARA.primaryDark).toBe('#A64B00');
    expect(contraste(PALETA_CLARA.onPrimary, PALETA_CLARA.primaryAction)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(PALETA_CLARA.primarySoftText, PALETA_CLARA.primarySoft)).toBeGreaterThanOrEqual(4.5);
  });

  it('garantiza contraste AA para texto de acciones principales', () => {
    expect(contraste(PALETA_CLARA.onPrimary, PALETA_CLARA.primaryAction)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(PALETA_OSCURO.onPrimary, PALETA_OSCURO.primaryAction)).toBeGreaterThanOrEqual(4.5);
  });

  it('mantiene contraste AA para los acentos oscuros de la paleta clara', () => {
    expect(contraste(PALETA_CLARA.primaryDark, PALETA_CLARA.primarySoft)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(PALETA_CLARA.primarySoftText, PALETA_CLARA.primarySoft)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(PALETA_OSCURO.primaryDark, PALETA_OSCURO.background)).toBeGreaterThanOrEqual(4.5);
  });

  it('mantiene legibles las etiquetas secundarias en ambos temas', () => {
    expect(contraste(PALETA_CLARA.textMuted, PALETA_CLARA.background)).toBeGreaterThanOrEqual(4.5);
    expect(contraste(PALETA_OSCURO.textMuted, PALETA_OSCURO.background)).toBeGreaterThanOrEqual(4.5);
  });
});
