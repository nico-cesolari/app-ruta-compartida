// Archivo: mobile/__tests__/BorradorPerfilEdicion.test.ts
import {
  leerBorradorPerfilEdicion,
  serializarBorradorPerfilEdicion,
} from '../src/presentation/utils/BorradorPerfilEdicion';

const campos = {
  nombre: 'Ana',
  telefono: '351 555 1234',
  ciudad: 'Córdoba',
  bio: 'Viajo con mi perro 🐕',
  fechaNacimientoTexto: '15/08/1998',
};

describe('borradores de edición del perfil', () => {
  it('serializa y recupera el borrador para la misma cuenta', () => {
    const serializado = serializarBorradorPerfilEdicion('cuenta-1', campos, 1_000);
    expect(leerBorradorPerfilEdicion(serializado, 'cuenta-1', 2_000)).toMatchObject({
      usuarioId: 'cuenta-1',
      bio: campos.bio,
    });
  });

  it('no expone un borrador a otra cuenta', () => {
    const serializado = serializarBorradorPerfilEdicion('cuenta-1', campos, 1_000);
    expect(leerBorradorPerfilEdicion(serializado, 'cuenta-2', 2_000)).toBeNull();
  });

  it('descarta JSON corrupto, vencido y campos que superan los límites', () => {
    expect(leerBorradorPerfilEdicion('{', 'cuenta-1')).toBeNull();
    const vencido = serializarBorradorPerfilEdicion('cuenta-1', campos, 1);
    expect(leerBorradorPerfilEdicion(vencido, 'cuenta-1', 31 * 24 * 60 * 60 * 1000)).toBeNull();
    const demasiadoLargo = JSON.stringify({
      version: 1,
      usuarioId: 'cuenta-1',
      actualizadoEn: Date.now(),
      ...campos,
      bio: 'x'.repeat(301),
    });
    expect(leerBorradorPerfilEdicion(demasiadoLargo, 'cuenta-1')).toBeNull();
  });
});
