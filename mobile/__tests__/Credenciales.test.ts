// Archivo: mobile/__tests__/Credenciales.test.ts
import {
  errorContrasena,
  esContrasenaValida,
} from '../src/modules/identidad/domain/credenciales';

describe('reglas de contraseña', () => {
  it.each(['clave con espacios 123', 'clave\tconTabulador123', 'clave\nconSalto123'])(
    'rechaza espacios en cualquier flujo: %s',
    valor => {
      expect(errorContrasena(valor, false)).toBe('La contraseña no puede contener espacios.');
      expect(errorContrasena(valor, true)).toBe('La contraseña no puede contener espacios.');
      expect(esContrasenaValida(valor)).toBe(false);
    },
  );

  it('mantiene compatibilidad con claves antiguas cortas sin espacios al iniciar sesión', () => {
    expect(errorContrasena('clave-antigua', false)).toBeUndefined();
    expect(errorContrasena('clave-antigua', true)).toContain('al menos');
  });

  it('aplica el mínimo de 15 y el máximo de 128 al crear una contraseña', () => {
    expect(errorContrasena('12345678901234', true)).toContain('al menos 15');
    expect(errorContrasena('123456789012345', true)).toBeUndefined();
    expect(errorContrasena('x'.repeat(129), false)).toContain('128');
    expect(errorContrasena('x'.repeat(129), true)).toContain('128');
  });
});
