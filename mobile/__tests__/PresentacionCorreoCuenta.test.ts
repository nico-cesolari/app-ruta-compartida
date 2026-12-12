// Archivo: mobile/__tests__/PresentacionCorreoCuenta.test.ts
import { presentarCorreoCuenta } from '../src/presentation/utils/PresentacionCorreoCuenta';

describe('presentarCorreoCuenta', () => {
  it('oculta el alias privado de Apple y explica el reenvío', () => {
    const resultado = presentarCorreoCuenta('alias-privado@privaterelay.appleid.com');

    expect(resultado.esCorreoPrivadoApple).toBe(true);
    expect(resultado.valorVisible).toBe('Cuenta de Apple');
    expect(resultado.valorVisible).not.toContain('@privaterelay.appleid.com');
    expect(resultado.descripcion).toContain('se reenvían');
  });

  it('conserva los correos habituales y los limpia de espacios exteriores', () => {
    const resultado = presentarCorreoCuenta('  persona@example.com  ');

    expect(resultado.esCorreoPrivadoApple).toBe(false);
    expect(resultado.valorVisible).toBe('persona@example.com');
    expect(resultado.descripcion).toContain('avisos importantes');
  });

  it('oculta los valores cifrados y nunca muestra el prefijo interno', () => {
    const resultado = presentarCorreoCuenta('enc:v1:FeMcC7YXPvFkV3zddLPkMY');

    expect(resultado.valorVisible).toBe('Correo no disponible');
    expect(resultado.valorVisible).not.toMatch(/enc:v[0-9]+:/i);
    expect(resultado.descripcion).toContain('No pudimos mostrar');
  });

  it('no muestra un valor vacío como si fuera una dirección válida', () => {
    const resultado = presentarCorreoCuenta('   ');

    expect(resultado.esCorreoPrivadoApple).toBe(false);
    expect(resultado.valorVisible).toBe('Correo no disponible');
  });
});
