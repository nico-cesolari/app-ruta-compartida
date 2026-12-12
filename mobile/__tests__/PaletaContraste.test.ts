// Archivo: mobile/__tests__/PaletaContraste.test.ts
import { PALETA_CLARA, PALETA_OSCURO } from '../src/core/theme/paletas';

function luminancia(hex: string): number {
  const canales = [0, 2, 4].map(inicio => {
    const canal = parseInt(hex.slice(inicio + 1, inicio + 3), 16) / 255;
    return canal <= 0.04045 ? canal / 12.92 : ((canal + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * canales[0] + 0.7152 * canales[1] + 0.0722 * canales[2];
}

function contraste(texto: string, fondo: string): number {
  const valores = [luminancia(texto), luminancia(fondo)].sort((a, b) => b - a);
  return (valores[0] + 0.05) / (valores[1] + 0.05);
}

const paresDeContraste: Array<[string, string, string]> = [
  ['texto principal claro', PALETA_CLARA.text, PALETA_CLARA.background],
  ['texto secundario claro', PALETA_CLARA.textMuted, PALETA_CLARA.background],
  ['acción primaria clara', PALETA_CLARA.onPrimary, PALETA_CLARA.primaryAction],
  ['éxito claro', PALETA_CLARA.success, PALETA_CLARA.successBg],
  ['error claro', PALETA_CLARA.danger, PALETA_CLARA.dangerBg],
  ['alerta clara', PALETA_CLARA.warning, PALETA_CLARA.warningBg],
  ['texto deshabilitado claro', PALETA_CLARA.disabledText, PALETA_CLARA.disabledBg],
  ['texto principal oscuro', PALETA_OSCURO.text, PALETA_OSCURO.background],
  ['texto secundario oscuro', PALETA_OSCURO.textMuted, PALETA_OSCURO.background],
  ['acción primaria oscura', PALETA_OSCURO.onPrimary, PALETA_OSCURO.primaryAction],
  ['éxito oscuro', PALETA_OSCURO.success, PALETA_OSCURO.successBg],
  ['error oscuro', PALETA_OSCURO.danger, PALETA_OSCURO.dangerBg],
  ['alerta oscura', PALETA_OSCURO.warning, PALETA_OSCURO.warningBg],
  ['texto deshabilitado oscuro', PALETA_OSCURO.disabledText, PALETA_OSCURO.disabledBg],
];

describe('contraste de los tokens semánticos', () => {
  it.each(paresDeContraste)('%s cumple WCAG AA para texto normal', (_nombre, texto, fondo) => {
    expect(contraste(texto, fondo)).toBeGreaterThanOrEqual(4.5);
  });
});
