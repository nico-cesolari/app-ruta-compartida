// Archivo: mobile/src/presentation/utils/__tests__/PerfilEdicion.test.ts
import { tieneCambiosPerfilSinGuardar, normalizarNombrePersona, type DatosPerfilEdicion } from '../PerfilEdicion';

const perfilBase: DatosPerfilEdicion = {
  nombre: 'Nicolás Cesolari',
  telefono: '  353 555 1234 ',
  ciudad: 'Leones, Córdoba',
  bio: 'Me gusta viajar.',
  fechaNacimiento: '12/06/2005',
  foto: 'https://ejemplo.test/foto.jpg',
};

describe('tieneCambiosPerfilSinGuardar', () => {
  it('no considera cambios las diferencias de espacios exteriores', () => {
    expect(tieneCambiosPerfilSinGuardar(perfilBase, {
      ...perfilBase,
      nombre: '  Nicolás   Cesolari ',
      telefono: '353 555 1234',
      ciudad: ' Leones,   Córdoba ',
      bio: 'Me gusta viajar. ',
      fechaNacimiento: ' 12/06/2005 ',
    })).toBe(false);
  });

  it('detecta cambios en los datos personales', () => {
    expect(tieneCambiosPerfilSinGuardar(perfilBase, {
      ...perfilBase,
      ciudad: 'Villa María, Córdoba',
    })).toBe(true);
  });

  it('detecta que se quitó la fecha de nacimiento', () => {
    expect(tieneCambiosPerfilSinGuardar(perfilBase, {
      ...perfilBase,
      fechaNacimiento: '',
    })).toBe(true);
  });

  it('detecta el reemplazo y la eliminación de la foto', () => {
    expect(tieneCambiosPerfilSinGuardar(perfilBase, {
      ...perfilBase,
      foto: 'data:image/jpeg;base64,abc',
    })).toBe(true);
    expect(tieneCambiosPerfilSinGuardar(perfilBase, {
      ...perfilBase,
      foto: '',
    })).toBe(true);
  });
});


describe('normalizarNombrePersona', () => {
  it('conserva tildes, diéresis y caracteres Unicode del nombre', () => {
    expect(normalizarNombrePersona('  Nicolás   Muñoz  ')).toBe('Nicolás Muñoz');
    expect(normalizarNombrePersona('  José  Álvarez  ')).toBe('José Álvarez');
    expect(normalizarNombrePersona('  Zoë   García  ')).toBe('Zoë García');
  });

  it('normaliza Unicode compuesto sin quitar acentos', () => {
    expect(normalizarNombrePersona('Jose\u0301')).toBe('José');
  });
});
